"use client";

import type { MouseEvent } from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "./ThemeProvider";
import { turnTheme, type ThemeName } from "@/lib/theme-turn";
import { cn } from "@/lib/utils";

/**
 * Two states, both named. A single icon that "shows what you get" is read as
 * often backwards as forwards, so the control is a pair: the sun is the light
 * theme, the moon the dark one, and the one you are in is inked.
 */
export default function ThemeToggle({ className = "" }: { className?: string }) {
  const { theme, setTheme } = useTheme();

  const turn = (next: ThemeName) => (event: MouseEvent<HTMLButtonElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const origin = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    void turnTheme(next, origin, () => setTheme(next));
  };

  return (
    <div
      className={cn("studio-chrome__theme", className)}
      role="group"
      aria-label="Colour theme"
    >
      <button
        type="button"
        onClick={turn("light")}
        aria-pressed={theme === "light"}
        aria-label="Light theme"
        title="Light"
      >
        <Sun className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden />
      </button>
      <button
        type="button"
        onClick={turn("dark")}
        aria-pressed={theme === "dark"}
        aria-label="Dark theme"
        title="Dark"
      >
        <Moon className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden />
      </button>
    </div>
  );
}
