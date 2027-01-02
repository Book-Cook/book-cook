import * as React from "react";
import Head from "next/head";
import Link from "next/link";
import { signIn } from "next-auth/react";

import styles from "./LandingPage.module.css";
import { GoogleSignInButton } from "../Auth/GoogleSignInButton";
import { BookCookMark } from "../BookCookMark";

import { SITE_URL } from "../../utils/publicSite";

/** The name Google shows for the site. */
const SITE = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Book Cook",
  url: SITE_URL,
});

const LandingPage = () => {
  const handleGoogle = () => {
    void signIn("google", { callbackUrl: "/home" });
  };

  // data-theme re-scopes the design tokens, so the sign-in page stays light
  // even when the app (or the OS) is in dark mode.
  return (
    <div className={styles.page} data-theme="light">
      <Head>
        <title>Book Cook: save recipes, plan meals, cook step by step</title>
        <meta
          key="description"
          name="description"
          content="Keep every recipe in one place, plan the week, get a grocery list made for you, and cook step by step with timers. Save and share recipes with other cooks."
        />
        <link key="canonical" rel="canonical" href={SITE_URL} />
        <script
          key="site"
          type="application/ld+json"
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: SITE }}
        />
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
          <Link href="/community" className={styles.browse}>
            Browse recipes
          </Link>
        </div>
        <Link href="/privacy" className={styles.privacy}>
          Privacy
        </Link>
      </div>
    </div>
  );
};

export default LandingPage;
