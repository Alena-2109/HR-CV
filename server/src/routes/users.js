import { Router } from "express";
import { prisma } from "../prisma.js";
import { requireAuth, requireRole, isAdmin } from "../middleware/auth.js";
import { publicUser } from "./auth.js";
import { computeBadges, badgesSvg } from "../lib/badges.js";

const router = Router();

// Achievement stats for a user (projects, CVs, likes received). No N+1: three counts.
async function badgeStats(userId) {
  const [projects, cvs, likes] = await Promise.all([
    prisma.project.count({ where: { userId } }),
    prisma.cv.count({ where: { userId } }),
    prisma.like.count({ where: { cv: { userId } } }),
  ]);
  return { projects, cvs, likes };
}

// Badges as JSON (profile page panel).
router.get("/:id/badges", requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const user = await prisma.user.findUnique({ where: { id }, select: { name: true } });
  if (!user) return res.status(404).json({ error: "Not found" });
  const stats = await badgeStats(id);
  res.json({ name: user.name, stats, badges: computeBadges(stats) });
});

// Downloadable SVG badge panel.
router.get("/:id/badges.svg", async (req, res) => {
  const id = Number(req.params.id);
  const user = await prisma.user.findUnique({ where: { id }, select: { name: true } });
  if (!user) return res.status(404).send("Not found");
  const stats = await badgeStats(id);
  res.setHeader("Content-Type", "image/svg+xml");
  res.setHeader("Content-Disposition", `inline; filename="badges-${id}.svg"`);
  res.send(badgesSvg(user.name, stats));
});

// Current user (session). Also used by client to bootstrap auth state.
router.get("/me", (req, res) => {
  res.json(req.user ? publicUser(req.user) : null);
});

// Persist UI preferences (locale/theme) for the logged-in user.
router.put("/me/settings", requireAuth, async (req, res) => {
  const { locale, theme } = req.body;
  const updated = await prisma.user.update({
    where: { id: req.user.id },
    data: {
      ...(locale !== undefined ? { locale } : {}),
      ...(theme !== undefined ? { theme } : {}),
    },
  });
  res.json({ locale: updated.locale, theme: updated.theme });
});

// Public profile view (recruiters click author names -> here). Read-only summary.
router.get("/:id/public", requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: Number(req.params.id) },
    select: { id: true, name: true, photoUrl: true, roles: true },
  });
  if (!user) return res.status(404).json({ error: "Not found" });
  res.json(user);
});

// --- Admin: user management ---
router.get("/", requireRole("ADMIN"), async (req, res) => {
  const users = await prisma.user.findMany({
    select: {
      id: true, name: true, email: true, roles: true, blocked: true, createdAt: true,
      _count: { select: { cvs: true, projects: true } },
    },
    orderBy: { id: "asc" },
  });
  res.json(users);
});

router.put("/:id/roles", requireRole("ADMIN"), async (req, res) => {
  const roles = Array.isArray(req.body.roles) ? req.body.roles : [];
  const valid = roles.filter((r) => ["CANDIDATE", "RECRUITER", "ADMIN"].includes(r));
  const updated = await prisma.user.update({ where: { id: Number(req.params.id) }, data: { roles: valid } });
  res.json(publicUser(updated));
});

router.put("/:id/block", requireRole("ADMIN"), async (req, res) => {
  const blocked = !!req.body.blocked;
  const updated = await prisma.user.update({ where: { id: Number(req.params.id) }, data: { blocked } });
  res.json({ id: updated.id, blocked: updated.blocked });
});

router.delete("/:id", requireRole("ADMIN"), async (req, res) => {
  await prisma.user.delete({ where: { id: Number(req.params.id) } });
  res.json({ ok: true });
});

export default router;
