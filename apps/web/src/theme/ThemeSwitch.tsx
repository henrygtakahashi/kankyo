import { useEffect, useId, useState } from "react";
import { copy } from "../copy";
import { applyTheme, parseTheme, readTheme, storeTheme, THEME_KEY, type ThemeChoice } from "./theme";

const CHOICES: ThemeChoice[] = ["system", "light", "dark"];

/**
 * System, Light or Dark for this device. Native radios, so Tab reaches the current choice and
 * the arrow keys change it; screen readers announce "Theme" and the checked option.
 */
export function ThemeSwitch() {
  const [choice, setChoice] = useState<ThemeChoice>(readTheme);
  const labelId = useId();
  const name = useId();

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
    <div className="theme-switch">
      <span id={labelId} className="theme-switch-label">
        {copy.theme.label}
      </span>
      <div role="radiogroup" aria-labelledby={labelId} className="segmented">
        {CHOICES.map((option) => (
          <label key={option} className="segment">
            <input
              type="radio"
              name={name}
              value={option}
              checked={choice === option}
              onChange={() => choose(option)}
            />
            <span>{copy.theme[option]}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
