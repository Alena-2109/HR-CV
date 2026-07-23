import { useEffect, useState } from "react";
import { Table, Button, Badge, Stack } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api } from "../api.js";
import { loc } from "../loc.js";
import { useAuth } from "../auth/AuthContext.jsx";

export default function Positions() {
  const { t } = useTranslation();
  const { hasRole } = useAuth();
  const navigate = useNavigate();
  const [positions, setPositions] = useState([]);

  useEffect(() => {
    api.get("/positions").then(setPositions).catch(() => {});
  }, []);

  return (
    <>
      <Stack direction="horizontal" className="mb-3">
        <h4 className="me-auto mb-0">{t("nav.positions")}</h4>
        {hasRole("RECRUITER") && (
          <Button size="sm" onClick={() => navigate("/positions/new")}>{t("positions.newPosition")}</Button>
        )}
      </Stack>

      {/* Table view (required — no tiles, no buttons inside rows: whole row is a link). */}
      <Table hover responsive>
        <thead>
          <tr>
            <th>{t("common.title")}</th>
            <th>{t("common.description")}</th>
            <th>{t("common.access")}</th>
            <th>{t("common.cvCount")}</th>
            <th>{t("common.accessible")}</th>
          </tr>
        </thead>
        <tbody>
          {positions.map((p) => (
            <tr key={p.id} className="clickable-row" onClick={() => navigate(`/positions/${p.id}`)}>
              <td className="fw-semibold">{loc(p, "title")}</td>
              <td className="text-muted">{loc(p, "shortDescription")}</td>
              <td>{p.isPublic ? <Badge bg="success">{t("common.public")}</Badge> : <Badge bg="warning" text="dark">{t("common.restricted")}</Badge>}</td>
              <td>{p.cvCount}</td>
              <td>{p.accessible ? "✓" : "—"}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </>
  );
}
