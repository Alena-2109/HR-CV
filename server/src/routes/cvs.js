import { Router } from "express";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { prisma } from "../prisma.js";
import { requireAuth, isAdmin, hasRole } from "../middleware/auth.js";
import { candidateCanAccess } from "../lib/accessRules.js";
import { fromValue, isEmpty, toValueData, valueToString } from "../lib/attributeValue.js";

const router = Router();

async function loadAccessContext(userId) {
  const values = await prisma.attributeValue.findMany({ where: { userId }, include: { attribute: true } });
  const valueMap = {};
  const attrMap = {};
  for (const v of values) {
    valueMap[v.attributeId] = v;
    attrMap[v.attributeId] = v.attribute;
  }
  return { valueMap, attrMap };
}

// Candidate's own CVs (profile CVs section).
router.get("/mine", requireAuth, async (req, res) => {
  const cvs = await prisma.cv.findMany({
    where: { userId: req.user.id },
    include: { position: { select: { id: true, title: true, titleRu: true } }, _count: { select: { likes: true } } },
    orderBy: { updatedAt: "desc" },
  });
  res.json(
    cvs.map((c) => ({
      id: c.id,
      position: c.position,
      hidden: c.hidden,
      likes: c._count.likes,
      updatedAt: c.updatedAt,
    }))
  );
});

// Create a CV for a position. Adds the position's attributes to the candidate profile
// (empty master values) if not already present. One CV per position per candidate.
router.post("/", requireAuth, async (req, res) => {
  const positionId = Number(req.body.positionId);
  const targetUserId = req.body.userId && isAdmin(req.user) ? Number(req.body.userId) : req.user.id;
  const position = await prisma.position.findUnique({
    where: { id: positionId },
    include: { attributes: true, accessRules: { include: { attribute: true } } },
  });
  if (!position) return res.status(404).json({ error: "Position not found" });

  // Access check (admins bypass).
  if (!isAdmin(req.user)) {
    const ctx = await loadAccessContext(targetUserId);
    const attrMap = { ...ctx.attrMap };
    for (const r of position.accessRules) attrMap[r.attributeId] = r.attribute;
    if (!candidateCanAccess(position, attrMap, ctx.valueMap))
      return res.status(403).json({ error: "You do not have access to this position" });
  }

  const existing = await prisma.cv.findUnique({
    where: { userId_positionId: { userId: targetUserId, positionId } },
  });
  if (existing) return res.status(409).json({ error: "CV already exists for this position", cvId: existing.id });

  // Ensure every position attribute exists as a (possibly empty) master value on the profile.
  const attributeIds = position.attributes.map((a) => a.attributeId);
  if (attributeIds.length) {
    const attrs = await prisma.attribute.findMany({ where: { id: { in: attributeIds } } });
    const have = await prisma.attributeValue.findMany({
      where: { userId: targetUserId, attributeId: { in: attributeIds } },
      select: { attributeId: true },
    });
    const haveSet = new Set(have.map((h) => h.attributeId));
    const toCreate = attrs
      .filter((a) => !haveSet.has(a.id))
      .map((a) => ({ userId: targetUserId, attributeId: a.id, ...toValueData(a.type, null) }));
    if (toCreate.length) await prisma.attributeValue.createMany({ data: toCreate });
  }

  const cv = await prisma.cv.create({ data: { userId: targetUserId, positionId } });
  res.status(201).json({ id: cv.id });
});

// Render a CV. Owner + admin can edit (via profile /value). Recruiter/admin read-only view.
router.get("/:id", requireAuth, async (req, res) => {
  const cv = await prisma.cv.findUnique({
    where: { id: Number(req.params.id) },
    include: {
      user: { select: { id: true, name: true, photoUrl: true, email: true } },
      position: {
        include: {
          attributes: {
            include: { attribute: { include: { category: { select: { id: true, name: true, nameRu: true } } } } },
            orderBy: { order: "asc" },
          },
          projectTags: { include: { tag: true } },
        },
      },
      _count: { select: { likes: true } },
    },
  });
  if (!cv) return res.status(404).json({ error: "Not found" });

  const isOwner = cv.userId === req.user.id;
  const canView = isOwner || hasRole(req.user, "RECRUITER") || isAdmin(req.user);
  if (!canView) return res.status(403).json({ error: "Forbidden" });
  const canEdit = isOwner || isAdmin(req.user);
  if (cv.hidden && !canEdit) return res.status(403).json({ error: "CV is not available" });

  // Master values for this position's attributes (single query, no N+1).
  const attributeIds = cv.position.attributes.map((pa) => pa.attributeId);
  const values = await prisma.attributeValue.findMany({
    where: { userId: cv.userId, attributeId: { in: attributeIds } },
  });
  const valueByAttr = Object.fromEntries(values.map((v) => [v.attributeId, v]));

  const attributes = cv.position.attributes.map((pa) => {
    const av = valueByAttr[pa.attributeId];
    const value = av ? fromValue(pa.attribute.type, av) : null;
    return {
      attributeId: pa.attributeId,
      attribute: pa.attribute,
      value,
      version: av?.version ?? 0,
      empty: isEmpty(pa.attribute.type, value),
    };
  });

  // Filtered projects: those tagged with any of the position's project tags, capped at maxProjects.
  const tagNames = cv.position.projectTags.map((t) => t.tag.name);
  let projects = [];
  if (tagNames.length) {
    projects = await prisma.project.findMany({
      where: { userId: cv.userId, tags: { some: { tag: { name: { in: tagNames } } } } },
      include: { tags: { include: { tag: true } } },
      orderBy: { periodStart: "desc" },
      take: cv.position.maxProjects,
    });
  } else {
    projects = await prisma.project.findMany({
      where: { userId: cv.userId },
      include: { tags: { include: { tag: true } } },
      orderBy: { periodStart: "desc" },
      take: cv.position.maxProjects,
    });
  }

  res.json({
    id: cv.id,
    hidden: cv.hidden,
    canEdit,
    // Same rule the DELETE route enforces: the candidate owns the CV, or the user is an admin.
    canDelete: isOwner || isAdmin(req.user),
    likes: cv._count.likes,
    user: cv.user,
    position: {
      id: cv.position.id,
      title: cv.position.title,
      titleRu: cv.position.titleRu,
      shortDescription: cv.position.shortDescription,
      shortDescriptionRu: cv.position.shortDescriptionRu,
      maxProjects: cv.position.maxProjects,
    },
    attributes,
    projects: projects.map((p) => ({ ...p, tags: p.tags.map((t) => t.tag.name) })),
  });
});

router.delete("/:id", requireAuth, async (req, res) => {
  const cv = await prisma.cv.findUnique({ where: { id: Number(req.params.id) } });
  if (!cv) return res.status(404).json({ error: "Not found" });
  if (cv.userId !== req.user.id && !isAdmin(req.user)) return res.status(403).json({ error: "Forbidden" });
  await prisma.cv.delete({ where: { id: cv.id } });
  res.json({ ok: true });
});

// Printable PDF export with a QR code linking back to the CV page (bonus).
router.get("/:id/pdf", requireAuth, async (req, res) => {
  const cv = await prisma.cv.findUnique({
    where: { id: Number(req.params.id) },
    include: {
      user: { select: { id: true, name: true, email: true } },
      position: {
        include: {
          attributes: { include: { attribute: true }, orderBy: { order: "asc" } },
          projectTags: { include: { tag: true } },
        },
      },
    },
  });
  if (!cv) return res.status(404).json({ error: "Not found" });
  const canView = cv.userId === req.user.id || hasRole(req.user, "RECRUITER") || isAdmin(req.user);
  if (!canView) return res.status(403).json({ error: "Forbidden" });

  const attributeIds = cv.position.attributes.map((pa) => pa.attributeId);
  const values = await prisma.attributeValue.findMany({ where: { userId: cv.userId, attributeId: { in: attributeIds } } });
  const valueByAttr = Object.fromEntries(values.map((v) => [v.attributeId, v]));
  const tagNames = cv.position.projectTags.map((t) => t.tag.name);
  const projects = await prisma.project.findMany({
    where: tagNames.length
      ? { userId: cv.userId, tags: { some: { tag: { name: { in: tagNames } } } } }
      : { userId: cv.userId },
    include: { tags: { include: { tag: true } } },
    orderBy: { periodStart: "desc" },
    take: cv.position.maxProjects,
  });

  const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
  const qrDataUrl = await QRCode.toDataURL(`${clientUrl}/cv/${cv.id}`);

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="cv-${cv.id}.pdf"`);
  const doc = new PDFDocument({ margin: 50 });
  doc.pipe(res);

  doc.fontSize(20).text(cv.user.name);
  doc.fontSize(12).fillColor("#666").text(cv.position.title);
  if (cv.user.email) doc.text(cv.user.email);
  // QR (top-right) linking back to the app.
  doc.image(Buffer.from(qrDataUrl.split(",")[1], "base64"), 470, 40, { width: 80 });
  doc.moveDown().fillColor("#000");

  doc.moveDown().fontSize(14).text("Details", { underline: true });
  doc.fontSize(11);
  for (const pa of cv.position.attributes) {
    const val = valueToString(pa.attribute.type, fromValue(pa.attribute.type, valueByAttr[pa.attributeId]));
    doc.text(`${pa.attribute.name}: ${val || "—"}`);
  }

  doc.moveDown().fontSize(14).text("Projects", { underline: true });
  doc.fontSize(11);
  if (!projects.length) doc.text("—");
  for (const p of projects) {
    const period = `${p.periodStart ? p.periodStart.toISOString().slice(0, 10) : "?"} - ${p.periodEnd ? p.periodEnd.toISOString().slice(0, 10) : "present"}`;
    doc.font("Helvetica-Bold").text(`${p.name} (${period})`);
    doc.font("Helvetica").text(p.description || "");
    doc.text(`Tags: ${p.tags.map((t) => t.tag.name).join(", ")}`);
    doc.moveDown(0.5);
  }

  doc.end();
});

export default router;
