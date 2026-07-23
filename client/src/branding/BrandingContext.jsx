import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api } from "../api.js";

const BrandingContext = createContext(null);
export const useBranding = () => useContext(BrandingContext);

const DEFAULTS = { appName: "CV Management", headerTitle: "CV Management System", logoUrl: null, faviconUrl: null };

export function BrandingProvider({ children }) {
  const [branding, setBranding] = useState(DEFAULTS);

  const apply = useCallback((b) => {
    setBranding(b);
    document.title = b.headerTitle || b.appName || "CV Management";
    // Swap the favicon (create the <link> if it does not exist).
    let link = document.querySelector("link[rel~='icon']");
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    if (b.faviconUrl) link.href = b.faviconUrl;
    else link.href = "data:,"; // cleared
  }, []);

  const refreshBranding = useCallback(async () => {
    try {
      const b = await api.get("/settings");
      apply({ ...DEFAULTS, ...b });
    } catch {
      apply(DEFAULTS);
    }
  }, [apply]);

  useEffect(() => { refreshBranding(); }, [refreshBranding]);

  return (
    <BrandingContext.Provider value={{ branding, refreshBranding }}>{children}</BrandingContext.Provider>
  );
}
