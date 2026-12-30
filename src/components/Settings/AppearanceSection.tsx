import * as React from "react";
import { PaintBrushIcon } from "@phosphor-icons/react";

import { Section, SettingItem } from "./Settings.helpers";
import { Segmented } from "../Segmented/Segmented";
import { useTheme } from "../Theme/ThemeProvider";

import { useHydrated } from "../../hooks/useHydrated";

const THEMES = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
] as const;

export function AppearanceSection(): React.ReactElement {
  const { theme, setTheme } = useTheme();
  // The choice is stored on the device, so the static page cannot know it.
  const chosen = useHydrated() ? theme : null;

  return (
    <Section title="Appearance" icon={<PaintBrushIcon />}>
      <SettingItem label="Theme" description="Choose the application theme.">
        <Segmented
          label="Theme"
          options={THEMES}
          value={chosen}
          onChange={(next) => setTheme?.(next)}
        />
      </SettingItem>
    </Section>
  );
}
