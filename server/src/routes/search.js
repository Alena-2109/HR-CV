import { Router } from "express";
import { prisma } from "../prisma.js";
import { requireAuth, hasRole, isAdmin } from "../middleware/auth.js";
import { Prisma } from "@prisma/client";

const router = Router();

// Global full-text search from the header. Uses Postgres websearch_to_tsquery against
// functional GIN indexes (see ensureSearchIndexes in index.js) — no full table scan.
router.get("/", requireAuth, async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (!q) return res.json({ positions: [], cvs: [] });

  // Positions (everyone).
  const positions = await prisma.$queryRaw(Prisma.sql`
    SELECT id, title, "titleRu", "shortDescription", "shortDescriptionRu"
    FROM "Position"
    WHERE to_tsvector('english', coalesce(title,'') || ' ' || coalesce("titleRu",'') || ' ' || coalesce("shortDescription",'') || ' ' || coalesce("shortDescriptionRu",''))
          @@ websearch_to_tsquery('english', ${q})
    ORDER BY "updatedAt" DESC
    LIMIT 20`);

  let cvs = [];
  // CVs are searchable by recruiters/admin (candidate name or attribute text values).
  if (hasRole(req.user, "RECRUITER") || isAdmin(req.user)) {
    cvs = await prisma.$queryRaw(Prisma.sql`
      SELECT DISTINCT c.id AS "cvId", u.id AS "userId", u.name AS "userName",
             p.id AS "positionId", p.title AS "positionTitle"
      FROM "Cv" c
      JOIN "User" u ON u.id = c."userId"
      JOIN "Position" p ON p.id = c."positionId"
      LEFT JOIN "AttributeValue" av ON av."userId" = u.id
      WHERE c.hidden = false AND (
        to_tsvector('english', coalesce(u.name,'')) @@ websearch_to_tsquery('english', ${q})
        OR to_tsvector('english',
             coalesce(av."valueString",'') || ' ' || coalesce(av."valueText",'') || ' ' ||
             coalesce(av."valueOption",'')) @@ websearch_to_tsquery('english', ${q})
      )
      LIMIT 30`);

    // Attach like counts without N+1.
    const ids = cvs.map((r) => r.cvId);
    if (ids.length) {
      const counts = await prisma.like.groupBy({ by: ["cvId"], where: { cvId: { in: ids } }, _count: { cvId: true } });
      const byCv = Object.fromEntries(counts.map((c) => [c.cvId, c._count.cvId]));
      cvs = cvs.map((r) => ({ ...r, likes: byCv[r.cvId] || 0 }));
    }
  }

  res.json({ positions, cvs });
});

export default router;
