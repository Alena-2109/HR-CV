import { useEffect, useState, useCallback } from "react";
import { Tabs, Tab, Card, Badge, Button, Table, Stack, Row, Col, Spinner } from "react-bootstrap";
import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api } from "../api.js";
import { loc } from "../loc.js";
import { useAuth } from "../auth/AuthContext.jsx";
import Discussion from "../components/Discussion.jsx";

const OP_LABEL = { EQ: "=", NEQ: "≠", GT: ">", GTE: "≥", LT: "<", LTE: "≤", CONTAINS: "contains", IS_TRUE: "is checked", IS_FALSE: "is unchecked" };

export default function PositionView() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, hasRole, isAdmin } = useAuth();
  const [pos, setPos] = useState(null);
  const [cvs, setCvs] = useState([]);

  const load = useCallback(async () => {
    const p = await api.get(`/positions/${id}`);
    setPos(p);
    if (hasRole("RECRUITER") || isAdmin) api.get(`/positions/${id}/cvs`).then(setCvs).catch(() => {});
  }, [id, hasRole, isAdmin]);

  useEffect(() => { load(); }, [load]);

  const isRecruiter = hasRole("RECRUITER") || isAdmin;

  const createCv = async () => {
    try {
      const r = await api.post("/cvs", { positionId: Number(id) });
      navigate(`/cv/${r.id}`);
    } catch (e) {
      if (e.status === 409 && e.payload?.cvId) navigate(`/cv/${e.payload.cvId}`);
      else alert(e.payload?.error || e.message);
    }
  };

  if (!pos) return <Spinner animation="border" />;

  return (
    <>
      <Stack direction="horizontal" className="mb-3">
        <div className="me-auto">
          <h4 className="mb-0">{loc(pos, "title")} {pos.isPublic ? <Badge bg="success">{t("common.public")}</Badge> : <Badge bg="warning" text="dark">{t("common.restricted")}</Badge>}</h4>
          <div className="text-muted">{loc(pos, "shortDescription")}</div>
        </div>
        {isRecruiter && <Button variant="outline-secondary" size="sm" className="me-2" href={`/api/positions/${id}/export.csv`}>{t("positionView.exportCsv")}</Button>}
        {isRecruiter && <Button variant="outline-secondary" size="sm" className="me-2" onClick={() => navigate(`/positions/${id}/edit`)}>{t("common.edit")}</Button>}
        {user && !isRecruiter && pos.accessible && <Button size="sm" onClick={createCv}>{t("positionView.createCv")}</Button>}
      </Stack>

      <Tabs defaultActiveKey="overview" className="mb-3">
        <Tab eventKey="overview" title={t("positionView.overview")}>
          <Row className="g-3">
            <Col md={6}>
              <Card body>
                <h6>{t("positionView.attributesTemplate")}</h6>
                {pos.attributes.length === 0 && <div className="text-muted">{t("common.none")}</div>}
                <ul className="mb-0">
                  {pos.attributes.map((a) => <li key={a.id}>{loc(a)} <Badge bg="secondary">{a.type}</Badge></li>)}
                </ul>
              </Card>
            </Col>
            <Col md={6}>
              <Card body>
                <h6>{t("positionView.accessRules")}</h6>
                {pos.isPublic && <div className="text-muted">{t("positionView.publicAll")}</div>}
                {!pos.isPublic && pos.accessRules.length === 0 && <div className="text-muted">{t("positionView.restrictedNoRules")}</div>}
                <ul className="mb-0">
                  {pos.accessRules.map((r) => (
                    <li key={r.id}>{loc(r.attribute)} {OP_LABEL[r.operator]} {r.valueString ?? r.valueNumber ?? (r.valueBool != null ? String(r.valueBool) : "")}</li>
                  ))}
                </ul>
                <div className="mt-2 small text-muted">{t("positionView.maxProjects")}: {pos.maxProjects}</div>
                <div className="small text-muted">{t("positionView.projectTags")}: {pos.projectTags.join(", ") || "—"}</div>
              </Card>
            </Col>
          </Row>
        </Tab>

        {isRecruiter && (
          <Tab eventKey="cvs" title={`${t("common.cvCount")} (${cvs.length})`}>
            <Table hover responsive>
              <thead><tr><th>{t("common.candidate")}</th><th>{t("common.likes")}</th><th>{t("common.updated")}</th></tr></thead>
              <tbody>
                {cvs.map((c) => (
                  <tr key={c.id} className="clickable-row" onClick={() => navigate(`/cv/${c.id}`)}>
                    <td>{c.user.name}</td><td>{c.likes}</td>
                    <td className="text-muted small">{new Date(c.updatedAt).toLocaleDateString()}</td>
                  </tr>
                ))}
                {cvs.length === 0 && <tr><td colSpan={3} className="text-muted">{t("positionView.noCvs")}</td></tr>}
              </tbody>
            </Table>
          </Tab>
        )}

        {isRecruiter && (
          <Tab eventKey="discussion" title={t("positionView.discussion")}>
            <Discussion positionId={Number(id)} />
          </Tab>
        )}
      </Tabs>
    </>
  );
}
