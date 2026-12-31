import styles from "./Settings.module.css";
import { Segmented } from "../Segmented/Segmented";
import { useTheme } from "../Theme/ThemeProvider";

import { useHydrated } from "../../hooks/useHydrated";

const THEMES = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
] as const;

export function AppearanceSection() {
  const { theme, setTheme } = useTheme();
  // The choice is stored on the device, so the static page cannot know it.
  const chosen = useHydrated() ? theme : null;

  return (
    <section className={styles.group}>
      <div className={styles.row}>
        <h2 className={styles.label}>Theme</h2>
        <Segmented
          label="Theme"
          options={THEMES}
          value={chosen}
          onChange={(next) => setTheme?.(next)}
        />
      </div>
    </section>
  );
}
