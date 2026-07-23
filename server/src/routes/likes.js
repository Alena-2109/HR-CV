import { Router } from "express";
import { prisma } from "../prisma.js";
import { requireRole } from "../middleware/auth.js";

const router = Router();

// Like a CV (recruiters only, at most one per recruiter per CV).
router.post("/:cvId", requireRole("RECRUITER"), async (req, res) => {
  const cvId = Number(req.params.cvId);
  const cv = await prisma.cv.findUnique({ where: { id: cvId } });
  if (!cv) return res.status(404).json({ error: "CV not found" });
  await prisma.like.upsert({
    where: { cvId_recruiterId: { cvId, recruiterId: req.user.id } },
    update: {},
    create: { cvId, recruiterId: req.user.id },
  });
  const likes = await prisma.like.count({ where: { cvId } });
  res.json({ liked: true, likes });
});

router.delete("/:cvId", requireRole("RECRUITER"), async (req, res) => {
  const cvId = Number(req.params.cvId);
  await prisma.like.deleteMany({ where: { cvId, recruiterId: req.user.id } });
  const likes = await prisma.like.count({ where: { cvId } });
  res.json({ liked: false, likes });
});

// Whether the current recruiter has liked a CV (+ total).
router.get("/:cvId", requireRole("RECRUITER"), async (req, res) => {
  const cvId = Number(req.params.cvId);
  const [mine, likes] = await Promise.all([
    prisma.like.findUnique({ where: { cvId_recruiterId: { cvId, recruiterId: req.user.id } } }),
    prisma.like.count({ where: { cvId } }),
  ]);
  res.json({ liked: !!mine, likes });
});

export default router;
