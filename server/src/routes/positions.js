import { Router } from "express";
import { prisma } from "../prisma.js";
import { requireAuth, requireRole, isAdmin, hasRole } from "../middleware/auth.js";
import { candidateCanAccess } from "../lib/accessRules.js";
import { fromValue, valueToString } from "../lib/attributeValue.js";

const router = Router();

function csvCell(s) {
  let v = s == null ? "" : String(s);
  // Prevent CSV formula injection in Excel/Sheets (values starting with = + - @ tab CR).
  if (/^[=+\-@\t\r]/.test(v)) v = "'" + v;
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

const FULL_INCLUDE = {
  attributes: {
    include: { attribute: { include: { category: { select: { id: true, name: true, nameRu: true } } } } },
    orderBy: { order: "asc" },
  },
  accessRules: { include: { attribute: { select: { id: true, name: true, nameRu: true, type: true } } } },
  projectTags: { include: { tag: true } },
  _count: { select: { cvs: true } },
};

// Load a candidate's attribute values + attribute meta once, to evaluate access without N+1.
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

function shape(pos, accessibleFor) {
  return {
    id: pos.id,
    title: pos.title,
    titleRu: pos.titleRu,
    shortDescription: pos.shortDescription,
    shortDescriptionRu: pos.shortDescriptionRu,
    isPublic: pos.isPublic,
    maxProjects: pos.maxProjects,
    version: pos.version,
    createdAt: pos.createdAt,
    updatedAt: pos.updatedAt,
    cvCount: pos._count?.cvs ?? 0,
    attributes: (pos.attributes || []).map((pa) => ({ ...pa.attribute, order: pa.order })),
    accessRules: (pos.accessRules || []).map((r) => ({
      id: r.id,
      attributeId: r.attributeId,
      attribute: r.attribute,
      operator: r.operator,
      valueString: r.valueString,
      valueNumber: r.valueNumber,
      valueBool: r.valueBool,
      valueDate: r.valueDate,
    })),
    projectTags: (pos.projectTags || []).map((t) => t.tag.name),
    accessible: accessibleFor,
  };
}

// List positions (table view). Public read-only allowed. Adds cvCount and, for candidates, accessible flag.
router.get("/", async (req, res) => {
  const positions = await prisma.position.findMany({
    include: {
      accessRules: { include: { attribute: { select: { id: true, name: true, nameRu: true, type: true } } } },
      _count: { select: { cvs: true } },
    },
    orderBy: { updatedAt: "desc" },
  });
  let ctx = null;
  const asCandidate = req.user && !hasRole(req.user, "RECRUITER") && !isAdmin(req.user);
  if (asCandidate) ctx = await loadAccessContext(req.user.id);
  res.json(
    positions.map((p) => {
      const accessible = asCandidate ? candidateCanAccess(p, ctx.attrMap, ctx.valueMap) : true;
      return {
        id: p.id,
        title: p.title,
        titleRu: p.titleRu,
        shortDescription: p.shortDescription,
        shortDescriptionRu: p.shortDescriptionRu,
        isPublic: p.isPublic,
        cvCount: p._count.cvs,
        updatedAt: p.updatedAt,
        createdAt: p.createdAt,
        accessible,
      };
    })
  );
});

router.get("/:id", async (req, res) => {
  const pos = await prisma.position.findUnique({ where: { id: Number(req.params.id) }, include: FULL_INCLUDE });
  if (!pos) return res.status(404).json({ error: "Not found" });
  let accessible = true;
  if (req.user && !hasRole(req.user, "RECRUITER") && !isAdmin(req.user)) {
    const ctx = await loadAccessContext(req.user.id);
    accessible = candidateCanAccess(pos, ctx.attrMap, ctx.valueMap);
  }
  res.json(shape(pos, accessible));
});

// Aggregate CSV/Excel export of all CVs for a position (bonus). Recruiter/admin only.
// One row per CV; columns = candidate + each position attribute. No N+1: batched value load.
router.get("/:id/export.csv", requireRole("RECRUITER"), async (req, res) => {
  const positionId = Number(req.params.id);
  const position = await prisma.position.findUnique({
    where: { id: positionId },
    include: { attributes: { include: { attribute: true }, orderBy: { order: "asc" } } },
  });
  if (!position) return res.status(404).json({ error: "Not found" });

  const cvs = await prisma.cv.findMany({
    where: { positionId, hidden: false },
    include: { user: { select: { id: true, name: true, email: true } }, _count: { select: { likes: true } } },
    orderBy: { updatedAt: "desc" },
  });
  const userIds = cvs.map((c) => c.userId);
  const attributeIds = position.attributes.map((pa) => pa.attributeId);
  const values = userIds.length && attributeIds.length
    ? await prisma.attributeValue.findMany({ where: { userId: { in: userIds }, attributeId: { in: attributeIds } } })
    : [];
  const valueMap = {}; // `${userId}:${attributeId}` -> AttributeValue
  for (const v of values) valueMap[`${v.userId}:${v.attributeId}`] = v;

  const header = ["Candidate", "Email", "Likes", ...position.attributes.map((pa) => pa.attribute.name)];
  const rows = [header.map(csvCell).join(",")];
  for (const cv of cvs) {
    const cells = [cv.user.name, cv.user.email || "", cv._count.likes];
    for (const pa of position.attributes) {
      const av = valueMap[`${cv.userId}:${pa.attributeId}`];
      cells.push(valueToString(pa.attribute.type, fromValue(pa.attribute.type, av)));
    }
    rows.push(cells.map(csvCell).join(","));
  }

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="position-${positionId}-cvs.csv"`);
  res.send("﻿" + rows.join("\n")); // BOM so Excel opens UTF-8 correctly
});

// CVs created from this position (recruiters + admin only).
router.get("/:id/cvs", requireRole("RECRUITER"), async (req, res) => {
  const positionId = Number(req.params.id);
  const cvs = await prisma.cv.findMany({
    where: { positionId, hidden: false },
    include: { user: { select: { id: true, name: true, photoUrl: true } }, _count: { select: { likes: true } } },
    orderBy: { updatedAt: "desc" },
  });
  res.json(
    cvs.map((c) => ({
      id: c.id,
      user: c.user,
      likes: c._count.likes,
      updatedAt: c.updatedAt,
    }))
  );
});

async function writeChildren(positionId, { attributeIds, accessRules, projectTags }) {
  if (attributeIds !== undefined) {
    await prisma.positionAttribute.deleteMany({ where: { positionId } });
    if (attributeIds.length)
      await prisma.positionAttribute.createMany({
        data: attributeIds.map((id, i) => ({ positionId, attributeId: Number(id), order: i })),
        skipDuplicates: true,
      });
  }
  if (accessRules !== undefined) {
    await prisma.positionAccessRule.deleteMany({ where: { positionId } });
    if (accessRules.length)
      await prisma.positionAccessRule.createMany({
        data: accessRules.map((r) => ({
          positionId,
          attributeId: Number(r.attributeId),
          operator: r.operator,
          valueString: r.valueString ?? null,
          valueNumber: r.valueNumber ?? null,
          valueBool: r.valueBool ?? null,
          valueDate: r.valueDate ? new Date(r.valueDate) : null,
        })),
      });
  }
  if (projectTags !== undefined) {
    await prisma.positionProjectTag.deleteMany({ where: { positionId } });
    const names = [...new Set(projectTags.map((n) => String(n).trim()).filter(Boolean))];
    for (const name of names) {
      const tag = await prisma.tag.upsert({ where: { name }, update: {}, create: { name } });
      await prisma.positionProjectTag.create({ data: { positionId, tagId: tag.id } });
    }
  }
}

router.post("/", requireRole("RECRUITER"), async (req, res) => {
  const { title, titleRu, shortDescription, shortDescriptionRu, isPublic, maxProjects, attributeIds, accessRules, projectTags } = req.body;
  if (!title) return res.status(400).json({ error: "title required" });
  const pos = await prisma.position.create({
    data: {
      title,
      titleRu: (titleRu || "").trim() || null,
      shortDescription: shortDescription || "",
      shortDescriptionRu: (shortDescriptionRu || "").trim() || null,
      isPublic: isPublic ?? true,
      maxProjects: maxProjects ?? 3,
    },
  });
  await writeChildren(pos.id, { attributeIds, accessRules, projectTags });
  const full = await prisma.position.findUnique({ where: { id: pos.id }, include: FULL_INCLUDE });
  res.status(201).json(shape(full, true));
});

// Duplicate an existing position (title + all template config, no CVs).
router.post("/:id/duplicate", requireRole("RECRUITER"), async (req, res) => {
  const src = await prisma.position.findUnique({ where: { id: Number(req.params.id) }, include: FULL_INCLUDE });
  if (!src) return res.status(404).json({ error: "Not found" });
  const copy = await prisma.position.create({
    data: {
      title: `${src.title} (copy)`,
      titleRu: src.titleRu ? `${src.titleRu} (копия)` : null,
      shortDescription: src.shortDescription,
      shortDescriptionRu: src.shortDescriptionRu,
      isPublic: src.isPublic,
      maxProjects: src.maxProjects,
    },
  });
  await writeChildren(copy.id, {
    attributeIds: src.attributes.map((a) => a.attribute.id),
    accessRules: src.accessRules.map((r) => ({
      attributeId: r.attributeId,
      operator: r.operator,
      valueString: r.valueString,
      valueNumber: r.valueNumber,
      valueBool: r.valueBool,
      valueDate: r.valueDate,
    })),
    projectTags: src.projectTags.map((t) => t.tag.name),
  });
  const full = await prisma.position.findUnique({ where: { id: copy.id }, include: FULL_INCLUDE });
  res.status(201).json(shape(full, true));
});

router.put("/:id", requireRole("RECRUITER"), async (req, res) => {
  const id = Number(req.params.id);
  const { title, titleRu, shortDescription, shortDescriptionRu, isPublic, maxProjects, version, attributeIds, accessRules, projectTags } = req.body;
  if (version === undefined) return res.status(400).json({ error: "version required" });
  const result = await prisma.position.updateMany({
    where: { id, version },
    data: {
      ...(title !== undefined ? { title } : {}),
      ...(titleRu !== undefined ? { titleRu: (titleRu || "").trim() || null } : {}),
      ...(shortDescription !== undefined ? { shortDescription } : {}),
      ...(shortDescriptionRu !== undefined ? { shortDescriptionRu: (shortDescriptionRu || "").trim() || null } : {}),
      ...(isPublic !== undefined ? { isPublic } : {}),
      ...(maxProjects !== undefined ? { maxProjects } : {}),
      version: { increment: 1 },
    },
  });
  if (result.count === 0) {
    const current = await prisma.position.findUnique({ where: { id }, include: FULL_INCLUDE });
    if (!current) return res.status(404).json({ error: "Not found" });
    return res.status(409).json({ error: "Version conflict", current: shape(current, true) });
  }
  await writeChildren(id, { attributeIds, accessRules, projectTags });
  const full = await prisma.position.findUnique({ where: { id }, include: FULL_INCLUDE });
  res.json(shape(full, true));
});

router.delete("/:id", requireRole("RECRUITER"), async (req, res) => {
  const id = Number(req.params.id);
  const exists = await prisma.position.findUnique({ where: { id } });
  if (!exists) return res.status(404).json({ error: "Not found" });
  await prisma.position.delete({ where: { id } });
  res.json({ ok: true });
});

export default router;
