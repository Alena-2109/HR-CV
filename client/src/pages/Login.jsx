import { useEffect, useState } from "react";
import { Card, Button, Form, Row, Col, Alert, Tab, Tabs } from "react-bootstrap";
import { FaGoogle, FaGithub } from "react-icons/fa";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api } from "../api.js";
import { useAuth } from "../auth/AuthContext.jsx";

export default function Login() {
  const { t } = useTranslation();
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [providers, setProviders] = useState({ google: false, github: false, dev: false, local: true });
  // Credentials always start empty and are never pre-filled (also for the register form,
  // which keeps its own state so typing in one tab does not leak into the other).
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regName, setRegName] = useState("");
  // Separate state for the HR registration tab so typing does not leak between tabs.
  const [hrEmail, setHrEmail] = useState("");
  const [hrPassword, setHrPassword] = useState("");
  const [hrName, setHrName] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState(params.get("confirmed") === "1" ? t("login.emailConfirmed") : "");

  useEffect(() => { api.get("/auth/providers").then(setProviders).catch(() => {}); }, []);

  const localLogin = async (e) => {
    e.preventDefault(); setError("");
    try {
      await api.post("/auth/login", { email, password });
      await refresh();
      navigate("/");
    } catch (e) { setError(e.payload?.error || e.message); }
  };

  const doRegister = async (payload) => {
    setError(""); setInfo("");
    try {
      const r = await api.post("/auth/register", payload);
      if (r.confirmationRequired === false) setInfo(t("login.createdCanSignIn"));
      else if (r.confirmLink) setInfo(`${t("login.createdDevConfirm")} ${r.confirmLink}`);
      else setInfo(t("login.createdCheckEmail"));
    } catch (e) { setError(e.payload?.error || e.message); }
  };

  const register = (e) => {
    e.preventDefault();
    doRegister({ email: regEmail, password: regPassword, name: regName });
  };

  const registerHr = (e) => {
    e.preventDefault();
    doRegister({ email: hrEmail, password: hrPassword, name: hrName, role: "RECRUITER" });
  };

  return (
    <Row className="justify-content-center">
      <Col md={7} lg={5}>
        <Card body>
          <h4 className="mb-3">{t("login.signIn")}</h4>
          {error && <Alert variant="danger">{error}</Alert>}
          {info && <Alert variant="success" style={{ wordBreak: "break-all" }}>{info}</Alert>}

          <div className="d-grid gap-2 mb-3">
            {providers.google && <Button variant="outline-danger" href="/api/auth/google"><FaGoogle className="me-2" /> Google</Button>}
            {providers.github && <Button variant="outline-dark" href="/api/auth/github"><FaGithub className="me-2" /> GitHub</Button>}
          </div>

          <Tabs defaultActiveKey="login" className="mb-3">
            <Tab eventKey="login" title={t("login.tabLogin")}>
              <Form onSubmit={localLogin} autoComplete="off">
                <Form.Control className="mb-2" type="email" autoComplete="off" placeholder={t("common.email")} value={email} onChange={(e) => setEmail(e.target.value)} />
                <Form.Control className="mb-2" type="password" autoComplete="new-password" placeholder={t("common.password")} value={password} onChange={(e) => setPassword(e.target.value)} />
                <Button type="submit" className="w-100">{t("login.signIn")}</Button>
              </Form>
            </Tab>
            <Tab eventKey="register" title={t("login.tabRegister")}>
              <Form onSubmit={register} autoComplete="off">
                <Form.Control className="mb-2" autoComplete="off" placeholder={t("common.name")} value={regName} onChange={(e) => setRegName(e.target.value)} />
                <Form.Control className="mb-2" type="email" autoComplete="off" placeholder={t("common.email")} value={regEmail} onChange={(e) => setRegEmail(e.target.value)} />
                <Form.Control className="mb-2" type="password" autoComplete="new-password" placeholder={t("login.passwordMin")} value={regPassword} onChange={(e) => setRegPassword(e.target.value)} />
                <Button type="submit" variant="success" className="w-100">{t("login.createAccount")}</Button>
                <div className="text-muted small mt-2">{t("login.mustConfirm")}</div>
              </Form>
            </Tab>
            <Tab eventKey="registerHr" title={t("login.tabRegisterHr")}>
              <Form onSubmit={registerHr} autoComplete="off">
                <div className="text-muted small mb-2">{t("login.hrHint")}</div>
                <Form.Control className="mb-2" autoComplete="off" placeholder={t("common.name")} value={hrName} onChange={(e) => setHrName(e.target.value)} />
                <Form.Control className="mb-2" type="email" autoComplete="off" placeholder={t("common.email")} value={hrEmail} onChange={(e) => setHrEmail(e.target.value)} />
                <Form.Control className="mb-2" type="password" autoComplete="new-password" placeholder={t("login.passwordMin")} value={hrPassword} onChange={(e) => setHrPassword(e.target.value)} />
                <Button type="submit" variant="primary" className="w-100">{t("login.createHrAccount")}</Button>
                <div className="text-muted small mt-2">{t("login.mustConfirm")}</div>
              </Form>
            </Tab>
          </Tabs>
        </Card>
      </Col>
    </Row>
  );
}
