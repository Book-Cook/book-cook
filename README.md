<div align="center">
  <img src="public/icons/favicon.svg" alt="Book Cook Logo" width="120" />

# Book Cook

[![Live Site](https://img.shields.io/badge/Live-Site-success?style=flat-square&logo=vercel)](https://book-cook.vercel.app)
[![codecov](https://codecov.io/gh/Book-Cook/book-cook/graph/badge.svg?token=Y2NREZDTLL)](https://codecov.io/gh/Book-Cook/book-cook)
[![License](https://img.shields.io/github/license/czearing/book-cook?style=flat-square)](LICENSE)
[![RelativeCI](https://badges.relative-ci.com/badges/MXkw9Xco7tbckJiJJWBB?branch=main&style=flat-square)](https://app.relative-ci.com/projects/MXkw9Xco7tbckJiJJWBB)
[![Build Status](https://github.com/Book-Cook/book-cook/actions/workflows/build-test-lint.yml/badge.svg)](https://github.com/Book-Cook/book-cook/actions/workflows/build-test-lint.yml)

</div>

## 📖 Overview

Book Cook is an AI-powered recipe management application that empowers individuals to create their own digital cookbook. With Book Cook, you can generate custom recipes tailored to your preferences, organize your recipe collection, and plan meals collaboratively.

## 🚀 Getting Started

### Prerequisites

- Node.js 22.5.1 or higher (`.nvmrc` pins 22.14.0; CI uses Node 24.11.1)
- Yarn Classic (1.x)

### Installation

```bash
# Clone the repository
git clone https://github.com/Book-Cook/book-cook.git

# Navigate to the project folder
cd book-cook

# Install dependencies
yarn install

# Start the development server (http://localhost:3200)
yarn dev
```

The dev and start scripts pin `-p 3200` deliberately. Next.js honours a
shell-set `PORT`, and some tooling (including the Cairn Harness agent runtime)
exports `PORT=3100` for its own API. Without the explicit flag, `yarn dev`
silently binds 3100 and takes that API's socket. Storybook runs separately on
6006 via `yarn storybook`.

Run `yarn test --runInBand` for unit tests, `yarn lint` for linting, and
`yarn build` for a production build. Browser tests use `yarn test:e2e`, start
the same development server on 3200 when needed, and retain traces on failure.
Local environment files (`.env.local`, `.env.*.local`) and logs are ignored.

Cook timers ring a locked phone through Web Push scheduled by Upstash QStash.
They need `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY` and
`QSTASH_NEXT_SIGNING_KEY` (set by the Upstash Vercel integration), plus
`NEXT_PUBLIC_VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` from
`npx web-push generate-vapid-keys`. Without them timers still ring while the
app is open. On iPhone, alerts need Book Cook added to the Home Screen.

## 🎨 Design Tokens

All colours, radii, shadows, spacing and control heights live as CSS custom
properties in `src/styles/global.css`, defined once for light and once for
`[data-theme="dark"]`. Component CSS modules should reference tokens rather
than hex values so both themes stay in sync.

- **Surfaces:** `--ui-PageBackground`, `--ui-Surface` (sidebars, media wells),
  `--ui-Canvas` (cards, menus, dialogs), with `--ui-Divider` hairlines.
- **Brand:** `--brand-Primary` plus `--brand-Subtle` tints for selected states
  and `--focus-Ring` for keyboard focus.
- **Depth:** `--shadow-xs` through `--shadow-lg`; overlays use `--ui-Overlay`.
- **Scales:** `--radius-xs…xl`, `--space-1…12`, and
  `--control-height-xs/sm/md/lg` (24/28/32/40px).

Inter is loaded with `next/font` in `_app.tsx` (and the Storybook decorator)
and exposed as `--font-inter`.

## 📦 Bundle Analysis

To inspect the client bundle and identify large dependencies, run:

```bash
yarn analyze
```

This command uses `next-bundle-analyzer` and outputs a detailed report in `.next/analyze/webpack-stats.json`. Review the top modules to spot libraries that significantly impact bundle size.
