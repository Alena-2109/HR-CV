// Hand-written OpenAPI 3 spec for the CV Management API. Served (Basic-Auth protected) at /api/docs.
const json = (props) => ({ type: "object", properties: props });
const ok = { description: "Success" };
const idParam = { name: "id", in: "path", required: true, schema: { type: "integer" } };

export const openapiSpec = {
  openapi: "3.0.3",
  info: {
    title: "CV Management System API",
    version: "1.0.0",
    description:
      "Recruitment platform: reusable Attribute Library, customizable Position templates, auto-generated CVs. " +
      "Auth is cookie-session based (log in via /api/auth). These docs are Basic-Auth protected.",
  },
  servers: [{ url: "/" }],
  tags: [
    { name: "Auth" }, { name: "Settings" }, { name: "Attributes" }, { name: "Positions" },
    { name: "Profile" }, { name: "Projects" }, { name: "CVs" }, { name: "Likes" },
    { name: "Discussions" }, { name: "Main" }, { name: "Search" }, { name: "Users" },
    { name: "Uploads" },
  ],
  paths: {
    "/api/auth/providers": { get: { tags: ["Auth"], summary: "Enabled login providers + email policy", responses: { 200: ok } } },
    "/api/auth/login": {
      post: {
        tags: ["Auth"], summary: "Email/password login",
        requestBody: { required: true, content: { "application/json": { schema: json({ email: { type: "string" }, password: { type: "string" } }) } } },
        responses: { 200: ok, 401: { description: "Invalid credentials / email not confirmed" } },
      },
    },
    "/api/auth/register": {
      post: {
        tags: ["Auth"], summary: "Register (email confirmation depends on REQUIRE_EMAIL_CONFIRMATION)",
        requestBody: { required: true, content: { "application/json": { schema: json({ email: { type: "string" }, password: { type: "string" }, name: { type: "string" } }) } } },
        responses: { 201: ok, 409: { description: "Email already registered" } },
      },
    },
    "/api/auth/confirm": { get: { tags: ["Auth"], summary: "Confirm email via token", parameters: [{ name: "token", in: "query", schema: { type: "string" } }], responses: { 302: { description: "Redirect to client" } } } },
    "/api/auth/logout": { post: { tags: ["Auth"], summary: "Log out", responses: { 200: ok } } },

    "/api/settings": {
      get: { tags: ["Settings"], summary: "Public branding (app name, header title, logo, favicon)", responses: { 200: ok } },
      put: {
        tags: ["Settings"], summary: "Update branding (ADMIN). null logo/favicon deletes; '__reset__' resets text",
        requestBody: { content: { "application/json": { schema: json({ appName: { type: "string" }, headerTitle: { type: "string" }, logoUrl: { type: "string", nullable: true }, faviconUrl: { type: "string", nullable: true } }) } } },
        responses: { 200: ok, 403: { description: "Admin only" } },
      },
    },

    "/api/attributes": {
      get: { tags: ["Attributes"], summary: "List/search attributes", parameters: [
        { name: "q", in: "query", schema: { type: "string" }, description: "prefix lookup" },
        { name: "categoryId", in: "query", schema: { type: "integer" } },
        { name: "recent", in: "query", schema: { type: "boolean" } }], responses: { 200: ok } },
      post: { tags: ["Attributes"], summary: "Create attribute (RECRUITER)", responses: { 201: ok, 409: { description: "Name not unique" } } },
    },
    "/api/attributes/categories": {
      get: { tags: ["Attributes"], summary: "Categories (bilingual: name + nameRu)", responses: { 200: ok } },
      post: {
        tags: ["Attributes"], summary: "Create category (RECRUITER)",
        requestBody: { required: true, content: { "application/json": { schema: json({ name: { type: "string" }, nameRu: { type: "string", nullable: true } }) } } },
        responses: { 201: ok, 409: { description: "Name not unique" } },
      },
    },
    "/api/attributes/categories/{id}": {
      put: {
        tags: ["Attributes"], summary: "Rename category / set RU name (RECRUITER)", parameters: [idParam],
        requestBody: { content: { "application/json": { schema: json({ name: { type: "string" }, nameRu: { type: "string", nullable: true } }) } } },
        responses: { 200: ok, 409: { description: "Name not unique" } },
      },
      delete: { tags: ["Attributes"], summary: "Delete category (RECRUITER)", parameters: [idParam], responses: { 200: ok, 409: { description: "Category still has attributes" } } },
    },
    "/api/attributes/{id}": {
      put: { tags: ["Attributes"], summary: "Update (optimistic lock via version)", parameters: [idParam], responses: { 200: ok, 409: { description: "Version conflict" } } },
      delete: { tags: ["Attributes"], summary: "Delete (not built-in)", parameters: [idParam], responses: { 200: ok } },
    },

    "/api/positions": {
      get: { tags: ["Positions"], summary: "List positions (table); adds accessible flag for candidates", responses: { 200: ok } },
      post: { tags: ["Positions"], summary: "Create position (RECRUITER)", responses: { 201: ok } },
    },
    "/api/positions/{id}": {
      get: { tags: ["Positions"], summary: "Position detail", parameters: [idParam], responses: { 200: ok } },
      put: { tags: ["Positions"], summary: "Update (optimistic lock)", parameters: [idParam], responses: { 200: ok, 409: { description: "Version conflict" } } },
      delete: { tags: ["Positions"], summary: "Delete", parameters: [idParam], responses: { 200: ok } },
    },
    "/api/positions/{id}/duplicate": { post: { tags: ["Positions"], summary: "Duplicate template", parameters: [idParam], responses: { 201: ok } } },
    "/api/positions/{id}/cvs": { get: { tags: ["Positions"], summary: "CVs for a position (RECRUITER)", parameters: [idParam], responses: { 200: ok } } },
    "/api/positions/{id}/export.csv": { get: { tags: ["Positions"], summary: "Aggregate CSV export (RECRUITER)", parameters: [idParam], responses: { 200: { description: "text/csv" } } } },

    "/api/profile": { get: { tags: ["Profile"], summary: "Own profile (Me/Info/Projects)", responses: { 200: ok } } },
    "/api/profile/user": {
      put: {
        tags: ["Profile"], summary: "Update user name / photo (optimistic lock). Backs the profile Save button",
        requestBody: { required: true, content: { "application/json": { schema: json({ name: { type: "string" }, photoUrl: { type: "string", nullable: true }, version: { type: "integer" } }) } } },
        responses: { 200: ok, 409: { description: "Version conflict" } },
      },
    },
    "/api/profile/value": { put: { tags: ["Profile"], summary: "Save one attribute value — autosave every 6s AND the explicit Save buttons (optimistic lock)", responses: { 200: ok, 400: { description: "Validation failed" }, 409: { description: "Version conflict" } } } },
    "/api/profile/attributes": { post: { tags: ["Profile"], summary: "Add library attribute to Info", responses: { 201: ok } } },
    "/api/profile/attributes/{attributeId}": {
      delete: {
        tags: ["Profile"], summary: "Remove an Info attribute (built-in Me fields cannot be removed)",
        parameters: [{ name: "attributeId", in: "path", required: true, schema: { type: "integer" } }],
        responses: { 200: ok, 400: { description: "Built-in field" } },
      },
    },

    "/api/cvs": { post: { tags: ["CVs"], summary: "Create/generate a CV for a position", responses: { 201: ok, 403: { description: "No access" }, 409: { description: "Already exists" } } } },
    "/api/cvs/mine": { get: { tags: ["CVs"], summary: "Own CVs", responses: { 200: ok } } },
    "/api/cvs/{id}": {
      get: { tags: ["CVs"], summary: "Render CV (owner/admin edit; recruiter read-only). Returns canEdit + canDelete", parameters: [idParam], responses: { 200: ok } },
      delete: {
        tags: ["CVs"], summary: "Delete a CV — the candidate who owns it, or any admin", parameters: [idParam],
        responses: { 200: ok, 403: { description: "Not the owner and not an admin (recruiters cannot delete)" }, 404: { description: "Not found" } },
      },
    },
    "/api/cvs/{id}/pdf": { get: { tags: ["CVs"], summary: "PDF export with QR code", parameters: [idParam], responses: { 200: { description: "application/pdf" } } } },

    "/api/likes/{cvId}": {
      get: { tags: ["Likes"], summary: "Like state for current recruiter", parameters: [{ name: "cvId", in: "path", required: true, schema: { type: "integer" } }], responses: { 200: ok } },
      post: { tags: ["Likes"], summary: "Like a CV (RECRUITER)", parameters: [{ name: "cvId", in: "path", required: true, schema: { type: "integer" } }], responses: { 200: ok } },
      delete: { tags: ["Likes"], summary: "Remove like (RECRUITER)", parameters: [{ name: "cvId", in: "path", required: true, schema: { type: "integer" } }], responses: { 200: ok } },
    },

    "/api/discussions/{positionId}": {
      get: { tags: ["Discussions"], summary: "Chronological posts", parameters: [{ name: "positionId", in: "path", required: true, schema: { type: "integer" } }], responses: { 200: ok } },
      post: { tags: ["Discussions"], summary: "Append a post (realtime broadcast)", parameters: [{ name: "positionId", in: "path", required: true, schema: { type: "integer" } }], responses: { 201: ok } },
    },

    "/api/main/stats": { get: { tags: ["Main"], summary: "Public statistics", responses: { 200: ok } } },
    "/api/main/latest-positions": { get: { tags: ["Main"], summary: "Latest positions", responses: { 200: ok } } },
    "/api/main/popular-positions": { get: { tags: ["Main"], summary: "Top 5 by CV count", responses: { 200: ok } } },
    "/api/main/tag-cloud": { get: { tags: ["Main"], summary: "Technology tag cloud", responses: { 200: ok } } },

    "/api/search": { get: { tags: ["Search"], summary: "Full-text search (positions + CVs)", parameters: [{ name: "q", in: "query", schema: { type: "string" } }], responses: { 200: ok } } },

    "/api/users/me": { get: { tags: ["Users"], summary: "Current session user", responses: { 200: ok } } },
    "/api/users/me/settings": { put: { tags: ["Users"], summary: "Persist locale/theme", responses: { 200: ok } } },
    "/api/users": { get: { tags: ["Users"], summary: "List users (ADMIN)", responses: { 200: ok } } },
    "/api/users/{id}/roles": { put: { tags: ["Users"], summary: "Set roles (ADMIN)", parameters: [idParam], responses: { 200: ok } } },
    "/api/users/{id}/block": { put: { tags: ["Users"], summary: "Block/unblock (ADMIN)", parameters: [idParam], responses: { 200: ok } } },
    "/api/users/{id}/badges.svg": { get: { tags: ["Users"], summary: "Achievement SVG panel", parameters: [idParam], responses: { 200: { description: "image/svg+xml" } } } },

    "/api/uploads": {
      post: {
        tags: ["Uploads"],
        summary: "Upload an image (profile photo, logo, favicon)",
        description:
          "Multipart upload, field name `file`. Max 5 MB; only png/jpeg/gif/webp. Stored under server/uploads " +
          "with a random filename and served from `/uploads/<file>`. Used when ENABLE_CLOUDINARY_UPLOAD is " +
          '"false" (the default); with "true" the client drag-n-drops straight to Cloudinary and this endpoint ' +
          "is not involved. The active mode is published by GET /api/main/config.",
        requestBody: {
          required: true,
          content: { "multipart/form-data": { schema: json({ file: { type: "string", format: "binary" } }) } },
        },
        responses: {
          201: { description: "Uploaded", content: { "application/json": { schema: json({ url: { type: "string", example: "/uploads/9f2c….png" } }) } } },
          400: { description: "No file, unsupported type, or larger than 5 MB" },
          401: { description: "Authentication required" },
        },
      },
    },
  },
};
