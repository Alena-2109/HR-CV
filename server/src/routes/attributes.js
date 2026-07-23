import { Router } from "express";
import { prisma } from "../prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { operatorsForType } from "../lib/accessRules.js";

const router = Router();

const ATTR_SELECT = {
  id: true,
  name: true,
  nameRu: true,
  type: true,
  categoryId: true,
  options: true,
  optionsRu: true,
  builtin: true,
  maxLength: true,
  regex: true,
  minValue: true,
  maxValue: true,
  usageCount: true,
  version: true,
  category: { select: { id: true, name: true, nameRu: true } },
};

// Categories (editable list; both languages).
router.get("/categories", requireAuth, async (req, res) => {
  const cats = await prisma.category.findMany({ select: { id: true, name: true, nameRu: true }, orderBy: { name: "asc" } });
  res.json(cats);
});

// Create a category (recruiters + admin). Name (primary language) globally unique.
router.post("/categories", requireRole("RECRUITER"), async (req, res) => {
  const name = (req.body?.name || "").trim();
  const nameRu = (req.body?.nameRu || "").trim();
  if (!name) return res.status(400).json({ error: "name is required" });
  try {
    const cat = await prisma.category.create({
      data: { name, nameRu: nameRu || null },
      select: { id: true, name: true, nameRu: true },
    });
    res.status(201).json(cat);
  } catch (e) {
    if (e.code === "P2002") return res.status(409).json({ error: "Category name must be unique" });
    throw e;
  }
});

// Rename a category / edit its second-language name (recruiters + admin).
router.put("/categories/:id", requireRole("RECRUITER"), async (req, res) => {
  const id = Number(req.params.id);
  const { name, nameRu } = req.body;
  try {
    const cat = await prisma.category.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name: String(name).trim() } : {}),
        ...(nameRu !== undefined ? { nameRu: String(nameRu).trim() || null } : {}),
      },
      select: { id: true, name: true, nameRu: true },
    });
    res.json(cat);
  } catch (e) {
    if (e.code === "P2002") return res.status(409).json({ error: "Category name must be unique" });
    if (e.code === "P2025") return res.status(404).json({ error: "Not found" });
    throw e;
  }
});

// Delete a category (only if it has no attributes).
router.delete("/categories/:id", requireRole("RECRUITER"), async (req, res) => {
  const id = Number(req.params.id);
  const count = await prisma.attribute.count({ where: { categoryId: id } });
  if (count > 0) return res.status(400).json({ error: "Category still has attributes" });
  try {
    await prisma.category.delete({ where: { id } });
    res.json({ ok: true });
  } catch (e) {
    if (e.code === "P2025") return res.status(404).json({ error: "Not found" });
    throw e;
  }
});

// List / search attributes. Query: q (prefix), categoryId, recent (bool), take.
router.get("/", requireAuth, async (req, res) => {
  const { q, categoryId, recent } = req.query;
  const take = Math.min(Number(req.query.take) || 50, 200);
  const where = {};
  if (q) where.name = { startsWith: String(q), mode: "insensitive" }; // prefix lookup
  if (categoryId) where.categoryId = Number(categoryId);
  const orderBy = recent === "true" ? [{ usageCount: "desc" }, { updatedAt: "desc" }] : [{ name: "asc" }];
  const items = await prisma.attribute.findMany({ where, select: ATTR_SELECT, orderBy, take });
  res.json(items);
});

router.get("/operators/:type", requireAuth, (req, res) => {
  res.json(operatorsForType(req.params.type));
});

router.get("/:id", requireAuth, async (req, res) => {
  const attr = await prisma.attribute.findUnique({ where: { id: Number(req.params.id) }, select: ATTR_SELECT });
  if (!attr) return res.status(404).json({ error: "Not found" });
  res.json(attr);
});

// Create (recruiters + admin). Name globally unique.
router.post("/", requireRole("RECRUITER"), async (req, res) => {
  const { name, nameRu, type, categoryId, options, optionsRu, maxLength, regex, minValue, maxValue } = req.body;
  if (!name || !type || !categoryId)
    return res.status(400).json({ error: "name, type, categoryId are required" });
  try {
    const attr = await prisma.attribute.create({
      data: {
        name: name.trim(),
        nameRu: (nameRu || "").trim() || null,
        type,
        categoryId: Number(categoryId),
        options: Array.isArray(options) ? options : [],
        optionsRu: Array.isArray(optionsRu) ? optionsRu : [],
        maxLength: maxLength ?? null,
        regex: regex || null,
        minValue: minValue ?? null,
        maxValue: maxValue ?? null,
      },
      select: ATTR_SELECT,
    });
    res.status(201).json(attr);
  } catch (e) {
    if (e.code === "P2002") return res.status(409).json({ error: "Attribute name must be unique" });
    throw e;
  }
});

// Update with optimistic locking. Body must include version.
router.put("/:id", requireRole("RECRUITER"), async (req, res) => {
  const id = Number(req.params.id);
  const { name, nameRu, type, categoryId, options, optionsRu, maxLength, regex, minValue, maxValue, version } = req.body;
  if (version === undefined) return res.status(400).json({ error: "version is required" });
  try {
    const result = await prisma.attribute.updateMany({
      where: { id, version },
      data: {
        ...(name !== undefined ? { name: name.trim() } : {}),
        ...(nameRu !== undefined ? { nameRu: (nameRu || "").trim() || null } : {}),
        ...(type !== undefined ? { type } : {}),
        ...(categoryId !== undefined ? { categoryId: Number(categoryId) } : {}),
        ...(options !== undefined ? { options } : {}),
        ...(optionsRu !== undefined ? { optionsRu } : {}),
        ...(maxLength !== undefined ? { maxLength } : {}),
        ...(regex !== undefined ? { regex: regex || null } : {}),
        ...(minValue !== undefined ? { minValue } : {}),
        ...(maxValue !== undefined ? { maxValue } : {}),
        version: { increment: 1 },
      },
    });
    if (result.count === 0) {
      const current = await prisma.attribute.findUnique({ where: { id }, select: ATTR_SELECT });
      if (!current) return res.status(404).json({ error: "Not found" });
      return res.status(409).json({ error: "Version conflict", current });
    }
    const updated = await prisma.attribute.findUnique({ where: { id }, select: ATTR_SELECT });
    res.json(updated);
  } catch (e) {
    if (e.code === "P2002") return res.status(409).json({ error: "Attribute name must be unique" });
    throw e;
  }
});

// Delete. Builtin attributes (Me fields) cannot be deleted.
router.delete("/:id", requireRole("RECRUITER"), async (req, res) => {
  const id = Number(req.params.id);
  const attr = await prisma.attribute.findUnique({ where: { id } });
  if (!attr) return res.status(404).json({ error: "Not found" });
  if (attr.builtin) return res.status(400).json({ error: "Built-in attributes cannot be deleted" });
  await prisma.attribute.delete({ where: { id } });
  res.json({ ok: true });
});

export default router;
