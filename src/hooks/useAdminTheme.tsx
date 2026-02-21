import { useState, useEffect, createContext, useContext } from "react";

type AdminThemeMode = "dark" | "light";

interface AdminThemeContextType {
  mode: AdminThemeMode;
  toggle: () => void;
}

const AdminThemeContext = createContext<AdminThemeContextType>({
  mode: "dark",
  toggle: () => {},
});

export const useAdminTheme = () => useContext(AdminThemeContext);

export const AdminThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const [mode, setMode] = useState<AdminThemeMode>(() => {
    return (localStorage.getItem("admin_theme") as AdminThemeMode) || "dark";
  });

  useEffect(() => {
    localStorage.setItem("admin_theme", mode);
  }, [mode]);

  const toggle = () => setMode((m) => (m === "dark" ? "light" : "dark"));

  return (
    <AdminThemeContext.Provider value={{ mode, toggle }}>
      {children}
    </AdminThemeContext.Provider>
  );
};
