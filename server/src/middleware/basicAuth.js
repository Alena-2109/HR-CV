import crypto from "crypto";

// HTTP Basic Auth guard for the Swagger docs so they are not publicly accessible.
// Credentials come from SWAGGER_USER / SWAGGER_PASSWORD (defaults docs / docs123).
export function basicAuth(req, res, next) {
  const user = process.env.SWAGGER_USER || "docs";
  const pass = process.env.SWAGGER_PASSWORD || "docs123";

  const header = req.headers.authorization || "";
  const [scheme, encoded] = header.split(" ");
  if (scheme === "Basic" && encoded) {
    const [u, p] = Buffer.from(encoded, "base64").toString().split(":");
    if (safeEqual(u, user) && safeEqual(p, pass)) return next();
  }
  res.set("WWW-Authenticate", 'Basic realm="API Docs"');
  return res.status(401).send("Authentication required");
}

function safeEqual(a = "", b = "") {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}
