"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun, Monitor } from "lucide-react";
import { cn } from "@/lib/utils";

interface ThemeToggleProps {
  variant?: "icon" | "segmented";
  className?: string;
}

export function ThemeToggle({ variant = "icon", className }: ThemeToggleProps) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (variant === "segmented") {
    const active = mounted ? (theme ?? "system") : "light";
    const options = [
      { value: "light", label: "Light", icon: Sun },
      { value: "dark", label: "Dark", icon: Moon },
      { value: "system", label: "Auto", icon: Monitor },
    ] as const;

    return (
      <div
        role="group"
        aria-label="Theme mode"
        className={cn(
          "inline-flex items-center rounded-xl bg-secondary/70 dark:bg-white/[0.06] p-1 border border-border/60 gap-0.5",
          className
        )}
      >
        {options.map(({ value, label, icon: Icon }) => {
          const isSelected = active === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setTheme(value)}
              aria-pressed={isSelected}
              className={cn(
                "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                isSelected
                  ? "bg-background text-primary shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const isDark = mounted && resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Light mode" : "Night mode"}
      className={cn(
        "h-9 w-9 rounded-full inline-flex items-center justify-center border border-primary/15 bg-background/80 text-foreground hover:bg-primary/10 hover:text-primary hover:border-primary/30 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer shrink-0",
        className
      )}
    >
      {mounted ? (
        isDark ? (
          <Sun className="w-4 h-4 text-amber-400" />
        ) : (
          <Moon className="w-4 h-4 text-slate-700" />
        )
      ) : (
        <Moon className="w-4 h-4 opacity-50" />
      )}
    </button>
  );
}
