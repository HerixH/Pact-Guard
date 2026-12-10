"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Theme = "dark" | "light";

const ThemeContext = createContext<{ theme: Theme; setTheme: (theme: Theme) => void } | null>(null);

function chosenTheme(): Theme {
  try {
    const explicit = window.localStorage.getItem("pactguard-theme-chosen") === "1";
    return explicit && window.localStorage.getItem("pactguard-theme") === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle("light", theme === "light");
  window.localStorage.setItem("pactguard-theme", theme);
  window.localStorage.setItem("pactguard-theme-chosen", "1");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "light" ? "#f6f7f2" : "#0b0d0a");
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("light");

  useEffect(() => {
    const saved = chosenTheme();
    document.documentElement.classList.toggle("light", saved === "light");
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", saved === "light" ? "#f6f7f2" : "#0b0d0a");
    setThemeState(saved);
  }, []);

  function setTheme(next: Theme) {
    applyTheme(next);
    setThemeState(next);
  }

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("ThemeProvider is missing");
  return value;
}
