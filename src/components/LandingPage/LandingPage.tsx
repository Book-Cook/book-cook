import * as React from "react";
import Head from "next/head";
import Link from "next/link";
import { signIn } from "next-auth/react";

import styles from "./LandingPage.module.css";
import { GoogleSignInButton } from "../Auth/GoogleSignInButton";
import { BookCookMark } from "../BookCookMark";

const LandingPage = () => {
  const handleGoogle = () => {
    void signIn("google", { callbackUrl: "/recipes" });
  };

  // data-theme re-scopes the design tokens, so the sign-in page stays light
  // even when the app (or the OS) is in dark mode.
  return (
    <div className={styles.page} data-theme="light">
      <Head>
        <link rel="preconnect" href="https://accounts.google.com" />
      </Head>
      <div className={styles.card}>
        <BookCookMark size={44} />
        <h1 className={styles.title}>Book Cook</h1>
        <p className={styles.subtitle}>
          Save recipes, plan meals, and cook step by step.
        </p>
        <div className={styles.actions}>
          <GoogleSignInButton onClick={handleGoogle} />
        </div>
        <Link href="/privacy" className={styles.privacy}>
          Privacy
        </Link>
      </div>
    </div>
  );
};

export default LandingPage;
