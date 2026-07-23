import { useEffect, useState } from "react";
import { Card, Badge } from "react-bootstrap";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api } from "../api.js";

// Read-only public view (recruiters reach this from discussion author links).
export default function PublicProfile() {
  const { t } = useTranslation();
  const { id } = useParams();
  const [user, setUser] = useState(null);

  useEffect(() => { api.get(`/users/${id}/public`).then(setUser).catch(() => {}); }, [id]);
  if (!user) return null;

  return (
    <Card body style={{ maxWidth: 480 }}>
      {user.photoUrl && <img src={user.photoUrl} alt="" style={{ width: 96, height: 96, objectFit: "cover", borderRadius: 8, marginBottom: 12 }} />}
      <h4 className="mb-1">{user.name}</h4>
      <div>{user.roles.map((r) => <Badge bg="secondary" className="me-1" key={r}>{t(`roles.${r}`)}</Badge>)}</div>
    </Card>
  );
}
