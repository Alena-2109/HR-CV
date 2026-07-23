import { Router } from "express";
import { prisma } from "../prisma.js";

const router = Router();

// Public client config — decides how the image pickers behave.
// ENABLE_CLOUDINARY_UPLOAD=true  -> drag-n-drop straight to Cloudinary (nothing hits our server)
// ENABLE_CLOUDINARY_UPLOAD=false -> "Upload" button posting to /api/uploads (local storage)
router.get("/config", (req, res) => {
  res.json({
    cloudinaryEnabled: process.env.ENABLE_CLOUDINARY_UPLOAD === "true",
    cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || "",
    cloudinaryUploadPreset: process.env.CLOUDINARY_UPLOAD_PRESET || "",
  });
});

// Public statistics (visible to non-authenticated users too).
router.get("/stats", async (req, res) => {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [cvsLast24h, totalPositions, totalCvs, totalCandidates, totalRecruiters] = await Promise.all([
    prisma.cv.count({ where: { createdAt: { gte: since } } }),
    prisma.position.count(),
    prisma.cv.count(),
    prisma.user.count({ where: { roles: { has: "CANDIDATE" } } }),
    prisma.user.count({ where: { roles: { has: "RECRUITER" } } }),
  ]);
  res.json({ cvsLast24h, totalPositions, totalCvs, totalCandidates, totalRecruiters });
});

// Latest positions (table).
router.get("/latest-positions", async (req, res) => {
  const positions = await prisma.position.findMany({
    select: { id: true, title: true, titleRu: true, shortDescription: true, shortDescriptionRu: true, updatedAt: true, _count: { select: { cvs: true } } },
    orderBy: { updatedAt: "desc" },
    take: 10,
  });
  res.json(positions.map((p) => ({ ...p, cvCount: p._count.cvs })));
});

// Most popular positions: top 5 by number of submitted CVs.
router.get("/popular-positions", async (req, res) => {
  const grouped = await prisma.cv.groupBy({
    by: ["positionId"],
    _count: { positionId: true },
    orderBy: { _count: { positionId: "desc" } },
    take: 5,
  });
  const ids = grouped.map((g) => g.positionId);
  if (!ids.length) return res.json([]);
  const positions = await prisma.position.findMany({
    where: { id: { in: ids } },
    select: { id: true, title: true, titleRu: true, shortDescription: true, shortDescriptionRu: true },
  });
  const byId = Object.fromEntries(positions.map((p) => [p.id, p]));
  res.json(grouped.map((g) => ({ ...byId[g.positionId], cvCount: g._count.positionId })));
});

// Tag cloud: technology tags with usage weight.
router.get("/tag-cloud", async (req, res) => {
  const tags = await prisma.tag.findMany({
    select: { id: true, name: true, _count: { select: { projects: true } } },
    orderBy: { projects: { _count: "desc" } },
    take: 40,
  });
  res.json(tags.filter((t) => t._count.projects > 0).map((t) => ({ id: t.id, name: t.name, count: t._count.projects })));
});

export default router;
