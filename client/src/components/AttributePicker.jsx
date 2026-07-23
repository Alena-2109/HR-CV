import { useEffect, useState } from "react";
import { Modal, Form, ListGroup, Row, Col, Button, Badge } from "react-bootstrap";
import { useTranslation } from "react-i18next";
import { api } from "../api.js";
import { loc } from "../loc.js";

// Attribute selection dialog. Supports prefix lookup, recently-used, and category filter
// (library may be large). Calls onPick(attribute).
export default function AttributePicker({ show, onHide, onPick, excludeIds = [] }) {
  const { t } = useTranslation();
  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [recent, setRecent] = useState(false);
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);

  useEffect(() => {
    if (show) api.get("/attributes/categories").then(setCategories).catch(() => {});
  }, [show]);

  useEffect(() => {
    if (!show) return;
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (categoryId) params.set("categoryId", categoryId);
    if (recent) params.set("recent", "true");
    api.get(`/attributes?${params.toString()}`).then(setItems).catch(() => {});
  }, [show, q, categoryId, recent]);

  const exclude = new Set(excludeIds);

  return (
    <Modal show={show} onHide={onHide} size="lg">
      <Modal.Header closeButton><Modal.Title>{t("attributePicker.title")}</Modal.Title></Modal.Header>
      <Modal.Body>
        <Row className="g-2 mb-3">
          <Col md={6}><Form.Control placeholder={t("attributePicker.lookupPrefix")} value={q} onChange={(e) => setQ(e.target.value)} /></Col>
          <Col md={4}>
            <Form.Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">{t("common.all")}</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{loc(c)}</option>)}
            </Form.Select>
          </Col>
          <Col md={2}>
            <Button variant={recent ? "primary" : "outline-secondary"} className="w-100" onClick={() => setRecent(!recent)}>
              {t("attributePicker.recent")}
            </Button>
          </Col>
        </Row>
        <ListGroup style={{ maxHeight: 360, overflowY: "auto" }}>
          {items.map((a) => (
            <ListGroup.Item
              key={a.id}
              action
              disabled={exclude.has(a.id)}
              onClick={() => { onPick(a); onHide(); }}
            >
              <strong>{loc(a)}</strong>{" "}
              <Badge bg="secondary">{a.type}</Badge>{" "}
              <span className="text-muted small">{loc(a.category)}</span>
            </ListGroup.Item>
          ))}
          {items.length === 0 && <div className="text-muted p-2">{t("attributePicker.noAttributes")}</div>}
        </ListGroup>
      </Modal.Body>
    </Modal>
  );
}
