import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api } from "../api.js";
import i18n from "../i18n.js";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState(localStorage.getItem("theme") || "light");

  const refresh = useCallback(async () => {
    try {
      const me = await api.get("/users/me");
      setUser(me);
      if (me) {
        if (me.locale) i18n.changeLanguage(me.locale);
        if (me.theme) applyTheme(me.theme);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  function applyTheme(t) {
    setTheme(t);
    localStorage.setItem("theme", t);
    document.documentElement.setAttribute("data-bs-theme", t);
  }

  useEffect(() => {
    document.documentElement.setAttribute("data-bs-theme", theme);
  }, [theme]);

  const setLocale = async (locale) => {
    i18n.changeLanguage(locale);
    localStorage.setItem("locale", locale);
    if (user) await api.put("/users/me/settings", { locale }).catch(() => {});
  };

  const toggleTheme = async () => {
    const next = theme === "light" ? "dark" : "light";
    applyTheme(next);
    if (user) await api.put("/users/me/settings", { theme: next }).catch(() => {});
  };

  const logout = async () => {
    await api.post("/auth/logout");
    setUser(null);
  };

  const hasRole = (...roles) => {
    if (!user) return false;
    if (user.roles.includes("ADMIN")) return true;
    return roles.some((r) => user.roles.includes(r));
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, refresh, logout, theme, toggleTheme, setLocale, hasRole, isAdmin: !!user?.roles?.includes("ADMIN") }}
    >
      {children}
    </AuthContext.Provider>
  );
}
