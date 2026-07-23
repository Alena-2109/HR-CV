import { useEffect, useState, useCallback } from "react";
import { Table, Button, Modal, Form, Row, Col, Badge, Stack, Alert, ListGroup } from "react-bootstrap";
import { useTranslation } from "react-i18next";
import { api } from "../api.js";
import { loc } from "../loc.js";

const TYPES = ["STRING", "TEXT", "IMAGE", "NUMERIC", "DATE", "PERIOD", "BOOLEAN", "SELECT"];
const blank = { name: "", nameRu: "", type: "STRING", categoryId: "", options: [], optionsRu: [], version: 0 };

export default function AttributeLibrary() {
  const { t } = useTranslation();
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const [showCats, setShowCats] = useState(false);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (categoryId) params.set("categoryId", categoryId);
    setItems(await api.get(`/attributes?${params.toString()}`));
  }, [q, categoryId]);

  const loadCategories = useCallback(() => api.get("/attributes/categories").then(setCategories), []);

  useEffect(() => { loadCategories(); }, [loadCategories]);
  useEffect(() => { load(); }, [load]);

  const openNew = () => { setError(""); setEditing({ ...blank, categoryId: categories[0]?.id || "" }); };
  const openEdit = (a) => { setError(""); setEditing({ ...a, categoryId: a.categoryId, options: a.options || [], optionsRu: a.optionsRu || [] }); };

  const save = async () => {
    setError("");
    const body = {
      name: editing.name,
      nameRu: editing.nameRu || "",
      type: editing.type,
      categoryId: Number(editing.categoryId),
      options: editing.type === "SELECT" ? editing.options : [],
      optionsRu: editing.type === "SELECT" ? editing.optionsRu : [],
      minValue: editing.minValue ?? null,
      maxValue: editing.maxValue ?? null,
      maxLength: editing.maxLength ?? null,
      regex: editing.regex ?? null,
    };
    try {
      if (editing.id) await api.put(`/attributes/${editing.id}`, { ...body, version: editing.version });
      else await api.post("/attributes", body);
      setEditing(null);
      load();
    } catch (e) {
      setError(e.payload?.error || e.message);
    }
  };

  const remove = async (a) => {
    if (a.builtin) return;
    if (!confirm(t("attributeLibrary.confirmDelete", { name: loc(a) }))) return;
    try { await api.del(`/attributes/${a.id}`); load(); }
    catch (e) { alert(e.payload?.error || e.message); }
  };

  return (
    <>
      <Stack direction="horizontal" className="mb-3 gap-2">
        <h4 className="mb-0 me-auto">{t("nav.library")}</h4>
        <Form.Control size="sm" placeholder={t("attributeLibrary.prefix")} style={{ maxWidth: 160 }} value={q} onChange={(e) => setQ(e.target.value)} />
        <Form.Select size="sm" style={{ maxWidth: 200 }} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">{t("common.all")}</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{loc(c)}</option>)}
        </Form.Select>
        <Button size="sm" variant="outline-secondary" onClick={() => setShowCats(true)}>{t("attributeLibrary.categories")}</Button>
        <Button size="sm" onClick={openNew}>{t("common.add")}</Button>
      </Stack>

      <Table hover responsive>
        <thead><tr><th>{t("common.name")}</th><th>{t("common.type")}</th><th>{t("common.category")}</th><th></th></tr></thead>
        <tbody>
          {items.map((a) => (
            <tr key={a.id} className="clickable-row" onClick={() => openEdit(a)}>
              <td>{loc(a)} {a.builtin && <Badge bg="secondary">{t("common.builtIn")}</Badge>}</td>
              <td>{a.type}</td>
              <td>{loc(a.category)}</td>
              <td onClick={(e) => e.stopPropagation()} style={{ width: 40 }}>
                {!a.builtin && <Button variant="link" size="sm" className="text-danger p-0" onClick={() => remove(a)}>×</Button>}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>

      <Modal show={!!editing} onHide={() => setEditing(null)}>
        <Modal.Header closeButton><Modal.Title>{editing?.id ? t("attributeLibrary.editAttribute") : t("attributeLibrary.newAttribute")}</Modal.Title></Modal.Header>
        {editing && (
          <Modal.Body>
            {error && <Alert variant="danger">{error}</Alert>}
            <Row className="g-2 mb-2">
              <Col md={6}>
                <Form.Label>{t("attributeLibrary.nameUnique")}</Form.Label>
                <Form.Control value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
              </Col>
              <Col md={6}>
                <Form.Label>{t("attributeLibrary.nameRu")}</Form.Label>
                <Form.Control value={editing.nameRu || ""} onChange={(e) => setEditing({ ...editing, nameRu: e.target.value })} />
              </Col>
            </Row>
            <Row className="g-2 mb-2">
              <Col>
                <Form.Label>{t("common.type")}</Form.Label>
                <Form.Select value={editing.type} disabled={!!editing.id} onChange={(e) => setEditing({ ...editing, type: e.target.value })}>
                  {TYPES.map((tp) => <option key={tp}>{tp}</option>)}
                </Form.Select>
              </Col>
              <Col>
                <Form.Label>{t("common.category")}</Form.Label>
                <Form.Select value={editing.categoryId} onChange={(e) => setEditing({ ...editing, categoryId: e.target.value })}>
                  {categories.map((c) => <option key={c.id} value={c.id}>{loc(c)}</option>)}
                </Form.Select>
              </Col>
            </Row>
            {editing.type === "SELECT" && (
              <Row className="g-2 mb-2">
                <Col md={6}>
                  <Form.Label>{t("attributeLibrary.options")}</Form.Label>
                  <Form.Control value={editing.options.join(", ")}
                    onChange={(e) => setEditing({ ...editing, options: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })} />
                </Col>
                <Col md={6}>
                  <Form.Label>{t("attributeLibrary.optionsRu")}</Form.Label>
                  <Form.Control value={editing.optionsRu.join(", ")}
                    onChange={(e) => setEditing({ ...editing, optionsRu: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })} />
                  <Form.Text muted>{t("attributeLibrary.optionsRuHint")}</Form.Text>
                </Col>
              </Row>
            )}
            {editing.type === "NUMERIC" && (
              <Row className="g-2 mb-2">
                <Col><Form.Label>{t("common.min")}</Form.Label><Form.Control type="number" value={editing.minValue ?? ""} onChange={(e) => setEditing({ ...editing, minValue: e.target.value === "" ? null : Number(e.target.value) })} /></Col>
                <Col><Form.Label>{t("common.max")}</Form.Label><Form.Control type="number" value={editing.maxValue ?? ""} onChange={(e) => setEditing({ ...editing, maxValue: e.target.value === "" ? null : Number(e.target.value) })} /></Col>
              </Row>
            )}
            {(editing.type === "STRING" || editing.type === "TEXT") && (
              <Row className="g-2 mb-2">
                <Col>
                  <Form.Label>{t("attributeLibrary.maxLength")}</Form.Label>
                  <Form.Control type="number" min={1} value={editing.maxLength ?? ""}
                    onChange={(e) => setEditing({ ...editing, maxLength: e.target.value === "" ? null : Number(e.target.value) })} />
                </Col>
                <Col>
                  <Form.Label>{t("attributeLibrary.regexValidator")}</Form.Label>
                  <Form.Control placeholder="^[A-Za-z ]+$" value={editing.regex ?? ""}
                    onChange={(e) => setEditing({ ...editing, regex: e.target.value || null })} />
                </Col>
              </Row>
            )}
          </Modal.Body>
        )}
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setEditing(null)}>{t("common.cancel")}</Button>
          <Button onClick={save}>{t("common.save")}</Button>
        </Modal.Footer>
      </Modal>

      <CategoryManager show={showCats} onHide={() => setShowCats(false)} categories={categories} reload={loadCategories} t={t} />
    </>
  );
}

// Create / rename / delete categories (both languages). Used from the attribute library header.
function CategoryManager({ show, onHide, categories, reload, t }) {
  const [name, setName] = useState("");
  const [nameRu, setNameRu] = useState("");
  const [error, setError] = useState("");

  const add = async () => {
    setError("");
    if (!name.trim()) return;
    try {
      await api.post("/attributes/categories", { name: name.trim(), nameRu: nameRu.trim() });
      setName(""); setNameRu("");
      reload();
    } catch (e) { setError(e.payload?.error || e.message); }
  };

  const rename = async (c, patch) => {
    setError("");
    try { await api.put(`/attributes/categories/${c.id}`, patch); reload(); }
    catch (e) { setError(e.payload?.error || e.message); }
  };

  const remove = async (c) => {
    setError("");
    if (!confirm(t("attributeLibrary.confirmDeleteCategory", { name: c.name }))) return;
    try { await api.del(`/attributes/categories/${c.id}`); reload(); }
    catch (e) { setError(e.payload?.error || e.message); }
  };

  return (
    <Modal show={show} onHide={onHide}>
      <Modal.Header closeButton><Modal.Title>{t("attributeLibrary.manageCategories")}</Modal.Title></Modal.Header>
      <Modal.Body>
        {error && <Alert variant="danger">{error}</Alert>}
        <Row className="g-2 mb-2 align-items-end">
          <Col><Form.Label>{t("attributeLibrary.categoryNameEn")}</Form.Label><Form.Control size="sm" value={name} onChange={(e) => setName(e.target.value)} /></Col>
          <Col><Form.Label>{t("attributeLibrary.categoryNameRu")}</Form.Label><Form.Control size="sm" value={nameRu} onChange={(e) => setNameRu(e.target.value)} /></Col>
          <Col xs="auto"><Button size="sm" onClick={add}>{t("common.add")}</Button></Col>
        </Row>
        <ListGroup style={{ maxHeight: 320, overflowY: "auto" }}>
          {categories.map((c) => (
            <ListGroup.Item key={c.id}>
              <Row className="g-2 align-items-center">
                <Col><Form.Control size="sm" defaultValue={c.name} onBlur={(e) => e.target.value.trim() && e.target.value !== c.name && rename(c, { name: e.target.value.trim() })} /></Col>
                <Col><Form.Control size="sm" placeholder="RU" defaultValue={c.nameRu || ""} onBlur={(e) => e.target.value !== (c.nameRu || "") && rename(c, { nameRu: e.target.value })} /></Col>
                <Col xs="auto"><Button variant="link" size="sm" className="text-danger p-0" onClick={() => remove(c)}>×</Button></Col>
              </Row>
            </ListGroup.Item>
          ))}
        </ListGroup>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onHide}>{t("common.cancel")}</Button>
      </Modal.Footer>
    </Modal>
  );
}
