import { Router } from "express";
import { prisma } from "../prisma.js";
import { requireAuth, isAdmin } from "../middleware/auth.js";

const router = Router();

async function ownerCheck(req, res, projectId) {
  const project = await prisma.project.findUnique({ where: { id: Number(projectId) } });
  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return null;
  }
  if (project.userId !== req.user.id && !isAdmin(req.user)) {
    res.status(403).json({ error: "Forbidden" });
    return null;
  }
  return project;
}

// Connect-or-create tags by name, returns nested-write payload for ProjectTag.
async function tagConnect(names) {
  const clean = [...new Set((names || []).map((n) => String(n).trim()).filter(Boolean))];
  const tags = [];
  for (const name of clean) {
    const tag = await prisma.tag.upsert({ where: { name }, update: {}, create: { name } });
    tags.push({ tagId: tag.id });
  }
  return tags;
}

function shape(p) {
  return { ...p, tags: p.tags.map((t) => t.tag.name) };
}

// Tag autocomplete: previously entered tags by prefix.
router.get("/tags", requireAuth, async (req, res) => {
  const q = String(req.query.q || "");
  const tags = await prisma.tag.findMany({
    where: q ? { name: { startsWith: q, mode: "insensitive" } } : {},
    select: { name: true },
    take: 20,
    orderBy: { name: "asc" },
  });
  res.json(tags.map((t) => t.name));
});

router.post("/", requireAuth, async (req, res) => {
  const { name, periodStart, periodEnd, description, tags, userId } = req.body;
  const ownerId = userId && isAdmin(req.user) ? Number(userId) : req.user.id;
  if (!name) return res.status(400).json({ error: "name required" });
  const project = await prisma.project.create({
    data: {
      userId: ownerId,
      name,
      periodStart: periodStart ? new Date(periodStart) : null,
      periodEnd: periodEnd ? new Date(periodEnd) : null,
      description: description || "",
      tags: { create: await tagConnect(tags) },
    },
    include: { tags: { include: { tag: true } } },
  });
  res.status(201).json(shape(project));
});

router.put("/:id", requireAuth, async (req, res) => {
  const existing = await ownerCheck(req, res, req.params.id);
  if (!existing) return;
  const { name, periodStart, periodEnd, description, tags, version } = req.body;
  if (version === undefined) return res.status(400).json({ error: "version required" });
  const result = await prisma.project.updateMany({
    where: { id: existing.id, version },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(periodStart !== undefined ? { periodStart: periodStart ? new Date(periodStart) : null } : {}),
      ...(periodEnd !== undefined ? { periodEnd: periodEnd ? new Date(periodEnd) : null } : {}),
      ...(description !== undefined ? { description } : {}),
      version: { increment: 1 },
    },
  });
  if (result.count === 0) {
    const current = await prisma.project.findUnique({ where: { id: existing.id } });
    return res.status(409).json({ error: "Version conflict", currentVersion: current.version });
  }
  // Replace tags if provided.
  if (tags !== undefined) {
    await prisma.projectTag.deleteMany({ where: { projectId: existing.id } });
    const connect = await tagConnect(tags);
    if (connect.length)
      await prisma.projectTag.createMany({
        data: connect.map((c) => ({ projectId: existing.id, tagId: c.tagId })),
      });
  }
  const updated = await prisma.project.findUnique({
    where: { id: existing.id },
    include: { tags: { include: { tag: true } } },
  });
  res.json(shape(updated));
});

router.delete("/:id", requireAuth, async (req, res) => {
  const existing = await ownerCheck(req, res, req.params.id);
  if (!existing) return;
  await prisma.project.delete({ where: { id: existing.id } });
  res.json({ ok: true });
});

export default router;
