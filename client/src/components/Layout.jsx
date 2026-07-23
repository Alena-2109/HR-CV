import { Navbar, Nav, Container, Form, Button, NavDropdown } from "react-bootstrap";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../auth/AuthContext.jsx";
import { useBranding } from "../branding/BrandingContext.jsx";
import { FaMoon, FaSun, FaGlobe } from "react-icons/fa";

export default function Layout({ children }) {
  const { t, i18n } = useTranslation();
  const { user, logout, theme, toggleTheme, setLocale, hasRole, isAdmin } = useAuth();
  const { branding } = useBranding();
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const location = useLocation();

  const submitSearch = (e) => {
    e.preventDefault();
    if (q.trim()) navigate(`/search?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <>
      <Navbar bg={theme === "dark" ? "dark" : "light"} expand="lg" className="border-bottom mb-3" sticky="top">
        <Container fluid>
          <Navbar.Brand as={Link} to="/" className="d-flex align-items-center gap-2">
            {branding.logoUrl && <img src={branding.logoUrl} alt="" height={28} style={{ maxHeight: 28 }} />}
            {branding.appName || t("appName")}
          </Navbar.Brand>
          <Navbar.Toggle aria-controls="main-nav" />
          <Navbar.Collapse id="main-nav">
            <Nav className="me-auto">
              <Nav.Link as={Link} to="/">{t("nav.home")}</Nav.Link>
              <Nav.Link as={Link} to="/positions">{t("nav.positions")}</Nav.Link>
              {user && !hasRole("RECRUITER") && !isAdmin && (
                <Nav.Link as={Link} to="/profile">{t("nav.profile")}</Nav.Link>
              )}
              {hasRole("RECRUITER") && <Nav.Link as={Link} to="/library">{t("nav.library")}</Nav.Link>}
              {isAdmin && <Nav.Link as={Link} to="/admin">{t("nav.admin")}</Nav.Link>}
            </Nav>

            {/* Global full-text search — present on every page. */}
            {user && (
              <Form className="d-flex me-2" onSubmit={submitSearch}>
                <Form.Control
                  type="search"
                  size="sm"
                  placeholder={t("nav.search")}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  style={{ minWidth: 180 }}
                />
              </Form>
            )}

            <Button variant="outline-secondary" size="sm" className="me-2" onClick={toggleTheme} title={t("nav.theme")}>
              {theme === "dark" ? <FaSun /> : <FaMoon />}
            </Button>

            <NavDropdown
              title={<><FaGlobe className="me-1" />{(i18n.language || "en").slice(0, 2).toUpperCase()}</>}
              align="end"
              className="me-2"
              id="lang-switch"
            >
              <NavDropdown.Item active={i18n.language.startsWith("en")} onClick={() => setLocale("en")}>English</NavDropdown.Item>
              <NavDropdown.Item active={i18n.language.startsWith("ru")} onClick={() => setLocale("ru")}>Русский</NavDropdown.Item>
            </NavDropdown>

            {user ? (
              <NavDropdown title={user.name} align="end">
                {!hasRole("RECRUITER") && !isAdmin && (
                  <NavDropdown.Item as={Link} to="/profile">{t("nav.profile")}</NavDropdown.Item>
                )}
                <NavDropdown.Item onClick={logout}>{t("nav.logout")}</NavDropdown.Item>
              </NavDropdown>
            ) : (
              <Button as={Link} to="/login" size="sm">{t("nav.login")}</Button>
            )}
          </Navbar.Collapse>
        </Container>
      </Navbar>
      <Container fluid className="pb-5" style={{ maxWidth: 1200 }}>
        <div key={location.pathname} className="page-enter">
          {children}
        </div>
      </Container>
    </>
  );
}
