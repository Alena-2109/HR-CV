import { useEffect, useState } from "react";
import { Form, Button, Card, Row, Col, Badge, Stack, Table, Alert } from "react-bootstrap";
import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api } from "../api.js";
import { loc, locOption } from "../loc.js";
import AttributePicker from "../components/AttributePicker.jsx";
import TagInput from "../components/TagInput.jsx";

const OPS_BY_TYPE = {
  NUMERIC: ["EQ", "NEQ", "GT", "GTE", "LT", "LTE"],
  DATE: ["EQ", "NEQ", "GT", "GTE", "LT", "LTE"],
  BOOLEAN: ["IS_TRUE", "IS_FALSE"],
  SELECT: ["EQ", "NEQ"],
  STRING: ["EQ", "NEQ", "CONTAINS"],
  TEXT: ["EQ", "NEQ", "CONTAINS"],
};

export default function PositionEdit() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = !id;

  const [form, setForm] = useState({
    title: "", titleRu: "", shortDescription: "", shortDescriptionRu: "", isPublic: true, maxProjects: 3,
    attributes: [], accessRules: [], projectTags: [], version: 0,
  });
  const [showPicker, setShowPicker] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isNew) return;
    api.get(`/positions/${id}`).then((p) =>
      setForm({
        title: p.title, titleRu: p.titleRu || "", shortDescription: p.shortDescription, shortDescriptionRu: p.shortDescriptionRu || "",
        isPublic: p.isPublic, maxProjects: p.maxProjects,
        attributes: p.attributes, version: p.version, projectTags: p.projectTags,
        accessRules: p.accessRules.map((r) => ({
          attributeId: r.attributeId, attribute: r.attribute, operator: r.operator,
          value: r.valueString ?? r.valueNumber ?? r.valueBool ?? "",
        })),
      })
    );
  }, [id, isNew]);

  const addAttribute = (a) => {
    if (form.attributes.some((x) => x.id === a.id)) return;
    setForm({ ...form, attributes: [...form.attributes, a] });
  };
  const removeAttribute = (aid) =>
    setForm({ ...form, attributes: form.attributes.filter((a) => a.id !== aid),
      accessRules: form.accessRules.filter((r) => r.attributeId !== aid) });

  const addRule = () => {
    const a = form.attributes[0];
    if (!a) return alert(t("positionEdit.addAttributesFirst"));
    setForm({ ...form, accessRules: [...form.accessRules, { attributeId: a.id, attribute: a, operator: OPS_BY_TYPE[a.type][0], value: "" }] });
  };
  const updateRule = (i, patch) => {
    const rules = [...form.accessRules];
    rules[i] = { ...rules[i], ...patch };
    if (patch.attributeId) {
      const a = form.attributes.find((x) => x.id === Number(patch.attributeId));
      rules[i].attribute = a; rules[i].operator = OPS_BY_TYPE[a.type][0];
    }
    setForm({ ...form, accessRules: rules });
  };
  const removeRule = (i) => setForm({ ...form, accessRules: form.accessRules.filter((_, x) => x !== i) });

  const save = async () => {
    setError("");
    const body = {
      title: form.title,
      titleRu: form.titleRu,
      shortDescription: form.shortDescription,
      shortDescriptionRu: form.shortDescriptionRu,
      isPublic: form.isPublic,
      maxProjects: Number(form.maxProjects),
      attributeIds: form.attributes.map((a) => a.id),
      projectTags: form.projectTags,
      accessRules: form.accessRules.map((r) => {
        const ty = r.attribute.type;
        const out = { attributeId: r.attributeId, operator: r.operator };
        if (ty === "NUMERIC") out.valueNumber = Number(r.value);
        else if (ty === "BOOLEAN") out.valueBool = r.operator === "IS_TRUE";
        else if (ty === "DATE") out.valueDate = r.value;
        else out.valueString = String(r.value);
        return out;
      }),
    };
    try {
      let saved;
      if (isNew) saved = await api.post("/positions", body);
      else saved = await api.put(`/positions/${id}`, { ...body, version: form.version });
      navigate(`/positions/${saved.id}`);
    } catch (e) {
      if (e.status === 409) setError(t("positionEdit.versionConflict"));
      else setError(e.payload?.error || e.message);
    }
  };

  return (
    <>
      <h4>{isNew ? t("positionEdit.newTitle") : t("positionEdit.editTitle")}</h4>
      {error && <Alert variant="danger">{error}</Alert>}
      <Card body className="mb-3">
        <Row className="g-3">
          <Col md={4}>
            <Form.Label>{t("positionEdit.maxProjectsLabel")}</Form.Label>
            <Form.Control type="number" min={0} value={form.maxProjects} onChange={(e) => setForm({ ...form, maxProjects: e.target.value })} />
          </Col>
          <Col md={6}>
            <Form.Label>{t("common.title")} (EN)</Form.Label>
            <Form.Control value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Col>
          <Col md={6}>
            <Form.Label>{t("common.title")} (RU)</Form.Label>
            <Form.Control value={form.titleRu} onChange={(e) => setForm({ ...form, titleRu: e.target.value })} />
          </Col>
          <Col md={6}>
            <Form.Label>{t("positionEdit.shortDesc")} (EN)</Form.Label>
            <Form.Control as="textarea" rows={2} value={form.shortDescription} onChange={(e) => setForm({ ...form, shortDescription: e.target.value })} />
          </Col>
          <Col md={6}>
            <Form.Label>{t("positionEdit.shortDesc")} (RU)</Form.Label>
            <Form.Control as="textarea" rows={2} value={form.shortDescriptionRu} onChange={(e) => setForm({ ...form, shortDescriptionRu: e.target.value })} />
          </Col>
          <Col md={12}>
            <Form.Check type="switch" label={t("positionEdit.publicLabel")} checked={form.isPublic} onChange={(e) => setForm({ ...form, isPublic: e.target.checked })} />
          </Col>
        </Row>
      </Card>

      <Card body className="mb-3">
        <Stack direction="horizontal" className="mb-2">
          <h6 className="me-auto mb-0">{t("positionEdit.attributesCvTemplate")}</h6>
          <Button size="sm" onClick={() => setShowPicker(true)}>{t("positionEdit.addAttribute")}</Button>
        </Stack>
        <div>
          {form.attributes.map((a) => (
            <Badge bg="secondary" className="me-1 mb-1" key={a.id} style={{ cursor: "pointer" }} onClick={() => removeAttribute(a.id)}>
              {loc(a)} ({a.type}) ×
            </Badge>
          ))}
          {form.attributes.length === 0 && <span className="text-muted">{t("common.none")}</span>}
        </div>
      </Card>

      {!form.isPublic && (
        <Card body className="mb-3">
          <Stack direction="horizontal" className="mb-2">
            <h6 className="me-auto mb-0">{t("positionEdit.accessRulesAllPass")}</h6>
            <Button size="sm" variant="outline-secondary" onClick={addRule}>{t("positionEdit.addRule")}</Button>
          </Stack>
          <Table size="sm">
            <tbody>
              {form.accessRules.map((r, i) => (
                <tr key={i}>
                  <td>
                    <Form.Select size="sm" value={r.attributeId} onChange={(e) => updateRule(i, { attributeId: Number(e.target.value) })}>
                      {form.attributes.map((a) => <option key={a.id} value={a.id}>{loc(a)}</option>)}
                    </Form.Select>
                  </td>
                  <td>
                    <Form.Select size="sm" value={r.operator} onChange={(e) => updateRule(i, { operator: e.target.value })}>
                      {(OPS_BY_TYPE[r.attribute.type] || ["EQ"]).map((op) => <option key={op}>{op}</option>)}
                    </Form.Select>
                  </td>
                  <td>
                    {r.attribute.type !== "BOOLEAN" && (
                      r.attribute.type === "SELECT" ? (
                        <Form.Select size="sm" value={r.value} onChange={(e) => updateRule(i, { value: e.target.value })}>
                          <option value="">—</option>
                          {(r.attribute.options || []).map((o) => <option key={o} value={o}>{locOption(r.attribute, o)}</option>)}
                        </Form.Select>
                      ) : (
                        <Form.Control size="sm" type={r.attribute.type === "NUMERIC" ? "number" : r.attribute.type === "DATE" ? "date" : "text"}
                          value={r.value} onChange={(e) => updateRule(i, { value: e.target.value })} />
                      )
                    )}
                  </td>
                  <td><Button variant="link" size="sm" className="text-danger" onClick={() => removeRule(i)}>×</Button></td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      <Card body className="mb-3">
        <h6>{t("positionEdit.projectTagsLabel")}</h6>
        <TagInput value={form.projectTags} onChange={(projectTags) => setForm({ ...form, projectTags })} />
      </Card>

      <Stack direction="horizontal" className="gap-2">
        <Button onClick={save}>{t("common.save")}</Button>
        <Button variant="secondary" onClick={() => navigate(-1)}>{t("common.cancel")}</Button>
      </Stack>

      <AttributePicker show={showPicker} onHide={() => setShowPicker(false)} onPick={addAttribute} excludeIds={form.attributes.map((a) => a.id)} />
    </>
  );
}
