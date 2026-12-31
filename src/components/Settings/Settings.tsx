import Link from "next/link";

import { DeleteAccount, Profile } from "./AccountSection";
import { AppearanceSection } from "./AppearanceSection";
import { PeopleWithAccess } from "./PeopleWithAccess";
import styles from "./Settings.module.css";

export const SettingsPage = () => (
  <div className={styles.page}>
    <h1 className={styles.pageTitle}>Settings</h1>
    <Profile />
    <AppearanceSection />
    <PeopleWithAccess />
    <section className={styles.group}>
      <Link href="/privacy" className={styles.action}>
        Privacy
      </Link>
      <DeleteAccount />
    </section>
  </div>
);
