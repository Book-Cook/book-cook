/** The outermost piece of emphasised text in a line, and the marks around it. */
export type Emphasis = {
  marker: string;
  start: number;
  end: number;
  content: string;
};

type Run = {
  char: string;
  index: number;
  length: number;
  originalLength: number;
  canOpen: boolean;
  canClose: boolean;
};

/** Not `\s`: a non-breaking space counts as text here, as in the editor. */
const WHITESPACE = /[ \t\n\r\f]/;
const PUNCTUATION = /[!"#$%&'()*+,\-./:;<=>?@[\]^_`{|}~]/;
const RUN = /\*+|_+|~+|=+/g;
/** Longest first, as `***` is one mark rather than `**` and `*`. */
const MARKERS = ["***", "___", "**", "__", "~~", "==", "*", "_"];

const isEscaped = (text: string, index: number): boolean => {
  let slashes = 0;
  while (text[index - 1 - slashes] === "\\") {
    slashes++;
  }
  return slashes % 2 === 1;
};

/** Whether a mark hugs the text on one side: `near` is that side. */
const isFlanking = (near?: string, far?: string): boolean =>
  near !== undefined &&
  !WHITESPACE.test(near) &&
  (!PUNCTUATION.test(near) ||
    far === undefined ||
    WHITESPACE.test(far) ||
    PUNCTUATION.test(far));

const findRuns = (text: string, skip?: { start: number; end: number }) => {
  const runs: Run[] = [];
  for (const { 0: marks, index: found } of text.matchAll(RUN)) {
    const index = isEscaped(text, found) ? found + 1 : found;
    const length = marks.length - (index - found);
    if (length === 0 || (skip && index >= skip.start && index < skip.end)) {
      continue;
    }
    const char = marks[0];
    const before = text[index - 1] as string | undefined;
    const after = text[index + length] as string | undefined;
    const left = isFlanking(after, before);
    const right = isFlanking(before, after);
    // Underscores inside a word are part of it.
    const splitsWord = char === "_" && left && right;
    runs.push({
      char,
      index,
      length,
      originalLength: length,
      canOpen:
        left &&
        (!splitsWord || (before !== undefined && PUNCTUATION.test(before))),
      canClose:
        right &&
        (!splitsWord || (after !== undefined && PUNCTUATION.test(after))),
    });
  }
  return runs;
};

/** CommonMark: such pairs are ambiguous when their lengths add up to a 3. */
const isAmbiguous = (opener: Run, closer: Run): boolean =>
  (opener.canClose || closer.canOpen) &&
  (opener.originalLength + closer.originalLength) % 3 === 0 &&
  opener.originalLength % 3 !== 0 &&
  closer.originalLength % 3 !== 0;

/**
 * Pairs up emphasis marks by CommonMark's delimiter rules, as the editor does,
 * so sloppy markdown such as `**Serves: 4 **` reads the same in both.
 */
export const findEmphasis = (
  text: string,
  skip?: { start: number; end: number },
): Emphasis | null => {
  let outermost: Emphasis | null = null;
  /** Runs still able to open, nearest last. */
  let openers: Run[] = [];

  for (const run of findRuns(text, skip)) {
    while (run.canClose && run.length > 0) {
      let at = openers.length - 1;
      let marker: string | undefined;
      for (; at >= 0; at--) {
        const opener = openers[at];
        if (opener.char !== run.char || isAmbiguous(opener, run)) {
          continue;
        }
        const longest = Math.min(opener.length, run.length);
        marker = MARKERS.find(
          (candidate) =>
            candidate.startsWith(run.char) && candidate.length <= longest,
        );
        if (marker) {
          break;
        }
      }
      if (!marker) {
        break;
      }
      const opener = openers[at];
      const start = opener.index + opener.length - marker.length;
      const end = run.index + marker.length;
      if (
        !outermost ||
        start < outermost.start ||
        (start === outermost.start && end > outermost.end)
      ) {
        outermost = {
          marker,
          start,
          end,
          content: text.slice(opener.index + opener.length, run.index),
        };
      }
      opener.length -= marker.length;
      run.length -= marker.length;
      run.index += marker.length;
      openers = openers.slice(0, opener.length > 0 ? at + 1 : at);
    }
    if (run.canOpen && run.length > 0) {
      openers.push(run);
    }
  }
  return outermost;
};
