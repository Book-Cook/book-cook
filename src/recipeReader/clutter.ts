/**
 * What a recipe site's page adds around the recipe, which comes along when
 * someone copies it: ratings, buttons, size switches and tick boxes.
 */
const CLUTTER = [
  // Tick boxes, step numbers and vote counts on lines of their own.
  /^[^\p{L}½⅓⅔¼¾⅛]*$/u,
  /^(?:units?\b.{0,12})?(?:scale:?\s*)?(?:(?:\d+(?:[./]\d+)?|[½¼])\s*x\s*)+(?:custom|\?)?$/i,
  /^(?:\d[\d.,]*\s*k?\s*)?(?:shares?|pinterest|facebook|twitter|whatsapp|email|\s)+$/i,
  /^\d[\d.,]*k$/i,
  /^(?=.*(?:metric|customary))(?:us|customary|metric|cups?|units?|[\s:/|–-])+$/i,
  /^(?:cook mode\b.*|(?:prevents?|keeps?) (?:your |the )?screen .*)$/i,
  /^(?:tap|click|hover)\b.*\bto scale$/i,
  /^\d(?:\.\d+)?\s*(?:stars?\s*)?(?:from|out of|\/)\s*[\d,]+\s*(?:votes?|reviews?|ratings?|stars?)\b.*$/i,
  /^(?:no ratings yet|(?:rate|leave) (?:this|a) .*)$/i,
  /^by:?\s+\p{Lu}[\p{L}.'’-]*(?:\s+[\p{L}.'’-]+){0,4}$/u,
  /^(?:please enable javascript|(?:post |title |email )*permalink|send!?$|(?:name|email)\s*\*$|.*\b(?:to your inbox|email this post)\b)/i,
  /^add\b.*\b(?:favou?rites|trusted source|google)$/i,
  /^(?=.*\b(?:print|pin|save|saved|rate|review|share|jump|video)\b)(?:print|pin|save|saved|rate|review|share|email|jump|to|this|the|recipe|video|remove|ads|ww|points|comments?|facebook|[\s!|•·])+$/i,
  /^(?:course|cuisine|author|keywords?|category|diet|difficulty|method type)\s*:/i,
];

export const isClutter = (text: string): boolean =>
  CLUTTER.some((pattern) => pattern.test(text.trim()));

/**
 * Where the page goes on after the recipe: a nutrition label, a sign-up form.
 * Nothing below belongs to the recipe until another of its headings.
 */
export const endsRecipe = (text: string): boolean =>
  /^(?:nutrition(?:al)?(?: (?:facts|info|information|label|per serving))?|email me this recipe|(?:did|have) you (?:make|made|try|tried) this.*|leave a (?:comment|review|rating).*)\s*[:!?]?$/i.test(
    text.trim(),
  );

export const resumesRecipe = (text: string): boolean =>
  /^(?:ingredients?|instructions?|directions?|method|steps|preparation|notes?)\s*:?$/i.test(
    text.trim(),
  );

/** The empty box a site draws before each ingredient. */
export const isTickBox = (text: string): boolean =>
  /^[▢☐□◻⬜]$/.test(text.trim());
