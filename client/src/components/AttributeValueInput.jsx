import { Form, Row, Col } from "react-bootstrap";
import { useTranslation } from "react-i18next";
import MDEditor from "@uiw/react-md-editor";
import ImageUpload from "./ImageUpload.jsx";
import { locOption } from "../loc.js";

// Renders the correct editor for an attribute type. Controlled: value + onChange.
// Used identically in the profile Info section and in CV in-place editing.
export default function AttributeValueInput({ attribute, value, onChange, disabled }) {
  const type = attribute.type;

  if (type === "STRING")
    return <Form.Control disabled={disabled} maxLength={attribute.maxLength || undefined}
      value={value || ""} onChange={(e) => onChange(e.target.value)} />;

  if (type === "TEXT")
    return (
      <div data-color-mode="inherit">
        <MDEditor value={value || ""} onChange={(v) => onChange(v || "")} height={160} preview="edit" />
      </div>
    );

  if (type === "IMAGE")
    return <ImageUpload value={value} onChange={onChange} disabled={disabled} />;

  if (type === "NUMERIC")
    return <Form.Control type="number" disabled={disabled}
      min={attribute.minValue ?? undefined} max={attribute.maxValue ?? undefined}
      value={value ?? ""} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} />;

  if (type === "DATE")
    return <Form.Control type="date" disabled={disabled}
      value={value ? String(value).slice(0, 10) : ""} onChange={(e) => onChange(e.target.value || null)} />;

  if (type === "PERIOD") {
    const v = value || {};
    return (
      <Row className="g-2">
        <Col><Form.Control type="date" disabled={disabled} value={v.start ? String(v.start).slice(0, 10) : ""}
          onChange={(e) => onChange({ ...v, start: e.target.value || null })} /></Col>
        <Col><Form.Control type="date" disabled={disabled} value={v.end ? String(v.end).slice(0, 10) : ""}
          onChange={(e) => onChange({ ...v, end: e.target.value || null })} /></Col>
      </Row>
    );
  }

  if (type === "BOOLEAN")
    return <Form.Check type="switch" disabled={disabled} checked={!!value}
      onChange={(e) => onChange(e.target.checked)} />;

  if (type === "SELECT")
    return (
      <Form.Select disabled={disabled} value={value || ""} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">—</option>
        {(attribute.options || []).map((o) => <option key={o} value={o}>{locOption(attribute, o)}</option>)}
      </Form.Select>
    );

  return null;
}

// Read-only rendering of a value (for CV recruiter view). Empty => red highlight.
export function AttributeValueDisplay({ attribute, value }) {
  const { t } = useTranslation();
  const empty = value === null || value === undefined || value === "" ||
    (attribute.type === "PERIOD" && !value?.start && !value?.end);
  if (empty) return <span className="empty-value">{t("common.empty")}</span>;
  if (attribute.type === "BOOLEAN") return <span>{value ? t("common.yes") : t("common.no")}</span>;
  if (attribute.type === "IMAGE") return <img src={value} alt="" style={{ maxHeight: 120, maxWidth: "100%" }} />;
  if (attribute.type === "PERIOD")
    return <span>{value.start ? String(value.start).slice(0, 10) : "?"} — {value.end ? String(value.end).slice(0, 10) : "?"}</span>;
  if (attribute.type === "DATE") return <span>{String(value).slice(0, 10)}</span>;
  if (attribute.type === "SELECT") return <span>{locOption(attribute, value)}</span>;
  return <span>{String(value)}</span>;
}
