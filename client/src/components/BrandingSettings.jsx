import { useEffect, useState } from "react";
import { Card, Form, Button, Row, Col, Stack } from "react-bootstrap";
import { useTranslation } from "react-i18next";
import { api } from "../api.js";
import { useBranding } from "../branding/BrandingContext.jsx";
import ImageUpload from "./ImageUpload.jsx";

// Admin editor for site branding: app name, header title, logo, favicon.
// Logo/favicon can be replaced (upload/URL) or removed. Text fields can be reset to defaults.
export default function BrandingSettings() {
  const { t } = useTranslation();
  const { branding, refreshBranding } = useBranding();
  const [form, setForm] = useState(branding);
  const [saved, setSaved] = useState(false);

  useEffect(() => { setForm(branding); }, [branding]);

  const save = async (patch) => {
    const body = patch || form;
    await api.put("/settings", body);
    await refreshBranding();
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  return (
    <Card body className="mb-4">
      <Stack direction="horizontal" className="mb-2">
        <h6 className="mb-0 me-auto">{t("branding.siteBranding")}</h6>
        {saved && <span className="text-success small">{t("common.saved")}</span>}
      </Stack>
      <Row className="g-3">
        <Col md={6}>
          <Form.Label>{t("branding.appNameLabel")}</Form.Label>
          <Stack direction="horizontal" className="gap-2">
            <Form.Control value={form.appName || ""} onChange={(e) => setForm({ ...form, appName: e.target.value })} />
            <Button variant="outline-secondary" size="sm" onClick={() => save({ ...form, appName: "__reset__" })}>{t("common.reset")}</Button>
          </Stack>
        </Col>
        <Col md={6}>
          <Form.Label>{t("branding.headerTitleLabel")}</Form.Label>
          <Stack direction="horizontal" className="gap-2">
            <Form.Control value={form.headerTitle || ""} onChange={(e) => setForm({ ...form, headerTitle: e.target.value })} />
            <Button variant="outline-secondary" size="sm" onClick={() => save({ ...form, headerTitle: "__reset__" })}>{t("common.reset")}</Button>
          </Stack>
        </Col>
        <Col md={6}>
          <Form.Label>{t("branding.logo")}</Form.Label>
          <ImageUpload value={form.logoUrl} onChange={(v) => setForm({ ...form, logoUrl: v })} />
          {form.logoUrl && <Button variant="link" size="sm" className="text-danger p-0 mt-1" onClick={() => save({ ...form, logoUrl: null })}>{t("branding.removeLogo")}</Button>}
        </Col>
        <Col md={6}>
          <Form.Label>{t("branding.favicon")}</Form.Label>
          <ImageUpload value={form.faviconUrl} onChange={(v) => setForm({ ...form, faviconUrl: v })} />
          {form.faviconUrl && <Button variant="link" size="sm" className="text-danger p-0 mt-1" onClick={() => save({ ...form, faviconUrl: null })}>{t("branding.removeFavicon")}</Button>}
        </Col>
      </Row>
      <div className="mt-3">
        <Button onClick={() => save()}>{t("branding.saveBranding")}</Button>
      </div>
    </Card>
  );
}
