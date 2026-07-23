// Maps AttributeType <-> typed columns on AttributeValue. Keeps all value (de)serialization
// in one place so routes never touch raw columns. NO JSON blob storage — typed columns only.

const VALUE_COLUMNS = [
  "valueString",
  "valueText",
  "valueNumber",
  "valueDate",
  "valuePeriodStart",
  "valuePeriodEnd",
  "valueBool",
  "valueImageUrl",
  "valueOption",
];

// Build the Prisma data object that writes `value` into the correct column(s) for `type`.
// All other value columns are set to null so switching/clearing works predictably.
export function toValueData(type, value) {
  const data = Object.fromEntries(VALUE_COLUMNS.map((c) => [c, null]));
  if (value === undefined || value === null || value === "") return data;
  switch (type) {
    case "STRING":
      data.valueString = String(value);
      break;
    case "TEXT":
      data.valueText = String(value);
      break;
    case "IMAGE":
      data.valueImageUrl = String(value);
      break;
    case "NUMERIC":
      data.valueNumber = value === "" ? null : Number(value);
      break;
    case "DATE":
      data.valueDate = value ? new Date(value) : null;
      break;
    case "PERIOD":
      data.valuePeriodStart = value?.start ? new Date(value.start) : null;
      data.valuePeriodEnd = value?.end ? new Date(value.end) : null;
      break;
    case "BOOLEAN":
      data.valueBool = value === true || value === "true";
      break;
    case "SELECT":
      data.valueOption = String(value);
      break;
    default:
      break;
  }
  return data;
}

// Read a normalized JS value out of an AttributeValue row for a given type (for API responses).
export function fromValue(type, av) {
  if (!av) return null;
  switch (type) {
    case "STRING":
      return av.valueString ?? null;
    case "TEXT":
      return av.valueText ?? null;
    case "IMAGE":
      return av.valueImageUrl ?? null;
    case "NUMERIC":
      return av.valueNumber != null ? Number(av.valueNumber) : null;
    case "DATE":
      return av.valueDate ?? null;
    case "PERIOD":
      return av.valuePeriodStart || av.valuePeriodEnd
        ? { start: av.valuePeriodStart ?? null, end: av.valuePeriodEnd ?? null }
        : null;
    case "BOOLEAN":
      return av.valueBool ?? null;
    case "SELECT":
      return av.valueOption ?? null;
    default:
      return null;
  }
}

export function isEmpty(type, value) {
  if (value === null || value === undefined || value === "") return true;
  if (type === "PERIOD") return !value.start && !value.end;
  if (type === "BOOLEAN") return value === null; // false is a real value
  return false;
}

// Field-tuning validation (bonus): length limit, regex, numeric range. Returns error string or null.
export function validateValue(attr, value) {
  if (isEmpty(attr.type, value)) return null; // empty is allowed (highlighted red elsewhere)
  if ((attr.type === "STRING" || attr.type === "TEXT")) {
    const s = String(value);
    if (attr.maxLength && s.length > attr.maxLength) return `Max length is ${attr.maxLength}`;
    if (attr.regex) {
      try {
        if (!new RegExp(attr.regex).test(s)) return `Value does not match required format`;
      } catch {
        /* ignore invalid stored regex */
      }
    }
  }
  if (attr.type === "NUMERIC") {
    const n = Number(value);
    if (Number.isNaN(n)) return "Must be a number";
    if (attr.minValue != null && n < attr.minValue) return `Min is ${attr.minValue}`;
    if (attr.maxValue != null && n > attr.maxValue) return `Max is ${attr.maxValue}`;
  }
  return null;
}

// Human-readable string for a value (used in PDF export and CSV/Excel aggregation).
export function valueToString(type, value) {
  if (isEmpty(type, value)) return "";
  switch (type) {
    case "BOOLEAN":
      return value ? "Yes" : "No";
    case "DATE":
      return String(value).slice(0, 10);
    case "PERIOD":
      return `${value.start ? String(value.start).slice(0, 10) : "?"} - ${value.end ? String(value.end).slice(0, 10) : "?"}`;
    default:
      return String(value);
  }
}
