import { useEffect, useId, useState } from "react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { copy } from "../lib/copy";
import { applyTheme, parseTheme, readTheme, storeTheme, THEME_KEY, type ThemeChoice } from "../lib/theme";

const CHOICES: ThemeChoice[] = ["system", "light", "dark"];

/**
 * System, Light or Dark for this device, as a radio group: Tab reaches the current choice and the
 * arrow keys change it; screen readers announce "Theme" and the checked option.
 */
export function ThemeSwitch() {
  const [choice, setChoice] = useState<ThemeChoice>(readTheme);
  const labelId = useId();

  // Another tab on this device changed it: follow.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== THEME_KEY && event.key !== null) return;
      const next = parseTheme(event.newValue);
      applyTheme(next);
      setChoice(next);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  function choose(next: ThemeChoice) {
    storeTheme(next);
    applyTheme(next);
    setChoice(next);
  }

  return (
    <div className="flex items-center gap-3 text-label">
      <span id={labelId}>{copy.theme.label}</span>
      <RadioGroup aria-labelledby={labelId} value={choice} onValueChange={(value) => choose(parseTheme(typeof value === "string" ? value : null))}>
        {CHOICES.map((option) => (
          <RadioGroupItem key={option} value={option}>
            {copy.theme[option]}
          </RadioGroupItem>
        ))}
      </RadioGroup>
    </div>
  );
}
