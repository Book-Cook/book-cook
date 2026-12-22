# Cook mode: how other apps do it

Researched 2026-12-16 against primary sources (official docs, source code, specs).

## Step-by-step UI by app

| App           | Verified behaviour                                                                                                                                                                                                           |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NYT Cooking   | Cook Mode: step-by-step view, check off ingredients, timer chips from recipe times, multiple timers minimised to the bottom. [Help](https://help.nytimes.com/360011047512-New-York-Times-Cooking/new-york-times-cooking-app) |
| Crouton       | One step at a time, large text; tap a step to see the quantities it needs; inline timers. [Site](https://crouton.app/)                                                                                                       |
| Pestle        | Step-by-step cook mode, timers from step times, hands-free voice commands. [App Store](https://apps.apple.com/us/app/pestle-recipe-manager/id1574776971)                                                                     |
| Mela          | Cook mode enlarges the current step and keeps the screen on. [Help](https://mela.recipes/help/)                                                                                                                              |
| Paprika       | Times in directions become tappable timers; screen stays awake while a recipe is open. [Guide](https://dev.paprikaapp.com/help/ios/)                                                                                         |
| Mealie (OSS)  | Cook mode; durations with ranges use the lower bound. [Source](https://github.com/mealie-recipes/mealie)                                                                                                                     |
| Tandoor (OSS) | Ingredients and timers are attached to steps explicitly (Cooklang-style) rather than inferred from prose. [Docs](https://docs.tandoor.dev/)                                                                                  |

Neither `recipe-scrapers` nor the NYT ingredient tagger links ingredients to steps, so Book Cook infers links itself and leaves ambiguous mentions unlinked rather than guessing.

## Platform facts

- **Screen Wake Lock** (`navigator.wakeLock.request("screen")`) ships in Safari 16.4+, and in Home Screen web apps since iOS 18.4. The lock is released when the page is hidden, so re-request it on `visibilitychange`. [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API) · [WebKit](https://webkit.org/blog/13966/webkit-features-in-safari-16-4/)
- **Timers** must store an absolute deadline; background tabs throttle `setInterval`. [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Window/setInterval#delay_restrictions)
- **Alarms:** iOS Safari has no `navigator.vibrate`; web push needs a Home Screen install. Audio needs an `AudioContext` resumed from a user gesture. [MDN vibrate](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate) · [Autoplay](https://developer.mozilla.org/en-US/docs/Web/Media/Autoplay_guide)
- **Touch targets** at least 44×44 pt. [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/accessibility)

## What Book Cook does

- Ingredients page first (check off and scale ½×–3×), then one step per page with big Back / Next buttons; swipe is optional.
- Headings, real or typed in bold, decide what is an ingredient and what is a step. Where they are missing, each line is sorted by what it says: an amount is an ingredient, an instruction is a step.
- Amounts inside a step's own text scale too. Sizes and per-piece amounts ("40g balls", "¼ cup per pancake", "a 400g tin") stay fixed and are listed under the step as left as written.
- Each step lists only the ingredients it mentions, with scaled amounts. When an ingredient is used in several steps, the amount is labelled as the recipe total, as the split is never guessed.
- Times in a step are buttons that start timers. Timers store deadlines, keep running across steps, and ring with sound and vibration where available.
- A next-step preview, the screen kept on, and progress resumed per recipe for 12 hours.
- `?cook` in the URL, so the phone's back gesture leaves cook mode.
