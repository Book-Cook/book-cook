import * as React from "react";
import { PaintBrushIcon } from "@phosphor-icons/react";

import { Section, SettingItem } from "./Settings.helpers";
import styles from "./Settings.module.css";
import { useTheme } from "../Theme/ThemeProvider";

import { useHydrated } from "../../hooks/useHydrated";

export function AppearanceSection(): React.ReactElement {
  const { theme, setTheme } = useTheme();
  // The choice is stored on the device, so the static page cannot know it.
  const chosen = useHydrated() ? theme : null;

  return (
    <Section title="Appearance" icon={<PaintBrushIcon />}>
      <SettingItem label="Theme" description="Choose the application theme.">
        <div className={styles.radioGroup}>
          {(["light", "dark", "system"] as const).map((t) => (
            <button
              key={t}
              aria-pressed={chosen === t}
              className={`${styles.radioBtn} ${chosen === t ? styles.radioBtnActive : ""}`}
              onClick={() => setTheme?.(t)}
            >
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
      </SettingItem>
    </Section>
  );
}
