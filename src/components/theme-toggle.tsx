"use client";

import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  function toggleTheme() {
    const nextIsDark = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", nextIsDark);
    document.documentElement.classList.toggle("light", !nextIsDark);
    window.localStorage.setItem("gamac-theme", nextIsDark ? "dark" : "light");
  }

  return (
    <button
      aria-label="Cambiar tema de color"
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-foreground shadow-sm transition hover:-translate-y-0.5 hover:bg-mist focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
      onClick={toggleTheme}
      title="Cambiar entre modo claro y oscuro"
      type="button"
    >
      <Moon aria-hidden="true" className="dark:hidden" size={18} />
      <Sun aria-hidden="true" className="hidden dark:inline" size={18} />
    </button>
  );
}
