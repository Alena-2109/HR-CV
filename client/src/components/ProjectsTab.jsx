import { useState } from "react";
import { Card, Button, Modal, Form, Row, Col, Stack, Badge } from "react-bootstrap";
import { useTranslation } from "react-i18next";
import MDEditor from "@uiw/react-md-editor";
import TagInput from "./TagInput.jsx";
import Markdown from "./Markdown.jsx";
import { api } from "../api.js";

const blank = { name: "", periodStart: "", periodEnd: "", description: "", tags: [], version: 0 };

export default function ProjectsTab({ projects, ownerId, onChange }) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(null); // project object or null

  const openNew = () => setEditing({ ...blank });
  const openEdit = (p) =>
    setEditing({
      ...p,
      periodStart: p.periodStart ? p.periodStart.slice(0, 10) : "",
      periodEnd: p.periodEnd ? p.periodEnd.slice(0, 10) : "",
    });

  const save = async () => {
    const body = {
      name: editing.name,
      periodStart: editing.periodStart || null,
      periodEnd: editing.periodEnd || null,
      description: editing.description,
      tags: editing.tags,
    };
    if (ownerId) body.userId = Number(ownerId);
    if (editing.id) await api.put(`/projects/${editing.id}`, { ...body, version: editing.version });
    else await api.post("/projects", body);
    setEditing(null);
    onChange();
  };

  const remove = async (p) => {
    if (!confirm(t("projectsTab.confirmDelete"))) return;
    await api.del(`/projects/${p.id}`);
    onChange();
  };

  return (
    <>
      <Stack direction="horizontal" className="mb-2">
        <div className="me-auto text-muted small">{t("projectsTab.hint")}</div>
        <Button size="sm" onClick={openNew}>{t("projectsTab.addProject")}</Button>
      </Stack>
      <Row className="g-3">
        {projects.map((p) => (
          <Col md={6} key={p.id}>
            <Card body>
              <Stack direction="horizontal" className="mb-1">
                <strong className="me-auto">{p.name}</strong>
                <Button variant="outline-secondary" size="sm" className="me-1" onClick={() => openEdit(p)}>{t("common.edit")}</Button>
                <Button variant="outline-danger" size="sm" onClick={() => remove(p)}>{t("common.delete")}</Button>
              </Stack>
              <div className="text-muted small mb-2">
                {p.periodStart ? p.periodStart.slice(0, 10) : "?"} — {p.periodEnd ? p.periodEnd.slice(0, 10) : t("common.present")}
              </div>
              <Markdown>{p.description}</Markdown>
              <div className="mt-2">{p.tags.map((tg) => <Badge bg="secondary" className="me-1" key={tg}>{tg}</Badge>)}</div>
            </Card>
          </Col>
        ))}
        {projects.length === 0 && <div className="text-muted">{t("projectsTab.noProjects")}</div>}
      </Row>

      <Modal show={!!editing} onHide={() => setEditing(null)} size="lg">
        <Modal.Header closeButton><Modal.Title>{editing?.id ? t("projectsTab.editProject") : t("projectsTab.newProject")}</Modal.Title></Modal.Header>
        {editing && (
          <Modal.Body>
            <Form.Group className="mb-2">
              <Form.Label>{t("projectsTab.projectName")}</Form.Label>
              <Form.Control value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            </Form.Group>
            <Row className="g-2 mb-2">
              <Col><Form.Label>{t("projectsTab.from")}</Form.Label><Form.Control type="date" value={editing.periodStart} onChange={(e) => setEditing({ ...editing, periodStart: e.target.value })} /></Col>
              <Col><Form.Label>{t("projectsTab.to")}</Form.Label><Form.Control type="date" value={editing.periodEnd} onChange={(e) => setEditing({ ...editing, periodEnd: e.target.value })} /></Col>
            </Row>
            <Form.Group className="mb-2">
              <Form.Label>{t("projectsTab.descMarkdown")}</Form.Label>
              <div data-color-mode="inherit">
                <MDEditor value={editing.description} onChange={(v) => setEditing({ ...editing, description: v || "" })} height={180} />
              </div>
            </Form.Group>
            <Form.Group className="mb-2">
              <Form.Label>{t("projectsTab.techTags")}</Form.Label>
              <TagInput value={editing.tags} onChange={(tags) => setEditing({ ...editing, tags })} />
            </Form.Group>
          </Modal.Body>
        )}
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setEditing(null)}>{t("common.cancel")}</Button>
          <Button onClick={save}>{t("common.save")}</Button>
        </Modal.Footer>
      </Modal>
    </>
  );
}
