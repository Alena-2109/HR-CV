import { useEffect, useRef, useState, useCallback } from "react";
import { Tab, Tabs, Form, Row, Col, Button, Card, Badge, Alert, Stack } from "react-bootstrap";
import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api } from "../api.js";
import { loc } from "../loc.js";
import AttributeValueInput from "../components/AttributeValueInput.jsx";
import AttributePicker from "../components/AttributePicker.jsx";
import ProjectsTab from "../components/ProjectsTab.jsx";
import CvsTab from "../components/CvsTab.jsx";
import BadgesPanel from "../components/BadgesPanel.jsx";

const AUTOSAVE_MS = 6000;

export default function Profile() {
  const { t } = useTranslation();
  const { userId } = useParams();
  const navigate = useNavigate();
  const base = userId ? `/profile/${userId}` : "/profile";

  const [data, setData] = useState(null);
  const [status, setStatus] = useState("idle"); // idle | dirty | saving | saved
  const [conflict, setConflict] = useState(false);
  const [validationError, setValidationError] = useState("");
  const [showPicker, setShowPicker] = useState(false);

  // Refs so the autosave interval always sees the latest versions/pending edits.
  const valuesRef = useRef({}); // attributeId -> { value, version }
  const pendingRef = useRef(new Set()); // attributeIds with unsaved edits
  const userRef = useRef({ name: "", version: 0, dirty: false });

  const load = useCallback(async () => {
    const d = await api.get(base);
    const map = {};
    for (const v of d.values) map[v.attributeId] = { value: v.value, version: v.version, attribute: v.attribute };
    // Ensure built-ins have a slot (version 0 => will be created on first save).
    for (const b of d.builtins) if (!map[b.id]) map[b.id] = { value: null, version: 0, attribute: b };
    valuesRef.current = map;
    userRef.current = { name: d.user.name, version: d.user.version, dirty: false };
    setData(d);
  }, [base]);

  useEffect(() => { load(); }, [load]);

  const flush = useCallback(async () => {
    // Save user (Me name) if dirty.
    if (userRef.current.dirty) {
      try {
        const r = await api.put(`${base}/user`, { name: userRef.current.name, version: userRef.current.version });
        userRef.current = { ...userRef.current, version: r.version, dirty: false };
      } catch (e) {
        if (e.status === 409) { setConflict(true); await load(); return; }
      }
    }
    const ids = [...pendingRef.current];
    if (!ids.length) { if (status === "saving") setStatus("saved"); return; }
    setStatus("saving");
    for (const id of ids) {
      const slot = valuesRef.current[id];
      try {
        const r = await api.put(`${base}/value`, { attributeId: Number(id), value: slot.value, version: slot.version });
        valuesRef.current[id] = { ...slot, version: r.version };
        pendingRef.current.delete(id);
      } catch (e) {
        if (e.status === 409) {
          valuesRef.current[id] = { ...slot, value: e.payload.current.value, version: e.payload.current.version };
          pendingRef.current.delete(id);
          setConflict(true);
          setData((d) => ({ ...d })); // force re-render with reloaded value
        } else if (e.status === 400) {
          // Validation error (length/regex/range) — stop retrying and surface it.
          pendingRef.current.delete(id);
          setValidationError(e.payload?.error || "Invalid value");
        }
        // Other/transient errors: keep the id pending to retry on the next tick.
      }
    }
    setStatus("saved");
  }, [base, load, status]);

  // Autosave loop (every 5-10s, never per keystroke).
  useEffect(() => {
    const id = setInterval(flush, AUTOSAVE_MS);
    return () => clearInterval(id);
  }, [flush]);

  // Explicit "Save" — same write path as the autosave, just without waiting for the next tick.
  const saveNow = useCallback(async () => {
    setStatus("saving");
    await flush();
    setStatus("saved");
  }, [flush]);

  const changeValue = (attributeId, value) => {
    valuesRef.current[attributeId] = { ...valuesRef.current[attributeId], value };
    pendingRef.current.add(String(attributeId));
    setStatus("dirty");
    setData((d) => ({ ...d })); // reflect input immediately
  };

  const changeUserName = (name) => {
    userRef.current = { ...userRef.current, name, dirty: true };
    setStatus("dirty");
    setData((d) => ({ ...d, user: { ...d.user, name } }));
  };

  const addAttribute = async (attr) => {
    await api.post(`${base}/attributes`, { attributeId: attr.id });
    await load();
  };
  const removeAttribute = async (attributeId) => {
    await api.del(`${base}/attributes/${attributeId}`);
    await load();
  };

  if (!data) return null;

  const infoValues = data.values.filter((v) => !v.attribute.builtin);
  const builtins = data.builtins;
  const usedIds = data.values.map((v) => v.attributeId);
  // Avatar preview — read from the live edit buffer so it updates right after an upload.
  const photoAttr = builtins.find((b) => b.type === "IMAGE");
  const photoUrl = photoAttr ? valuesRef.current[photoAttr.id]?.value : null;

  const renderField = (attribute) => {
    const slot = valuesRef.current[attribute.id] || { value: null };
    return (
      <AttributeValueInput attribute={attribute} value={slot.value} onChange={(v) => changeValue(attribute.id, v)} />
    );
  };

  return (
    <>
      <Stack direction="horizontal" className="mb-2 gap-2">
        <h4 className="me-auto mb-0">{t("nav.profile")}</h4>
        <StatusBadge status={status} t={t} />
        <Button size="sm" onClick={saveNow} disabled={status === "saving"}>{t("common.save")}</Button>
      </Stack>
      {conflict && (
        <Alert variant="warning" dismissible onClose={() => setConflict(false)}>{t("profile.conflict")}</Alert>
      )}
      {validationError && (
        <Alert variant="danger" dismissible onClose={() => setValidationError("")}>{validationError}</Alert>
      )}

      <Tabs defaultActiveKey="me" className="mb-3">
        <Tab eventKey="me" title={t("profile.me")}>
          <Card body>
            <Stack direction="horizontal" className="mb-3 gap-3 align-items-start">
              {photoUrl && (
                <img src={photoUrl} alt="" style={{ width: 72, height: 72, objectFit: "cover", borderRadius: 8 }} />
              )}
              <Form.Group className="flex-grow-1">
                <Form.Label>{t("common.name")}</Form.Label>
                <Form.Control value={data.user.name} onChange={(e) => changeUserName(e.target.value)} />
              </Form.Group>
            </Stack>
            <Row className="g-3">
              {builtins.map((b) => (
                <Col md={6} key={b.id}>
                  <Form.Label>{loc(b)} <Badge bg="secondary">{t("common.builtIn")}</Badge></Form.Label>
                  {renderField(b)}
                </Col>
              ))}
            </Row>
          </Card>
          <BadgesPanel userId={data.user.id} />
        </Tab>

        <Tab eventKey="info" title={t("profile.info")}>
          <Stack direction="horizontal" className="mb-2">
            <div className="text-muted small me-auto">{t("profile.infoHint")}</div>
            <Button size="sm" onClick={() => setShowPicker(true)}>{t("profile.addAttribute")}</Button>
          </Stack>
          <Row className="g-3">
            {infoValues.map((v) => (
              <Col md={6} key={v.attributeId}>
                <Card body>
                  <Stack direction="horizontal" className="mb-1">
                    <strong className="me-auto">{loc(v.attribute)}</strong>
                    <Button variant="link" size="sm" className="text-danger p-0" onClick={() => removeAttribute(v.attributeId)}>×</Button>
                  </Stack>
                  <div className="text-muted small mb-2">{loc(v.attribute.category)} · {v.attribute.type}</div>
                  {renderField(v.attribute)}
                </Card>
              </Col>
            ))}
            {infoValues.length === 0 && <div className="text-muted">{t("profile.noAttributes")}</div>}
          </Row>
          <AttributePicker show={showPicker} onHide={() => setShowPicker(false)} onPick={addAttribute} excludeIds={usedIds} />
        </Tab>

        <Tab eventKey="projects" title={t("profile.projects")}>
          <ProjectsTab projects={data.projects} ownerId={userId} onChange={load} />
        </Tab>

        <Tab eventKey="cvs" title={t("profile.myCvs")}>
          <CvsTab onOpen={(id) => navigate(`/cv/${id}`)} />
        </Tab>
      </Tabs>
    </>
  );
}

function StatusBadge({ status, t }) {
  if (status === "saving") return <Badge bg="info">{t("common.saving")}</Badge>;
  if (status === "saved") return <Badge bg="success">{t("common.saved")}</Badge>;
  if (status === "dirty") return <Badge bg="secondary">…</Badge>;
  return null;
}
