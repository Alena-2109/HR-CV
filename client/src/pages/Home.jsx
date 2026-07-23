import { useEffect, useState } from "react";
import { Row, Col, Card, Table, Spinner } from "react-bootstrap";
import { TagCloud } from "react-tagcloud";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api } from "../api.js";
import { loc } from "../loc.js";
import { useAuth } from "../auth/AuthContext.jsx";

export default function Home() {
  const { t } = useTranslation();
  const { hasRole } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [latest, setLatest] = useState([]);
  const [popular, setPopular] = useState([]);
  const [tags, setTags] = useState([]);

  useEffect(() => {
    api.get("/main/stats").then(setStats).catch(() => {});
    api.get("/main/latest-positions").then(setLatest).catch(() => {});
    api.get("/main/popular-positions").then(setPopular).catch(() => {});
    api.get("/main/tag-cloud").then(setTags).catch(() => {});
  }, []);

  if (!stats) return <Spinner animation="border" />;

  const statCards = [
    { label: t("home.cvsLast24h"), value: stats.cvsLast24h },
    { label: t("home.totalPositions"), value: stats.totalPositions },
    { label: t("home.totalCandidates"), value: stats.totalCandidates },
    { label: t("home.totalRecruiters"), value: stats.totalRecruiters },
    { label: t("home.totalCvs"), value: stats.totalCvs },
  ];

  return (
    <>
      <Row className="g-3 mb-4 stagger">
        {statCards.map((s) => (
          <Col key={s.label} xs={6} md>
            <div className="stat-card h-100 p-3 text-center">
              <div className="stat-value">{s.value}</div>
              <div className="stat-label mt-1">{s.label}</div>
            </div>
          </Col>
        ))}
      </Row>

      <Row className="g-4">
        <Col lg={7}>
          <h5 className="section-title mb-3">{t("home.latestPositions")}</h5>
          <Table hover responsive size="sm">
            <thead>
              <tr><th>{t("common.title")}</th><th>{t("common.cvCount")}</th><th>{t("common.updated")}</th></tr>
            </thead>
            <tbody>
              {latest.map((p) => (
                <tr key={p.id} className="clickable-row" onClick={() => navigate(`/positions/${p.id}`)}>
                  <td>{loc(p, "title")}</td>
                  <td>{p.cvCount}</td>
                  <td className="text-muted small">{new Date(p.updatedAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </Table>

          <h5 className="section-title mt-4 mb-3">{t("home.popularPositions")}</h5>
          <Table hover responsive size="sm">
            <thead><tr><th>{t("common.title")}</th><th>{t("common.cvCount")}</th></tr></thead>
            <tbody>
              {popular.map((p) => (
                <tr key={p.id} className="clickable-row" onClick={() => navigate(`/positions/${p.id}`)}>
                  <td>{loc(p, "title")}</td><td>{p.cvCount}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Col>

        <Col lg={5}>
          <h5 className="section-title mb-3">{t("home.tagCloud")}</h5>
          <Card body className="tag-cloud">
            {tags.length === 0 && <span className="text-muted">—</span>}
            <TagCloud
              minSize={14}
              maxSize={40}
              tags={tags.map((t) => ({ value: t.name, count: t.count }))}
              onClick={(tag) =>
                navigate(hasRole("RECRUITER") ? `/search?q=${encodeURIComponent(tag.value)}` : `/positions`)
              }
            />
          </Card>
        </Col>
      </Row>
    </>
  );
}
