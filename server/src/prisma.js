import { PrismaClient } from "@prisma/client";

// Single Prisma instance reused across the app (avoids exhausting DB connections).
export const prisma = new PrismaClient();
