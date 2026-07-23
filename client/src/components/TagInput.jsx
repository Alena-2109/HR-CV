import { useState } from "react";
import CreatableSelect from "react-select/creatable";
import { useTranslation } from "react-i18next";
import { api } from "../api.js";

// Tag input with autocomplete of previously entered tags. value = array of strings.
export default function TagInput({ value = [], onChange }) {
  const { t } = useTranslation();
  const [options, setOptions] = useState([]);

  const loadSuggestions = async (input) => {
    const tags = await api.get(`/projects/tags?q=${encodeURIComponent(input || "")}`).catch(() => []);
    setOptions(tags.map((t) => ({ value: t, label: t })));
  };

  return (
    <CreatableSelect
      isMulti
      options={options}
      onInputChange={(input) => { loadSuggestions(input); return input; }}
      onFocus={() => loadSuggestions("")}
      value={value.map((v) => ({ value: v, label: v }))}
      onChange={(sel) => onChange((sel || []).map((s) => s.value))}
      placeholder={t("tagInput.placeholder")}
      classNamePrefix="rs"
      styles={{ menu: (b) => ({ ...b, zIndex: 5 }) }}
    />
  );
}
