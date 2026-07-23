import { useEffect, useRef, useState } from "react";
import { Card, Form, Button, Stack } from "react-bootstrap";
import { Link } from "react-router-dom";
import { io } from "socket.io-client";
import { useTranslation } from "react-i18next";
import MDEditor from "@uiw/react-md-editor";
import Markdown from "./Markdown.jsx";
import { api } from "../api.js";

// Per-position discussion. Append-only, chronological. Realtime via Socket.io room.
export default function Discussion({ positionId }) {
  const { t } = useTranslation();
  const [posts, setPosts] = useState([]);
  const [text, setText] = useState("");
  const socketRef = useRef(null);
  const endRef = useRef(null);

  useEffect(() => {
    api.get(`/discussions/${positionId}`).then(setPosts).catch(() => {});
    const socket = io("/", { withCredentials: true });
    socketRef.current = socket;
    socket.emit("discussion:join", positionId);
    socket.on("discussion:new", (post) => setPosts((p) => [...p, post]));
    return () => {
      socket.emit("discussion:leave", positionId);
      socket.disconnect();
    };
  }, [positionId]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [posts.length]);

  const send = async () => {
    if (!text.trim()) return;
    // Optimistic UI is avoided; the socket broadcast (incl. our own) appends it.
    await api.post(`/discussions/${positionId}`, { content: text });
    setText("");
  };

  return (
    <div>
      <div style={{ maxHeight: 400, overflowY: "auto" }} className="mb-3">
        {posts.map((p) => (
          <div className="discussion-post" key={p.id}>
            <Stack direction="horizontal" className="gap-2">
              <strong>
                {p.canLinkAuthor ? <Link to={`/users/${p.author.id}`}>{p.author.name}</Link> : p.author.name}
              </strong>
              <span className="text-muted small">{new Date(p.createdAt).toLocaleString()}</span>
            </Stack>
            <Markdown>{p.content}</Markdown>
          </div>
        ))}
        {posts.length === 0 && <div className="text-muted">{t("discussion.noMessages")}</div>}
        <div ref={endRef} />
      </div>
      <Card body>
        <div data-color-mode="inherit" className="mb-2">
          <MDEditor value={text} onChange={(v) => setText(v || "")} height={100} preview="edit" />
        </div>
        <Button size="sm" onClick={send}>{t("common.send")}</Button>
      </Card>
    </div>
  );
}
