import Head from "next/head";
import Link from "next/link";
import { useSession } from "next-auth/react";

import styles from "../styles/Privacy.module.css";

const EMAIL = "mczearing@gmail.com";

export default function Privacy() {
  const { status } = useSession();
  const page = (
    <article className={styles.page}>
      <Head>
        <title>Privacy · Book Cook</title>
      </Head>
      <h1>Privacy</h1>
      <p className={styles.lead}>
        Book Cook is free and made by a married couple at home. We don’t sell
        your data, show ads, or use it to train AI.
      </p>

      <h2>What we keep</h2>
      <ul>
        <li>
          <strong>Your account.</strong> Your name and email from Google, and
          the emails of anyone you share your recipes with. We never see your
          Google password. Your Google picture is shown to you but not stored.
        </li>
        <li>
          <strong>What you add.</strong> Recipes, photos, tags, meal plans,
          groceries, ratings, reviews and the cooks you follow.
        </li>
        <li>
          <strong>What you open and cook.</strong> Used to count views, suggest
          recipes and see how much the app is used. Views are deleted after 30
          days, and cooking history after 120 days.
        </li>
      </ul>

      <h2>What others can see</h2>
      <p>
        Your recipes are private until you publish them, or send someone a link.
        If you gave someone access to your account in the past, they can still
        see and edit your recipes and meal plan until you remove them in
        Settings. Anything you post to Community, including reviews, is public
        and shows your name. If someone adds your Community recipe to theirs,
        they keep their copy even if you delete yours.
      </p>

      <h2>Who helps us run it</h2>
      <ul>
        <li>Google signs you in.</li>
        <li>
          Vercel hosts the app and counts visits, by kind of page, country and
          device. It uses no cookies, and we leave out which recipe you opened
          and what you searched for.
        </li>
        <li>MongoDB stores the data.</li>
        <li>Cloudflare stores photos.</li>
        <li>
          Upstash times cooking alerts, and your browser’s maker delivers them.
          Only if you turn alerts on.
        </li>
        <li>
          Sentry tells us when something breaks or is slow. We leave out your
          name, email, recipes and searches.
        </li>
      </ul>
      <p>
        Like any website, these services see your IP address when you connect.
        When you import a recipe, our server visits that website for you.
      </p>

      <h2>On your device</h2>
      <p>
        A cookie keeps you signed in. Your browser also keeps recent recipes and
        settings so the app opens fast and works offline. We don’t use
        advertising or tracking cookies.
      </p>

      <h2>Deleting your data</h2>
      <p>
        Delete a recipe at any time, or delete your account in Settings. That
        removes your account, recipes, photos, plans, groceries, ratings and
        reviews right away. Backups and error reports may last a little longer.
      </p>

      <h2>Children</h2>
      <p>Book Cook isn’t meant for children under 13.</p>

      <h2>Questions</h2>
      <p>
        To ask a question or get a copy of your data, email{" "}
        <a href={`mailto:${EMAIL}`}>{EMAIL}</a>. If this page changes in a way
        that matters, we’ll say so here.
      </p>
      <p className={styles.updated}>Updated January 1, 2027</p>
    </article>
  );
  // Signed in, the app is already around it.
  return status === "unauthenticated" ? (
    <div className={styles.signedOut}>
      <Link href="/" className={styles.home}>
        Book Cook
      </Link>
      {page}
    </div>
  ) : (
    page
  );
}
