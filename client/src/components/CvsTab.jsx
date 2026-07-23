import { useEffect, useState } from "react";
import { Table, Button, Modal, ListGroup, Badge, Stack } from "react-bootstrap";
import { useTranslation } from "react-i18next";
import { api } from "../api.js";
import { loc } from "../loc.js";

// Candidate's CVs (one per position). Create only for accessible positions.
export default function CvsTab({ onOpen }) {
  const { t } = useTranslation();
  const [cvs, setCvs] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [positions, setPositions] = useState([]);

  const load = () => api.get("/cvs/mine").then(setCvs).catch(() => {});
  useEffect(() => { load(); }, []);

  const openCreate = async () => {
    const all = await api.get("/positions");
    setPositions(all);
    setShowCreate(true);
  };

  const existingPositionIds = new Set(cvs.map((c) => c.position.id));

  const create = async (positionId) => {
    const r = await api.post("/cvs", { positionId });
    setShowCreate(false);
    await load();
    onOpen(r.id);
  };

  return (
    <>
      <Stack direction="horizontal" className="mb-2">
        <div className="me-auto text-muted small">{t("cvsTab.hint")}</div>
        <Button size="sm" onClick={openCreate}>{t("cvsTab.createCv")}</Button>
      </Stack>
      <Table hover responsive>
        <thead><tr><th>{t("common.position")}</th><th>{t("common.likes")}</th><th>{t("common.status")}</th><th>{t("common.updated")}</th></tr></thead>
        <tbody>
          {cvs.map((c) => (
            <tr key={c.id} className="clickable-row" onClick={() => onOpen(c.id)}>
              <td>{loc(c.position, "title")}</td>
              <td>{c.likes}</td>
              <td>{c.hidden ? <Badge bg="secondary">{t("common.hidden")}</Badge> : <Badge bg="success">{t("common.active")}</Badge>}</td>
              <td className="text-muted small">{new Date(c.updatedAt).toLocaleDateString()}</td>
            </tr>
          ))}
          {cvs.length === 0 && <tr><td colSpan={4} className="text-muted">{t("cvsTab.noCvs")}</td></tr>}
        </tbody>
      </Table>

      <Modal show={showCreate} onHide={() => setShowCreate(false)}>
        <Modal.Header closeButton><Modal.Title>{t("cvsTab.createCvFor")}</Modal.Title></Modal.Header>
        <Modal.Body>
          <ListGroup style={{ maxHeight: 400, overflowY: "auto" }}>
            {positions.map((p) => {
              const disabled = !p.accessible || existingPositionIds.has(p.id);
              return (
                <ListGroup.Item key={p.id} action disabled={disabled} onClick={() => create(p.id)}>
                  <strong>{loc(p, "title")}</strong>
                  {!p.accessible && <Badge bg="warning" text="dark" className="ms-2">{t("common.noAccess")}</Badge>}
                  {existingPositionIds.has(p.id) && <Badge bg="secondary" className="ms-2">{t("common.exists")}</Badge>}
                </ListGroup.Item>
              );
            })}
          </ListGroup>
        </Modal.Body>
      </Modal>
    </>
  );
}
