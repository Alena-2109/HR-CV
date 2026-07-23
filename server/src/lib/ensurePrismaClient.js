import { execSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, "../..");
const schemaPath = path.join(serverRoot, "prisma", "schema.prisma");
const generatedDir = path.join(serverRoot, "node_modules", ".prisma", "client");
const generatedEntry = path.join(generatedDir, "index.js");

// Why the Prisma client must be (re)generated, or null if it is already up to date.
// Staleness is decided by mtime, not by content: `prisma generate` stores a reformatted copy
// of the schema next to the client, so comparing text would report a difference every time.
function reasonToGenerate() {
  if (!fs.existsSync(generatedEntry)) return "Prisma client not generated yet (first run)";
  if (fs.statSync(schemaPath).mtimeMs > fs.statSync(generatedEntry).mtimeMs)
    return "Prisma schema is newer than the generated client";
  return null;
}

// Run `prisma generate` automatically so a fresh clone (or a schema edit) starts with one
// command. This MUST run before anything imports @prisma/client — that import fails outright
// when the client has never been generated, which is why it lives in its own module.
export function ensurePrismaClient() {
  const reason = reasonToGenerate();
  if (!reason) return false;
  console.log(`${reason} — running "prisma generate"…`);
  try {
    execSync("npx prisma generate", { cwd: serverRoot, stdio: "inherit", env: process.env });
    return true;
  } catch (e) {
    // A stale-but-working client is better than refusing to boot; only a missing one is fatal.
    // (On Windows `generate` also fails with EPERM while a running server locks the query engine.)
    if (fs.existsSync(generatedEntry)) {
      console.warn("prisma generate failed, continuing with the existing client:", e.message);
      return false;
    }
    console.error('prisma generate failed and no client exists. Run "npm --prefix server exec prisma generate" manually.');
    throw e;
  }
}
