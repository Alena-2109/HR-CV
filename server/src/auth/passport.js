import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { Strategy as GitHubStrategy } from "passport-github2";
import { Strategy as LocalStrategy } from "passport-local";
import bcrypt from "bcryptjs";
import { prisma } from "../prisma.js";

// Sessions store only the user id; deserializeUser loads the full record each request.
passport.serializeUser((user, done) => done(null, user.id));

passport.deserializeUser(async (id, done) => {
  try {
    const user = await prisma.user.findUnique({ where: { id } });
    done(null, user || false);
  } catch (e) {
    done(e);
  }
});

// Find-or-create a user for a social identity. New users default to CANDIDATE.
async function upsertSocialUser({ provider, providerId, email, name, photoUrl }) {
  const identity = await prisma.authIdentity.findUnique({
    where: { provider_providerId: { provider, providerId } },
    include: { user: true },
  });
  if (identity) return identity.user;

  // Link to an existing account by email when possible, else create a new one.
  let user = email ? await prisma.user.findUnique({ where: { email } }) : null;
  if (!user) {
    user = await prisma.user.create({
      data: { email: email || null, name: name || "User", photoUrl: photoUrl || null },
    });
  }
  await prisma.authIdentity.create({ data: { provider, providerId, userId: user.id } });
  return user;
}

// Local email/password strategy (used by admin login and email-confirmed registrations).
passport.use(
  new LocalStrategy({ usernameField: "email", passwordField: "password" }, async (email, password, done) => {
    try {
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user || !user.passwordHash) return done(null, false, { message: "Invalid credentials" });
      const ok = await bcrypt.compare(password, user.passwordHash);
      if (!ok) return done(null, false, { message: "Invalid credentials" });
      // Email confirmation is only enforced when REQUIRE_EMAIL_CONFIRMATION is on (default on).
      const requireConfirm = process.env.REQUIRE_EMAIL_CONFIRMATION !== "false";
      if (requireConfirm && !user.emailConfirmed) return done(null, false, { message: "Email not confirmed" });
      if (user.blocked) return done(null, false, { message: "Account is blocked" });
      return done(null, user);
    } catch (e) {
      return done(e);
    }
  })
);

const base = process.env.PORT ? `http://localhost:${process.env.PORT}` : "http://localhost:4000";

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: `${base}/api/auth/google/callback`,
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const user = await upsertSocialUser({
            provider: "google",
            providerId: profile.id,
            email: profile.emails?.[0]?.value,
            name: profile.displayName,
            photoUrl: profile.photos?.[0]?.value,
          });
          done(null, user);
        } catch (e) {
          done(e);
        }
      }
    )
  );
}

if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
  passport.use(
    new GitHubStrategy(
      {
        clientID: process.env.GITHUB_CLIENT_ID,
        clientSecret: process.env.GITHUB_CLIENT_SECRET,
        callbackURL: `${base}/api/auth/github/callback`,
        scope: ["user:email"],
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const user = await upsertSocialUser({
            provider: "github",
            providerId: profile.id,
            email: profile.emails?.[0]?.value,
            name: profile.displayName || profile.username,
            photoUrl: profile.photos?.[0]?.value,
          });
          done(null, user);
        } catch (e) {
          done(e);
        }
      }
    )
  );
}

export const googleEnabled = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
export const githubEnabled = !!(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET);
export default passport;
