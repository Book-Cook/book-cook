import * as React from "react";

import styles from "./Settings.module.css";

export function SettingItem({
  label,
  description,
  children,
  fullWidth = false,
}: {
  label: string;
  description: string;
  children: React.ReactNode;
  fullWidth?: boolean;
}): React.ReactElement {
  return (
    <div
      className={`${styles.settingItem} ${fullWidth ? styles.settingItemFullWidth : ""}`}
    >
      <div className={styles.settingInfo}>
        <div className={styles.settingLabel}>{label}</div>
        <div className={styles.settingDescription}>{description}</div>
      </div>
      <div
        className={
          fullWidth ? styles.settingControlFullWidth : styles.settingControl
        }
      >
        {children}
      </div>
    </div>
  );
}

export function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <section>
      <h2 className={styles.sectionTitle}>
        {icon}
        {title}
      </h2>
      <div className={styles.sectionRows}>{children}</div>
    </section>
  );
}
