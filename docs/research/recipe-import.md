# Recipe import: how other apps do it

Researched 2026-12-15 against primary sources (official docs, source code, specs).

## Entry points by app

| App | Verified entry points |
|---|---|
| Paprika | Built-in browser with "download recipe"; iOS share sheet; file import. [Guide](https://dev.paprikaapp.com/help/ios/) |
| Mela | In-app browser; share sheet; Mela and Paprika files. [Help](https://mela.recipes/help/) |
| Crouton | Detects a copied URL (exact behaviour unverified). [Site](https://crouton.app/) |
| Pestle | Share sheet; PDF/photo import (Pro). [App Store](https://apps.apple.com/us/app/pestle-recipe-manager/id1574776971) · [Pricing](https://pestlechef.app/) |
| CookBook | Paste URL or plain text → confirm → save; mobile share. [Help](https://help.cookbookmanager.com/en/article/how-to-import-recipes-from-plain-text-and-links-b0x4ta/) |
| Recipe Keeper | Website, photo, PDF, other-app imports. [Site](https://recipekeeperonline.com/) |
| Samsung Food | Paste link, share sheet, photo scan. [Help](https://support.samsungfood.com/hc/en-us/articles/18365507924372-Getting-Started-with-Samsung-Food-Save-Search-and-Share-Recipes) |
| AnyList | Mobile share sheet; desktop browser extension; Paprika files. [Help](https://help.anylist.com/articles/paprika-import/) |
| Plan to Eat | Paste link, share, camera, bulk files. [Mobile](https://learn.plantoeat.com/help/how-do-i-add-recipes-using-the-app) · [Bulk](https://learn.plantoeat.com/help/import-recipe-files-from-other-programs) |
| Mealie (OSS) | URL, HTML/JSON, AI from video transcripts, photos, screenshots, pasted text; bulk migration incl. Paprika, Tandoor. [Features](https://mealie.io/documentation/getting-started/features/) |
| Tandoor (OSS) | URL via JSON-LD/microdata; AI from images, PDFs, text; many bulk formats incl. Paprika, Mealie. [Docs](https://docs.tandoor.dev/) · [AI](https://docs.tandoor.dev/features/ai/) · [Formats](https://docs.tandoor.dev/features/import_export/) |
| NYT Cooking | Saves NYT recipes only; external recipes cannot go in Recipe Box. [Help](https://help.nytimes.com/19698276311700-Cooking-Recipe-Box) |

Unverified: email-forwarding import, exact Crouton clipboard behaviour.

## Extraction

- **Mealie's pipeline:** recipe-scrapers → video transcription (when eligible) → AI → OpenGraph fallback; can retry blocked sites through FlareSolverr. `mealie-recipes/mealie: mealie/services/scraper/recipe_scraper.py:27-115`, `scraper_strategies.py:379-488`
- **Python `recipe-scrapers`** parses schema.org JSON-LD and microdata, finds recipes inside `@graph`, and flattens nested `HowToSection` instructions. The README mentions RDFa, but the parser only enables JSON-LD and microdata. `hhursev/recipe-scrapers: recipe_scrapers/_schemaorg.py:22-53,272-333`
- **npm [`recipe-scrapers`](https://github.com/recipe-scrapers/recipe-scrapers)** is a TypeScript port. It takes HTML you supply, supports site-specific and generic schema.org extraction, and needs Node 22+ ([registry](https://registry.npmjs.org/recipe-scrapers/latest)). `src/index.ts:62-108`
- Relevant [schema.org/Recipe](https://schema.org/Recipe) fields: `name`, `image`, `recipeIngredient`, `recipeInstructions` (`HowToStep` / `HowToSection`), `recipeYield`, `prepTime` / `cookTime` / `totalTime` (ISO 8601 durations).

## What real sites return (Playwright probe)

Fetched 12 popular recipe pages from Node with `fetch` and in Edge via Playwright:

| Site | Server fetch | In browser | JSON-LD Recipe |
| --- | --- | --- | --- |
| bbcgoodfood, bonappetit, cooking.nytimes, kingarthurbaking, food.com, recipetineats, delish | 200 | 200 | yes |
| budgetbytes | 200 with an honest bot UA, 403 with a browser UA | 200 | yes |
| allrecipes, justonecookbook, seriouseats | 403 (Cloudflare, even with full browser headers) | 200 | yes |

- Every reachable page had schema.org JSON-LD, so a JSON-LD parser covers the common case and AI is only a fallback.
- The Cloudflare blocks key on the TLS fingerprint, not headers. Only code running in the user's browser (a bookmarklet) gets past them reliably; headless browsers get a challenge page. Re-tested with Node's `https` module instead of `fetch` (undici), Allrecipes returned 200, so the importer uses `https`; the bookmarklet stays as the fallback.
- Shapes seen: `HowToStep`, `HowToSection`, `HowToTip`; yield as `["10", "1 9x13-inch lasagna"]`, `"Makes 12"` or `"4 serving(s)"`; non-ISO `totalTime` (`"40 minutes"`); image as string, `ImageObject` or array; WP Recipe Maker notes like `"garlic (, minced)"`.

## PWA constraints

- **Web Share Target** (manifest `share_target`) works for installed PWAs on Android Chrome; sharing files requires POST multipart. iOS Safari does not support it. [MDN](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest/Reference/share_target) · [Chrome](https://developer.chrome.com/docs/capabilities/web-apis/web-share-target)
- **iOS workaround:** an Apple Shortcut that accepts URLs from the share sheet and opens `…/import?url=`. [Apple](https://support.apple.com/guide/shortcuts/input-types-apd7644168e1/ios)
- **Clipboard:** reads require a permission or a user gesture, so the app can't silently read a copied URL on focus. A paste event inside the app is always allowed. [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard_API)

## Copyright

Mere ingredient lists are generally not protected in the US. Expressive directions, collections and photos may be. Keep the source URL and show attribution, but attribution is not a licence. [US Copyright Office](https://www.copyright.gov/help/faq/faq-protect.html)

## Recommendation for Book Cook

**v1: paste anywhere, instant**
- Paste a URL anywhere in the app (sidebar "New recipe", recipe list, or an empty editor) → create a placeholder recipe immediately → navigate to it with a skeleton.
- `POST /api/recipes/import { url }`: server-side `fetch` with a browser UA → parse JSON-LD (`@graph`, arrays, `HowToSection`) with microdata fallback → convert to our Markdown (`# Ingredients` list, `# Steps` numbered list, yield/times as properties) → copy the image to our storage as the cover.
- Store `sourceUrl`; show a "Source" property row. Dedupe by `sourceUrl` ("You already saved this — open it?").
- Failure: keep the placeholder with the link and "Couldn't read this page — paste the text instead".

**v2: from anywhere on the phone**
- Manifest `share_target` (GET `url`/`text`) → `/import` route that runs v1. Android gets native share.
- iOS: a published Shortcut plus a bookmarklet for desktop.
- AI fallback when no schema.org data is found: send cleaned page text to an LLM with a strict JSON schema matching the Recipe fields.

**v3: everything else**
- Photo/scan and PDF via the same AI schema (share_target POST files).
- Pasted plain text → AI.
- Bulk import of `.paprikarecipes` files (gzipped JSON) and Mealie/Tandoor exports.
- Video captions (Instagram/TikTok/YouTube) are the most fragile; do this last.

**Tradeoffs:** bot-protected sites (Cloudflare) will fail server fetches. Accept that and offer the text-paste/AI path rather than running a FlareSolverr-style proxy. The npm `recipe-scrapers` needs Node 22 (check the Vercel runtime); a ~100-line JSON-LD parser of our own covers most sites with no dependency.