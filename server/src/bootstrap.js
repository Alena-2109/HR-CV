// Entry point. Guarantees the generated Prisma client exists BEFORE the app is loaded —
// `import { PrismaClient } from "@prisma/client"` throws on a fresh clone where
// `prisma generate` has never run, so index.js can only be imported dynamically after this.
import { ensurePrismaClient } from "./lib/ensurePrismaClient.js";

ensurePrismaClient();
await import("./index.js");
