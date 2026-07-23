import i18n from "./i18n.js";

// Helpers for displaying bilingual *dynamic* content (attribute/category/position names
// created by users). English is the canonical/primary value; `${field}Ru` holds the Russian
// variant. We fall back to the primary value whenever the RU variant is empty.
//
// Components that render these must also call useTranslation() so they re-render on language
// change (react-i18next triggers a re-render, which re-runs loc() with the new i18n.language).

export function loc(obj, field = "name") {
  if (!obj) return "";
  const ru = obj[`${field}Ru`];
  if (i18n.language === "ru" && ru) return ru;
  return obj[field] ?? "";
}

// Localized label for a SELECT option value. The stored value stays canonical (English);
// optionsRu is aligned by index with options, so we map value -> RU label positionally.
export function locOption(attribute, value) {
  if (value == null || value === "") return value;
  if (i18n.language !== "ru") return value;
  const idx = (attribute?.options || []).indexOf(value);
  const ru = idx >= 0 ? (attribute?.optionsRu || [])[idx] : null;
  return ru || value;
}
