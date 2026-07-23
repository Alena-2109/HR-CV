import { Router } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import passport from "../auth/passport.js";
import { googleEnabled, githubEnabled } from "../auth/passport.js";
import { prisma } from "../prisma.js";
import { sendConfirmationEmail } from "../lib/mailer.js";

const router = Router();
const CLIENT = process.env.CLIENT_URL || "http://localhost:5173";

// Email confirmation is mandatory unless explicitly disabled via env.
const requireEmailConfirmation = () => process.env.REQUIRE_EMAIL_CONFIRMATION !== "false";

// Which providers are configured (client hides unavailable buttons).
router.get("/providers", (req, res) => {
  res.json({
    google: googleEnabled,
    github: githubEnabled,
    dev: process.env.ENABLE_DEV_LOGIN === "true" && process.env.NODE_ENV !== "production",
    local: true,
    requireEmailConfirmation: requireEmailConfirmation(),
  });
});

// Local login (email + password). Admin is seeded and can log in immediately.
router.post("/login", (req, res, next) => {
  passport.authenticate("local", (err, user, info) => {
    if (err) return next(err);
    if (!user) return res.status(401).json({ error: info?.message || "Invalid credentials" });
    req.login(user, (e) => {
      if (e) return next(e);
      res.json(publicUser(user));
    });
  })(req, res, next);
});

// Register with email confirmation (email-auth bonus). New users start unconfirmed.
router.post("/register", async (req, res) => {
  const email = (req.body?.email || "").trim().toLowerCase();
  const password = req.body?.password || "";
  const name = (req.body?.name || "").trim() || email.split("@")[0];
  // Self-service registration may pick CANDIDATE (default) or RECRUITER (HR tab).
  // ADMIN can never be self-assigned — anything else falls back to CANDIDATE.
  const role = req.body?.role === "RECRUITER" ? "RECRUITER" : "CANDIDATE";
  const roles = [role];
  if (!email || password.length < 6)
    return res.status(400).json({ error: "Email and a password (min 6 chars) are required" });
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return res.status(409).json({ error: "Email already registered" });
  const passwordHash = await bcrypt.hash(password, 10);

  // If confirmation is optional, the account is active immediately.
  if (!requireEmailConfirmation()) {
    await prisma.user.create({ data: { email, name, passwordHash, roles, emailConfirmed: true } });
    return res.status(201).json({ ok: true, confirmationRequired: false });
  }

  const confirmToken = crypto.randomBytes(24).toString("hex");
  await prisma.user.create({ data: { email, name, passwordHash, roles, confirmToken, emailConfirmed: false } });
  const base = process.env.PORT ? `http://localhost:${process.env.PORT}` : "http://localhost:4000";
  const link = `${base}/api/auth/confirm?token=${confirmToken}`;
  const result = await sendConfirmationEmail(email, link);
  res.status(201).json({ ok: true, confirmationRequired: true, emailSent: result.sent, confirmLink: result.link });
});

// Confirm email via the token link, then redirect to the client login page.
router.get("/confirm", async (req, res) => {
  const token = String(req.query.token || "");
  const user = token ? await prisma.user.findFirst({ where: { confirmToken: token } }) : null;
  if (!user) return res.redirect(`${CLIENT}/login?confirmed=invalid`);
  await prisma.user.update({ where: { id: user.id }, data: { emailConfirmed: true, confirmToken: null } });
  res.redirect(`${CLIENT}/login?confirmed=1`);
});

if (googleEnabled) {
  router.get("/google", passport.authenticate("google", { scope: ["profile", "email"] }));
  router.get(
    "/google/callback",
    passport.authenticate("google", { failureRedirect: `${CLIENT}/login?error=google` }),
    (req, res) => res.redirect(CLIENT)
  );
}

if (githubEnabled) {
  router.get("/github", passport.authenticate("github", { scope: ["user:email"] }));
  router.get(
    "/github/callback",
    passport.authenticate("github", { failureRedirect: `${CLIENT}/login?error=github` }),
    (req, res) => res.redirect(CLIENT)
  );
}

// Dev-only passwordless login so the app is testable before OAuth creds exist.
// Hard-disabled in production (it can mint an ADMIN session without a password).
// POST { name, role } -> creates/loads a user and logs in.
if (process.env.ENABLE_DEV_LOGIN === "true" && process.env.NODE_ENV !== "production") {
  router.post("/dev-login", async (req, res, next) => {
    const name = (req.body?.name || "Dev User").trim();
    const role = req.body?.role || "CANDIDATE";
    const email = `${name.toLowerCase().replace(/[^a-z0-9]+/g, ".")}@dev.local`;
    let user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      user = await prisma.user.create({ data: { email, name, roles: [role] } });
    }
    req.login(user, (err) => {
      if (err) return next(err);
      res.json(publicUser(user));
    });
  });
}

router.post("/logout", (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);
    req.session.destroy(() => res.json({ ok: true }));
  });
});

export function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    photoUrl: u.photoUrl,
    roles: u.roles,
    blocked: u.blocked,
    locale: u.locale,
    theme: u.theme,
  };
}

export default router;
