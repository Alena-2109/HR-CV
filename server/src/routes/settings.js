import { Router } from "express";
import { prisma } from "../prisma.js";
import { requireRole } from "../middleware/auth.js";

const router = Router();

const DEFAULTS = { appName: "CV Management", headerTitle: "CV Management System", logoUrl: null, faviconUrl: null };

async function getSettings() {
  const s = await prisma.siteSetting.findUnique({ where: { id: 1 } });
  return s || (await prisma.siteSetting.create({ data: { id: 1 } }));
}

// Public — the client needs the app name / logo / favicon to render the shell.
router.get("/", async (req, res) => {
  const s = await getSettings();
  res.json({ appName: s.appName, headerTitle: s.headerTitle, logoUrl: s.logoUrl, faviconUrl: s.faviconUrl });
});

// Admin — update branding. Sending null (or "") for logo/favicon removes it.
// Sending "__reset__" for a text field restores its default.
router.put("/", requireRole("ADMIN"), async (req, res) => {
  const { appName, headerTitle, logoUrl, faviconUrl } = req.body;
  const data = {};
  if (appName !== undefined) data.appName = appName === "__reset__" || !appName ? DEFAULTS.appName : appName;
  if (headerTitle !== undefined) data.headerTitle = headerTitle === "__reset__" || !headerTitle ? DEFAULTS.headerTitle : headerTitle;
  if (logoUrl !== undefined) data.logoUrl = logoUrl || null; // "" / null => delete
  if (faviconUrl !== undefined) data.faviconUrl = faviconUrl || null;
  const s = await prisma.siteSetting.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
  res.json({ appName: s.appName, headerTitle: s.headerTitle, logoUrl: s.logoUrl, faviconUrl: s.faviconUrl });
});

export default router;
