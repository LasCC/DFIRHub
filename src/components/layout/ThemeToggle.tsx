import { Monitor, Moon, Sun } from "lucide-react";
import { useId } from "react";

import { useTheme } from "@/hooks/useTheme";
import type { ThemePreference } from "@/hooks/useTheme";

interface ThemeOption {
  value: ThemePreference;
  label: string;
  name: string;
  Icon: typeof Sun;
}

const THEME_OPTIONS: ThemeOption[] = [
  { value: "light", label: "Light theme", name: "Light", Icon: Sun },
  {
    value: "auto",
    label: "Auto (match browser preference)",
    name: "Auto",
    Icon: Monitor,
  },
  { value: "dark", label: "Dark theme", name: "Dark", Icon: Moon },
];

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const group = useId();

  return (
    <div
      aria-label="Color theme"
      className="flex items-center gap-0.5 rounded-lg border border-overlay/[0.08] bg-overlay/[0.02] p-0.5"
      role="radiogroup"
    >
      {THEME_OPTIONS.map(({ value, label, name, Icon }) => {
        const isActive = theme === value;
        return (
          <label
            className={`theme-option relative flex h-7 w-7 cursor-pointer items-center justify-center rounded-md transition-colors duration-200 ${
              isActive
                ? "bg-overlay/[0.1] text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
            key={value}
            title={label}
          >
            <input
              aria-label={label}
              checked={isActive}
              className="absolute inset-0 cursor-pointer opacity-0"
              name={group}
              onChange={() => setTheme(value)}
              type="radio"
              value={value}
            />
            <Icon aria-hidden="true" className="h-4 w-4" />
            <span aria-hidden="true" className="theme-name hidden">
              {name}
            </span>
          </label>
        );
      })}
    </div>
  );
}
