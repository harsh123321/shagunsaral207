"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

type Theme = "light" | "dark";

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Always default to clean normal light theme as requested
  const [theme] = useState<Theme>("light");

  useEffect(() => {
    try {
      localStorage.removeItem("ss207-theme");
      const root = document.documentElement;
      root.classList.remove("dark");
      root.setAttribute("data-theme", "light");
    } catch {}
  }, []);

  const setTheme = () => {
    // No-op: standard default theme is locked
  };

  const toggleTheme = () => {
    // No-op: standard default theme is locked
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
