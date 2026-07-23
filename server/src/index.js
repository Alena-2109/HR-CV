import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import session from "express-session";
import { createServer } from "http";
import { Server as SocketServer } from "socket.io";
import connectPgSimple from "connect-pg-simple";
import { execSync } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import pg from "pg";
import swaggerUi from "swagger-ui-express";
import passport from "./auth/passport.js";
import { basicAuth } from "./middleware/basicAuth.js";
import { openapiSpec } from "./docs/openapi.js";
import { prisma } from "./prisma.js";
import { Prisma } from "@prisma/client";
import { seed } from "../prisma/seed.js";

import authRouter from "./routes/auth.js";
import usersRouter from "./routes/users.js";
import attributesRouter from "./routes/attributes.js";
import positionsRouter from "./routes/positions.js";
import profileRouter from "./routes/profile.js";
import projectsRouter from "./routes/projects.js";
import cvsRouter from "./routes/cvs.js";
import likesRouter from "./routes/likes.js";
import mainRouter from "./routes/main.js";
import searchRouter from "./routes/search.js";
import discussionsRouter from "./routes/discussions.js";
import settingsRouter from "./routes/settings.js";
import uploadsRouter, { uploadsDir } from "./routes/uploads.js";

const app = express();
const server = createServer(app);
const io = new SocketServer(server, {
  cors: { origin: process.env.CLIENT_URL || "http://localhost:5173", credentials: true },
});

const PORT = process.env.PORT || 4000;

const isProd = process.env.NODE_ENV === "production";

app.set("trust proxy", 1);
// Security headers. crossOriginResourcePolicy relaxed so the client (different port in dev)
// can load the badge SVG / PDF; CSP is left to the SPA host in production.
app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173", credentials: true }));
app.use(express.json({ limit: "1mb" }));

// Session stored in Postgres (connect-pg-simple auto-creates its table).
const PgStore = connectPgSimple(session);
app.use(
  session({
    store: new PgStore({ conString: process.env.DATABASE_URL, createTableIfMissing: true }),
    secret: process.env.SESSION_SECRET || "dev-secret",
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 1000 * 60 * 60 * 24 * 7, httpOnly: true, sameSite: "lax", secure: isProd },
  })
);
app.use(passport.initialize());
app.use(passport.session());

// Throttle auth endpoints to slow brute-force / abuse (login, register, dev-login).
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  // Don't rate-limit OAuth GET redirects/callbacks.
  skip: (req) => req.method === "GET",
});

// Swagger API docs, protected by HTTP Basic Auth (not publicly accessible).
app.use("/api/docs", basicAuth, swaggerUi.serve, swaggerUi.setup(openapiSpec, { customSiteTitle: "CV Management API" }));

// Routes
app.get("/api/health", (req, res) => res.json({ ok: true }));
app.use("/api/auth", authLimiter, authRouter);
app.use("/api/settings", settingsRouter);
app.use("/api/users", usersRouter);
app.use("/api/attributes", attributesRouter);
app.use("/api/positions", positionsRouter);
app.use("/api/profile", profileRouter);
app.use("/api/projects", projectsRouter);
app.use("/api/cvs", cvsRouter);
app.use("/api/likes", likesRouter);
app.use("/api/main", mainRouter);
app.use("/api/search", searchRouter);
app.use("/api/discussions", discussionsRouter(io));
app.use("/api/uploads", uploadsRouter);

// Uploaded images are served straight from disk (immutable — filenames are content-random).
app.use("/uploads", express.static(uploadsDir, { maxAge: "1y", immutable: true }));

// Socket.io: viewers join a per-position room to receive new discussion posts (2-5s realtime).
io.on("connection", (socket) => {
  socket.on("discussion:join", (positionId) => socket.join(`position:${positionId}`));
  socket.on("discussion:leave", (positionId) => socket.leave(`position:${positionId}`));
});

// Serve the built React SPA when it exists (production / PM2 single-process deployment).
// Dev uses the Vite server on :5173 instead, so this is a no-op there.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(__dirname, "../../client/dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  // SPA fallback for non-API GET routes.
  app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(clientDist, "index.html")));
  console.log("Serving client build from", clientDist);
}

// Central error handler.
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

// Create functional full-text GIN indexes so search never full-scans.
async function ensureSearchIndexes() {
  const stmts = [
    // Drop the old single-language position index so we can recreate it covering the RU columns too.
    `DROP INDEX IF EXISTS position_fts`,
    `CREATE INDEX IF NOT EXISTS position_fts ON "Position" USING gin (to_tsvector('english', coalesce(title,'') || ' ' || coalesce("titleRu",'') || ' ' || coalesce("shortDescription",'') || ' ' || coalesce("shortDescriptionRu",'')))`,
    `CREATE INDEX IF NOT EXISTS user_name_fts ON "User" USING gin (to_tsvector('english', coalesce(name,'')))`,
    `CREATE INDEX IF NOT EXISTS attrvalue_fts ON "AttributeValue" USING gin (to_tsvector('english', coalesce("valueString",'') || ' ' || coalesce("valueText",'') || ' ' || coalesce("valueOption",'')))`,
  ];
  for (const s of stmts) {
    try {
      await prisma.$executeRawUnsafe(s);
    } catch (e) {
      console.warn("index setup skipped:", e.message);
    }
  }
}

// Create the target database if it does not exist yet (so first run is one command).
// Connects to the maintenance "postgres" DB with the same credentials.
async function ensureDatabase() {
  const url = new URL(process.env.DATABASE_URL);
  const dbName = url.pathname.replace(/^\//, "").split("?")[0];
  // Whitelist the identifier — it is interpolated into CREATE DATABASE and cannot be parameterized.
  if (!/^[A-Za-z0-9_]+$/.test(dbName)) throw new Error(`Unsafe database name in DATABASE_URL: "${dbName}"`);
  const admin = new pg.Client({
    host: url.hostname,
    port: Number(url.port || 5432),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: "postgres",
  });
  await admin.connect();
  const exists = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
  if (exists.rowCount === 0) {
    await admin.query(`CREATE DATABASE "${dbName}"`);
    console.log(`Created database "${dbName}".`);
  }
  await admin.end();
}

// Apply pending migrations automatically. `migrate deploy` only runs migrations that have
// not been applied yet (tracked in _prisma_migrations), so repeated starts are no-ops.
function runMigrations() {
  try {
    execSync("npx prisma migrate deploy", { stdio: "inherit", env: process.env });
    console.log("Migrations applied (or already up to date).");
  } catch (e) {
    console.error("Migration step failed:", e.message);
    throw e;
  }
}

// Express 4 does not forward rejections thrown inside async route handlers, so an unexpected
// DB error would otherwise kill the process (and under `node --watch` leave it dead with
// "Failed running 'src/index.js'"). Log and keep serving instead.
process.on("unhandledRejection", (reason) => console.error("Unhandled promise rejection:", reason));
process.on("uncaughtException", (err) => console.error("Uncaught exception:", err));

// A restart racing with the previous process still holding the port must not be fatal:
// retry briefly instead of exiting.
server.on("error", (err) => {
  if (err.code !== "EADDRINUSE") throw err;
  console.warn(`Port ${PORT} still busy (previous instance shutting down) — retrying in 1s…`);
  setTimeout(() => server.listen(PORT), 1000);
});

async function start() {
  try {
    await ensureDatabase();
    runMigrations();
    await prisma.$connect();
    await ensureSearchIndexes();
    // Idempotent seed — upserts/guards mean re-running never duplicates data.
    const info = await seed(prisma);
    console.log(`DB ready. Admin login: ${info.adminEmail} / ${info.adminPassword}`);
  } catch (e) {
    console.error("Startup DB error (is DATABASE_URL correct & Postgres running?):", e.message);
  }
  server.listen(PORT, () => console.log(`Server listening on http://localhost:${PORT}`));
}

start();
