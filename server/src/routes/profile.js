import { Router } from "express";
import { prisma } from "../prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { isAdmin } from "../middleware/auth.js";
import { toValueData, fromValue, validateValue } from "../lib/attributeValue.js";

const router = Router();

// Resolve which user's profile we operate on. Owner or admin only.
async function resolveTarget(req, res) {
  const targetId = req.params.userId ? Number(req.params.userId) : req.user.id;
  if (targetId !== req.user.id && !isAdmin(req.user)) {
    res.status(403).json({ error: "You may access only your own profile" });
    return null;
  }
  const user = await prisma.user.findUnique({ where: { id: targetId } });
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return null;
  }
  return user;
}

function shapeValue(av) {
  return {
    id: av.id,
    attributeId: av.attributeId,
    attribute: av.attribute,
    value: fromValue(av.attribute.type, av),
    version: av.version,
  };
}

// Full profile: user, built-in (Me) values, Info values, projects.
router.get(["/", "/:userId"], requireAuth, async (req, res) => {
  const user = await resolveTarget(req, res);
  if (!user) return;
  const values = await prisma.attributeValue.findMany({
    where: { userId: user.id },
    include: { attribute: { include: { category: { select: { id: true, name: true, nameRu: true } } } } },
    orderBy: { attribute: { name: "asc" } },
  });
  const projects = await prisma.project.findMany({
    where: { userId: user.id },
    include: { tags: { include: { tag: true } } },
    orderBy: { createdAt: "asc" },
  });
  const builtins = await prisma.attribute.findMany({
    where: { builtin: true },
    include: { category: { select: { id: true, name: true, nameRu: true } } },
    orderBy: { name: "asc" },
  });
  res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      photoUrl: user.photoUrl,
      roles: user.roles,
      version: user.version,
    },
    builtins,
    values: values.map(shapeValue),
    projects: projects.map((p) => ({
      ...p,
      tags: p.tags.map((t) => t.tag.name),
    })),
  });
});

// Update Me/user basic fields with optimistic locking.
router.put(["/user", "/:userId/user"], requireAuth, async (req, res) => {
  const user = await resolveTarget(req, res);
  if (!user) return;
  const { name, photoUrl, version } = req.body;
  if (version === undefined) return res.status(400).json({ error: "version required" });
  const result = await prisma.user.updateMany({
    where: { id: user.id, version },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(photoUrl !== undefined ? { photoUrl } : {}),
      version: { increment: 1 },
    },
  });
  if (result.count === 0) {
    const current = await prisma.user.findUnique({ where: { id: user.id } });
    return res.status(409).json({ error: "Version conflict", currentVersion: current.version });
  }
  const updated = await prisma.user.findUnique({ where: { id: user.id } });
  res.json({ name: updated.name, photoUrl: updated.photoUrl, version: updated.version });
});

// Add an attribute from the library to the Info section (creates empty master value).
router.post(["/attributes", "/:userId/attributes"], requireAuth, async (req, res) => {
  const user = await resolveTarget(req, res);
  if (!user) return;
  const attributeId = Number(req.body.attributeId);
  const attr = await prisma.attribute.findUnique({ where: { id: attributeId } });
  if (!attr) return res.status(404).json({ error: "Attribute not found" });
  const existing = await prisma.attributeValue.findUnique({
    where: { userId_attributeId: { userId: user.id, attributeId } },
  });
  if (existing)
    return res.status(409).json({ error: "Attribute already added" });
  const av = await prisma.attributeValue.create({
    data: { userId: user.id, attributeId, ...toValueData(attr.type, null) },
    include: { attribute: { include: { category: { select: { id: true, name: true, nameRu: true } } } } },
  });
  await prisma.attribute.update({ where: { id: attributeId }, data: { usageCount: { increment: 1 } } });
  res.status(201).json(shapeValue(av));
});

// Remove an attribute from Info. Built-in (Me) values cannot be removed.
router.delete(["/attributes/:attributeId", "/:userId/attributes/:attributeId"], requireAuth, async (req, res) => {
  const user = await resolveTarget(req, res);
  if (!user) return;
  const attributeId = Number(req.params.attributeId);
  const attr = await prisma.attribute.findUnique({ where: { id: attributeId } });
  if (attr?.builtin) return res.status(400).json({ error: "Built-in fields cannot be removed" });
  await prisma.attributeValue.deleteMany({ where: { userId: user.id, attributeId } });
  res.json({ ok: true });
});

// Autosave a single attribute master value with optimistic locking.
// Body: { attributeId, value, version }. This is the ONE place values are written
// (profile Info AND CV in-place edits both call it — single master value).
router.put(["/value", "/:userId/value"], requireAuth, async (req, res) => {
  const user = await resolveTarget(req, res);
  if (!user) return;
  const { attributeId, value, version } = req.body;
  if (version === undefined) return res.status(400).json({ error: "version required" });
  const attr = await prisma.attribute.findUnique({ where: { id: Number(attributeId) } });
  if (!attr) return res.status(404).json({ error: "Attribute not found" });

  // Field-tuning validation (length/regex/range).
  const validationError = validateValue(attr, value);
  if (validationError) return res.status(400).json({ error: validationError });

  const existing = await prisma.attributeValue.findUnique({
    where: { userId_attributeId: { userId: user.id, attributeId: Number(attributeId) } },
  });

  if (!existing) {
    // No row yet — create at version 0 (client should have sent version 0).
    const av = await prisma.attributeValue.create({
      data: { userId: user.id, attributeId: Number(attributeId), version: 1, ...toValueData(attr.type, value) },
    });
    await syncPhoto(user.id, attr, value);
    return res.json({ id: av.id, version: av.version });
  }

  const result = await prisma.attributeValue.updateMany({
    where: { id: existing.id, version },
    data: { ...toValueData(attr.type, value), version: { increment: 1 } },
  });
  if (result.count === 0) {
    const current = await prisma.attributeValue.findUnique({ where: { id: existing.id } });
    return res.status(409).json({
      error: "Version conflict",
      current: { value: fromValue(attr.type, current), version: current.version },
    });
  }
  const updated = await prisma.attributeValue.findUnique({ where: { id: existing.id } });
  await syncPhoto(user.id, attr, value);
  res.json({ id: updated.id, version: updated.version });
});

// The built-in "Me" photo is stored like any other attribute value, but the avatar shown on CVs,
// public profiles and discussion posts comes from User.photoUrl. Mirror the two so uploading a
// photo in the profile actually shows up everywhere.
async function syncPhoto(userId, attr, value) {
  if (!attr.builtin || attr.type !== "IMAGE") return;
  await prisma.user.update({ where: { id: userId }, data: { photoUrl: value || null } });
}

export default router;
