<p align="center">
  <img src="public/icons/book-cook-192.png" width="72" height="72" alt="" />
</p>

<h1 align="center">Book Cook</h1>

<p align="center">Save recipes, plan your week, and cook one step at a time.</p>

<p align="center">
  <a href="https://book-cook.vercel.app"><strong>Open Book Cook</strong></a>
  &nbsp;·&nbsp;
  <a href="#run-locally">Run locally</a>
  &nbsp;·&nbsp;
  <a href="LICENSE">MIT</a>
</p>

<p align="center">
  <picture>
    <source media="(max-width: 640px)" srcset="docs/recipes-mobile.webp" />
    <source media="(prefers-color-scheme: dark)" srcset="docs/recipes-dark.webp" />
    <img src="docs/recipes-light.webp" width="1280" alt="Book Cook’s recipe collection, including cherry tomato linguine, garden grain bowls, and buttermilk pancakes" />
  </picture>
</p>

<!-- Sample covers: Pexels photos 1279330, 1640777, 376464, 2097090, 17302314, 8081573. -->

Paste a recipe link or write your own in Markdown. Choose **Add to plan** to set the day and batch size. **Groceries** adds up what the week needs, and works without a signal. What you tick off goes into your **Pantry**; when you finish cooking, tap what ran out.

**Start cooking** shows the ingredients for each step, already scaled. Tap a duration like **5 minutes** to start a timer.

To install, choose **Install Book Cook** in Chrome or **Share → Add to Home Screen** in Safari on iPhone.

## Run locally

Use Node.js 24 and Yarn Classic.

```sh
git clone https://github.com/Book-Cook/book-cook.git
cd book-cook
yarn install
```

Create `.env.local` in the project root:

- **Google sign-in:** Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Register `http://localhost:3200/api/auth/callback/google` as a redirect URI.
- **NextAuth:** Set `NEXTAUTH_URL=http://localhost:3200` and generate `NEXTAUTH_SECRET` with `openssl rand -base64 32`.
- **MongoDB:** Set `MONGODB_USER`, `MONGODB_PASSWORD`, `MONGODB_CLUSTER`, and `MONGODB_DB`.

Run `yarn dev` and open [localhost:3200](http://localhost:3200).

<details>
<summary>Optional services</summary>

- **Cover uploads:** Configure [Cloudflare R2](src/lib/r2.ts) with `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, and `R2_PUBLIC_URL`.
- **Crash reporting:** Set `NEXT_PUBLIC_SENTRY_DSN` to send errors to [Sentry](https://sentry.io), and `SENTRY_AUTH_TOKEN` at build time for readable stack traces. [Private data is left out](src/utils/sentryPrivacy.ts).
- **Curators:** List the emails of those who may feature recipes and [add cookbooks](#cookbooks) in Community in `CURATOR_EMAILS`, separated by commas.
- **Timer alerts:** Timers work while the app is open. For background alerts, configure `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY`, and `QSTASH_URL` from the same Upstash region. Run `npx web-push generate-vapid-keys` for `NEXT_PUBLIC_VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`. On iPhone, install the app first.

</details>

<details>
<summary>Development and design</summary>

`yarn dev` and `yarn start` pin port 3200 even when `PORT` is set. Run `yarn storybook` on port 6006 to browse components.

| Command                 | Purpose                                     |
| ----------------------- | ------------------------------------------- |
| `yarn test --runInBand` | Run unit tests                              |
| `yarn test:e2e`         | Run Playwright against the local app        |
| `yarn lint`             | Check code with ESLint                      |
| `yarn build`            | Build the production app and service worker |
| `yarn analyze`          | Inspect the bundle in `.next/analyze/`      |

Use the [design tokens](src/styles/global.css) in CSS Modules. Inter is available through `--font-sans`. Use `--ui-PageBackground`, `--ui-Surface`, and `--ui-Canvas` for layers, `--ui-Divider` for borders, and `--focus-Ring` for keyboard focus.

Pair [BookCookMark](src/components/BookCookMark.tsx) with visible text or a labeled control. It draws the [favicon’s silhouette](public/icons/favicon.svg) inline in the app’s text color, without a network request.

</details>

## Cookbooks

A cookbook puts a whole book of recipes in Community under its own name. Curators choose **Add cookbook** there and pick a Markdown or text file. Each recipe starts with `# ` and its name:

```md
# Apple Pie

Serves 8

## Ingredients

- 6 apples
- 1 cup sugar

## Steps

1. Slice the apples.
2. Bake for 40 minutes.

# Baked Custard
```

Add the same cookbook again to correct its recipes or add more: those with the same name are updated, and the rest stay. To take a cookbook out, open its page and choose **Remove**. Only add books in the public domain, or that you have permission to share.
