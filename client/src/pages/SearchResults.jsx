import { useEffect, useState } from "react";
import { Table, Card } from "react-bootstrap";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api } from "../api.js";
import { loc } from "../loc.js";

export default function SearchResults() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const q = params.get("q") || "";
  const [results, setResults] = useState({ positions: [], cvs: [] });

  useEffect(() => {
    if (q) api.get(`/search?q=${encodeURIComponent(q)}`).then(setResults).catch(() => {});
  }, [q]);

  return (
    <>
      <h4>{t("search.results")}: "{q}"</h4>

      <Card body className="mb-3">
        <h6>{t("nav.positions")}</h6>
        <Table hover responsive size="sm">
          <thead><tr><th>{t("common.title")}</th><th>{t("common.description")}</th></tr></thead>
          <tbody>
            {results.positions.map((p) => (
              <tr key={p.id} className="clickable-row" onClick={() => navigate(`/positions/${p.id}`)}>
                <td>{loc(p, "title")}</td><td className="text-muted">{loc(p, "shortDescription")}</td>
              </tr>
            ))}
            {results.positions.length === 0 && <tr><td colSpan={2} className="text-muted">—</td></tr>}
          </tbody>
        </Table>
      </Card>

      {results.cvs.length > 0 && (
        <Card body>
          <h6>{t("search.cvs")}</h6>
          <Table hover responsive size="sm">
            <thead><tr><th>{t("search.candidate")}</th><th>{t("search.position")}</th><th>{t("common.likes")}</th></tr></thead>
            <tbody>
              {results.cvs.map((c) => (
                <tr key={c.cvId} className="clickable-row" onClick={() => navigate(`/cv/${c.cvId}`)}>
                  <td>{c.userName}</td><td>{c.positionTitle}</td><td>{c.likes ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </>
  );
}
