import { Router } from "express";
import { prisma } from "../prisma.js";
import { requireAuth, requireRole, hasRole, isAdmin } from "../middleware/auth.js";

// Factory so we can pass the Socket.io instance for realtime broadcast.
export default function discussionsRouter(io) {
  const router = Router();

  // Discussions are private to recruiters + admins. Candidates (and guests) never see them.
  // Chronological posts for a position. Author name links to public profile.
  router.get("/:positionId", requireRole("RECRUITER"), async (req, res) => {
    const positionId = Number(req.params.positionId);
    const posts = await prisma.discussionPost.findMany({
      where: { positionId },
      include: { author: { select: { id: true, name: true, photoUrl: true } } },
      orderBy: { createdAt: "asc" },
    });
    const canLinkAuthors = hasRole(req.user, "RECRUITER") || isAdmin(req.user);
    res.json(posts.map((p) => ({ ...p, canLinkAuthor: canLinkAuthors })));
  });

  // Append a post (always to the end). Broadcast to active viewers.
  router.post("/:positionId", requireRole("RECRUITER"), async (req, res) => {
    const positionId = Number(req.params.positionId);
    const content = (req.body?.content || "").trim();
    if (!content) return res.status(400).json({ error: "content required" });
    const position = await prisma.position.findUnique({ where: { id: positionId } });
    if (!position) return res.status(404).json({ error: "Position not found" });
    const post = await prisma.discussionPost.create({
      data: { positionId, authorId: req.user.id, content },
      include: { author: { select: { id: true, name: true, photoUrl: true } } },
    });
    io.to(`position:${positionId}`).emit("discussion:new", post);
    res.status(201).json(post);
  });

  return router;
}
