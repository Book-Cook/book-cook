import Link from "next/link";

import { AccountSection } from "./AccountSection";
import { AppearanceSection } from "./AppearanceSection";
import styles from "./Settings.module.css";
import { SharingSection } from "./SharingSection";

export const SettingsPage = () => (
  <div className={styles.page}>
    <div className={styles.pageHeader}>
      <h1 className={styles.pageTitle}>Settings</h1>
      <p className={styles.pageSubtitle}>
        Manage your account and application preferences
      </p>
    </div>
    <div className={styles.sections}>
      <AppearanceSection />
      <SharingSection />
      <AccountSection />
    </div>
    <Link href="/privacy" className={styles.privacy}>
      Privacy
    </Link>
  </div>
);
