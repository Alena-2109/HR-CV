import { useCallback, useEffect, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import { Button, Form, Spinner, Stack } from "react-bootstrap";
import { useTranslation } from "react-i18next";
import { api } from "../api.js";

// Two modes, chosen by ENABLE_CLOUDINARY_UPLOAD on the server (exposed via /api/main/config):
//   true  -> drag-n-drop straight to Cloudinary; no image ever reaches our server
//            (falls back to a plain URL field if the Cloudinary keys are missing)
//   false -> "Upload" button posting the file to /api/uploads (stored in server/uploads)
export default function ImageUpload({ value, onChange, disabled }) {
  const { t } = useTranslation();
  const [config, setConfig] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    api.get("/main/config").then(setConfig).catch(() => setConfig({}));
  }, []);

  const cloudinaryMode = !!config?.cloudinaryEnabled;
  const cloudinaryReady = cloudinaryMode && !!config?.cloudinaryCloudName;

  const uploadToCloudinary = async (file) => {
    const form = new FormData();
    form.append("file", file);
    form.append("upload_preset", config.cloudinaryUploadPreset);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${config.cloudinaryCloudName}/image/upload`, {
      method: "POST",
      body: form,
    });
    const data = await res.json();
    if (!data.secure_url) throw new Error(data.error?.message || "Upload failed");
    return data.secure_url;
  };

  const uploadToServer = async (file) => {
    const form = new FormData();
    form.append("file", file);
    // FormData must not go through api.js (it forces a JSON content-type).
    const res = await fetch("/api/uploads", { method: "POST", credentials: "include", body: form });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error || res.statusText);
    return data.url;
  };

  const upload = useCallback(
    async (file) => {
      if (!file) return;
      setUploading(true);
      setError("");
      try {
        onChange(cloudinaryReady ? await uploadToCloudinary(file) : await uploadToServer(file));
      } catch (err) {
        setError(err.message);
      } finally {
        setUploading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cloudinaryReady, config, onChange]
  );

  const onDrop = useCallback((files) => upload(files?.[0]), [upload]);
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "image/*": [] },
    disabled: disabled || !cloudinaryReady,
  });

  const pick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-picking the same file
    upload(file);
  };

  const preview = value && (
    <img src={value} alt="" style={{ maxHeight: 120, maxWidth: "100%", display: "block", marginBottom: 8 }} />
  );
  const removeButton = value && (
    <Button variant="outline-secondary" size="sm" disabled={disabled || uploading} onClick={() => onChange(null)}>
      {t("common.remove")}
    </Button>
  );

  if (config === null) return <Spinner size="sm" animation="border" />;

  // Cloudinary mode, but the keys are not filled in — keep the old URL-field fallback.
  if (cloudinaryMode && !cloudinaryReady) {
    return (
      <div>
        {preview}
        <Form.Control
          placeholder={t("imageUpload.url")}
          disabled={disabled}
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    );
  }

  if (cloudinaryMode) {
    return (
      <div>
        {preview}
        <div
          {...getRootProps()}
          className="border rounded p-3 text-center text-muted"
          style={{ cursor: disabled ? "default" : "pointer", borderStyle: "dashed" }}
        >
          <input {...getInputProps()} />
          {uploading ? <Spinner size="sm" animation="border" /> : isDragActive ? t("imageUpload.drop") : t("imageUpload.dragDrop")}
        </div>
        {value && <div className="mt-2">{removeButton}</div>}
        {error && <div className="text-danger small mt-1">{error}</div>}
      </div>
    );
  }

  return (
    <div>
      {preview}
      <input ref={inputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={pick} />
      <Stack direction="horizontal" gap={2}>
        <Button variant="outline-primary" size="sm" disabled={disabled || uploading} onClick={() => inputRef.current?.click()}>
          {uploading ? <><Spinner size="sm" animation="border" className="me-2" />{t("imageUpload.uploading")}</> : t("imageUpload.upload")}
        </Button>
        {removeButton}
      </Stack>
      {error && <div className="text-danger small mt-1">{error}</div>}
    </div>
  );
}
