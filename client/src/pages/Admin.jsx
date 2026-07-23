import { useEffect, useState } from "react";
import { Table, Button, Form, Badge, Stack } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api } from "../api.js";
import BrandingSettings from "../components/BrandingSettings.jsx";

const ALL_ROLES = ["CANDIDATE", "RECRUITER", "ADMIN"];

export default function Admin() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);

  const load = () => api.get("/users").then(setUsers).catch(() => {});
  useEffect(() => { load(); }, []);

  const toggleRole = async (u, role) => {
    const roles = u.roles.includes(role) ? u.roles.filter((r) => r !== role) : [...u.roles, role];
    await api.put(`/users/${u.id}/roles`, { roles });
    load();
  };
  const toggleBlock = async (u) => { await api.put(`/users/${u.id}/block`, { blocked: !u.blocked }); load(); };
  const remove = async (u) => { if (confirm(t("admin.confirmDelete", { name: u.name }))) { await api.del(`/users/${u.id}`); load(); } };

  return (
    <>
      <h4>{t("admin.administration")}</h4>
      <BrandingSettings />
      <h5>{t("admin.users")}</h5>
      <Table hover responsive>
        <thead><tr><th>{t("common.name")}</th><th>{t("common.email")}</th><th>{t("common.roles")}</th><th>{t("common.cvCount")}</th><th>{t("common.blocked")}</th><th></th></tr></thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td><a href="#" onClick={(e) => { e.preventDefault(); navigate(`/profile/${u.id}`); }}>{u.name}</a></td>
              <td className="small text-muted">{u.email}</td>
              <td>
                <Stack direction="horizontal" className="gap-1 flex-wrap">
                  {ALL_ROLES.map((r) => (
                    <Badge key={r} bg={u.roles.includes(r) ? "primary" : "light"} text={u.roles.includes(r) ? "light" : "dark"}
                      style={{ cursor: "pointer" }} onClick={() => toggleRole(u, r)}>{t(`roles.${r}`)}</Badge>
                  ))}
                </Stack>
              </td>
              <td>{u._count?.cvs ?? 0}</td>
              <td>
                <Form.Check type="switch" checked={u.blocked} onChange={() => toggleBlock(u)} />
              </td>
              <td><Button variant="link" size="sm" className="text-danger" onClick={() => remove(u)}>{t("common.delete")}</Button></td>
            </tr>
          ))}
        </tbody>
      </Table>
      <p className="text-muted small">{t("admin.roleHint")}</p>
    </>
  );
}
