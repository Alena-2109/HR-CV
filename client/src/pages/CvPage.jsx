import { useEffect, useRef, useState, useCallback } from "react";
import { Card, Row, Col, Badge, Button, Alert, Stack, Spinner } from "react-bootstrap";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { FaHeart, FaRegHeart } from "react-icons/fa";
import { api } from "../api.js";
import { loc } from "../loc.js";
import { useAuth } from "../auth/AuthContext.jsx";
import AttributeValueInput, { AttributeValueDisplay } from "../components/AttributeValueInput.jsx";
import Markdown from "../components/Markdown.jsx";

// Auto-generated CV. Attributes pre-filled from the profile master value.
// Owner/admin edit in place (writes back to the profile). Recruiter view is read-only.
export default function CvPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, hasRole } = useAuth();
  const [cv, setCv] = useState(null);
  const [conflict, setConflict] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [like, setLike] = useState(null);
  const [saved, setSaved] = useState(false);
  const versions = useRef({}); // attributeId -> version
  const timers = useRef({});
  const pending = useRef({}); // attributeId -> value edited but not yet written

  const load = useCallback(async () => {
    const d = await api.get(`/cvs/${id}`);
    for (const a of d.attributes) versions.current[a.attributeId] = a.version;
    setCv(d);
    if (hasRole("RECRUITER")) api.get(`/likes/${id}`).then(setLike).catch(() => {});
  }, [id, hasRole]);

  useEffect(() => { load(); }, [load]);

  const saveField = async (attributeId, value) => {
    setSavingId(attributeId);
    try {
      const r = await api.put(`/profile/${cv.user.id}/value`, {
        attributeId,
        value,
        version: versions.current[attributeId] ?? 0,
      });
      versions.current[attributeId] = r.version;
      delete pending.current[attributeId];
      setFieldErrors((fe) => ({ ...fe, [attributeId]: null }));
      setCv((c) => ({
        ...c,
        attributes: c.attributes.map((a) =>
          a.attributeId === attributeId ? { ...a, value, empty: isEmpty(a.attribute.type, value), version: r.version } : a
        ),
      }));
    } catch (e) {
      if (e.status === 409) { setConflict(true); await load(); }
      else if (e.status === 400) setFieldErrors((fe) => ({ ...fe, [attributeId]: e.payload?.error || t("cvPage.invalidValue") }));
    } finally {
      setSavingId(null);
    }
  };

  // Debounced write on change (in-place, not per keystroke burst).
  const onChange = (attributeId, value) => {
    setCv((c) => ({
      ...c,
      attributes: c.attributes.map((a) => (a.attributeId === attributeId ? { ...a, value } : a)),
    }));
    pending.current[attributeId] = value;
    setSaved(false);
    clearTimeout(timers.current[attributeId]);
    timers.current[attributeId] = setTimeout(() => saveField(attributeId, value), 800);
  };

  // Explicit save — flush every debounced edit at once instead of waiting for its timer.
  const saveAll = async () => {
    const entries = Object.entries(pending.current);
    for (const [attributeId] of entries) clearTimeout(timers.current[attributeId]);
    for (const [attributeId, value] of entries) await saveField(Number(attributeId), value);
    setSaved(true);
  };

  // Candidates delete their own CV, admins delete anyone's (server re-checks both).
  const remove = async () => {
    if (!confirm(t("cvPage.confirmDelete"))) return;
    await api.del(`/cvs/${id}`);
    navigate(cv.user.id === user?.id ? "/profile" : `/positions/${cv.position.id}`);
  };

  const toggleLike = async () => {
    const r = like?.liked ? await api.del(`/likes/${id}`) : await api.post(`/likes/${id}`);
    setLike(r);
  };

  if (!cv) return <Spinner animation="border" />;

  return (
    <>
      <Stack direction="horizontal" className="mb-2 gap-2">
        <h4 className="me-auto mb-0">{loc(cv.position, "title")}</h4>
        {!cv.canEdit && <Badge bg="secondary">{t("common.readOnly")}</Badge>}
        {cv.canEdit && (
          <>
            {saved && <Badge bg="success">{t("common.saved")}</Badge>}
            <Button size="sm" onClick={saveAll} disabled={savingId !== null}>{t("cvPage.saveCv")}</Button>
          </>
        )}
        {hasRole("RECRUITER") && (
          <Button variant="outline-danger" size="sm" onClick={toggleLike}>
            {like?.liked ? <FaHeart /> : <FaRegHeart />} {like?.likes ?? cv.likes}
          </Button>
        )}
        {cv.canDelete && (
          <Button variant="outline-danger" size="sm" onClick={remove}>{t("cvPage.deleteCv")}</Button>
        )}
      </Stack>
      {conflict && <Alert variant="warning" dismissible onClose={() => setConflict(false)}>
        {t("cvPage.conflict")}
      </Alert>}

      <Card body className="mb-3">
        <Row>
          <Col xs="auto">
            {cv.user.photoUrl && <img src={cv.user.photoUrl} alt="" style={{ width: 80, height: 80, objectFit: "cover", borderRadius: 8 }} />}
          </Col>
          <Col>
            <h5 className="mb-0">{cv.user.name}</h5>
            <div className="text-muted">{loc(cv.position, "shortDescription")}</div>
          </Col>
        </Row>
      </Card>

      <h5>{t("cvPage.details")}</h5>
      <Row className="g-3 mb-4">
        {cv.attributes.map((a) => (
          <Col md={6} key={a.attributeId}>
            <div className="cv-section">
              <div className="d-flex">
                <strong className="me-auto">{loc(a.attribute)}</strong>
                {savingId === a.attributeId && <Spinner size="sm" />}
              </div>
              <div className="text-muted small mb-1">{loc(a.attribute.category)} · {a.attribute.type}</div>
              {cv.canEdit ? (
                <>
                  <AttributeValueInput attribute={a.attribute} value={a.value} onChange={(v) => onChange(a.attributeId, v)} />
                  {fieldErrors[a.attributeId] && <div className="text-danger small mt-1">{fieldErrors[a.attributeId]}</div>}
                  {a.empty && <div className="empty-value small mt-1">{t("common.empty")}</div>}
                </>
              ) : (
                <AttributeValueDisplay attribute={a.attribute} value={a.value} />
              )}
            </div>
          </Col>
        ))}
        {cv.attributes.length === 0 && <div className="text-muted">{t("cvPage.noAttributes")}</div>}
      </Row>

      <h5>{t("cvPage.projects")}</h5>
      {cv.projects.length === 0 && <div className="text-muted">{t("cvPage.noMatchingProjects")}</div>}
      <Row className="g-3">
        {cv.projects.map((p) => (
          <Col md={6} key={p.id}>
            <Card body>
              <strong>{p.name}</strong>
              <div className="text-muted small mb-2">
                {p.periodStart ? p.periodStart.slice(0, 10) : "?"} — {p.periodEnd ? p.periodEnd.slice(0, 10) : t("common.present")}
              </div>
              <Markdown>{p.description}</Markdown>
              <div className="mt-2">{p.tags.map((tg) => <Badge bg="secondary" className="me-1" key={tg}>{tg}</Badge>)}</div>
            </Card>
          </Col>
        ))}
      </Row>
    </>
  );
}

function isEmpty(type, value) {
  if (value === null || value === undefined || value === "") return true;
  if (type === "PERIOD") return !value?.start && !value?.end;
  return false;
}
