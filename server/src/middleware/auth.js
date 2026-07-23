// Auth/role guards. req.user is populated by passport (deserializeUser loads the full user).

export function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: "Authentication required" });
  if (req.user.blocked) return res.status(403).json({ error: "Account is blocked" });
  next();
}

export function hasRole(user, ...roles) {
  if (!user) return false;
  if (user.roles.includes("ADMIN")) return true; // admin can do anything
  return roles.some((r) => user.roles.includes(r));
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "Authentication required" });
    if (req.user.blocked) return res.status(403).json({ error: "Account is blocked" });
    if (!hasRole(req.user, ...roles))
      return res.status(403).json({ error: "Insufficient permissions" });
    next();
  };
}

export const isAdmin = (user) => !!user && user.roles.includes("ADMIN");
export const isRecruiter = (user) => hasRole(user, "RECRUITER");
export const isCandidate = (user) => hasRole(user, "CANDIDATE");
