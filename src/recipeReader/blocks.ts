import { endsRecipe, isClutter, isTickBox, resumesRecipe } from "./clutter";
import { readQuantity } from "./quantity";
import { splitRun } from "./runs";

export type Block =
  | { type: "heading"; level: number; text: string }
  | {
      type: "item";
      ordered: boolean;
      depth: number;
      text: string;
      bold: boolean;
      /** Stands alone even if it follows a numbered item. */
      own?: boolean;
      /** Had a tick box, as only ingredients and steps do. */
      ticked?: boolean;
    }
  | { type: "paragraph"; text: string; bold: boolean };

/** Also drops the citation marks AI chats leave behind: "Salt[2][3]". */
const clean = (text: string): string =>
  text
    .replace(/\[\d{1,2}\]/g, "")
    .replace(/\s+/g, " ")
    .trim();

type Line = { text: string; bold: boolean };

const BOLD = "\uE000";
const BOLD_END = "\uE001";
const ESCAPED = 0xe100;
const MARKS: [RegExp, isBold: boolean][] = [
  [/(?<!`)`([^`]+)`(?!`)/g, false],
  [/\*{2,3}(?=[^\s*])(.+?)(?<=\S)\*{2,3}/g, true],
  [/(?<![\p{L}\p{N}])_{2,3}(?=\S)(.+?)(?<=\S)_{2,3}(?![\p{L}\p{N}])/gu, true],
  [/==(?=\S)(.+?)(?<=\S)==/g, false],
  [/~~(?=\S)(.+?)(?<=\S)~~/g, false],
  [/(?<!\*)\*(?=[^\s*])(.+?)(?<=[^\s*])\*(?!\*)/g, false],
  [/(?<![\p{L}\p{N}])_(?=\S)(.+?)(?<=\S)_(?![\p{L}\p{N}])/gu, false],
];

/** "$\text{N}_2\text{O}$" is N2O, as AI chats write it. */
const withoutMath = (text: string): string =>
  text.replace(/\$([^$]*\\[a-z]+[^$]*)\$/gi, (_, math: string) =>
    math
      .replace(/\^?\\circ/g, "°")
      .replace(/\\times/g, "×")
      .replace(/\\approx/g, "≈")
      .replace(/\\[a-z]+|[{}_^]/gi, ""),
  );

/** The words of a line without the marks that style them. */
const readLine = (markdown: string): Line => {
  const marked = MARKS.reduce(
    (text, [mark, isBold]) =>
      text.replace(mark, isBold ? `${BOLD}$1${BOLD_END}` : "$1"),
    markdown.replace(/\\([*_`~\\])/g, (_, char: string) =>
      String.fromCharCode(ESCAPED + char.charCodeAt(0)),
    ),
  );
  const text = clean(
    withoutMath(
      marked
        .replace(/[\uE000\uE001]/g, "")
        .replace(/[\uE100-\uE17F]/g, (char) =>
          String.fromCharCode(char.charCodeAt(0) - ESCAPED),
        )
        .replace(/&#(\d{1,6});/g, (_, code: string) =>
          String.fromCodePoint(Number(code)),
        ),
    ),
  );
  const notBold = clean(marked.replace(/\uE000[^\uE001]*\uE001/g, ""));
  return { text, bold: text !== "" && notBold === "" };
};

/** One line per row, amount first whichever column it is in. */
const tableBlocks = (lines: string[]): Block[] => {
  const rows = lines
    .map((line) => line.split("|").slice(1, -1).map(clean))
    .filter((cells) => !cells.every((cell) => /^[\s\-:]*$/.test(cell)))
    .map((cells) => cells.filter(Boolean));
  const hasAmount = (cells: string[]) =>
    cells.some((cell) => readQuantity(cell) !== null);
  const body = rows.length > 1 && !hasAmount(rows[0]) ? rows.slice(1) : rows;
  return body.map((cells) => {
    const amount = cells.findIndex((cell) => readQuantity(cell) !== null);
    const ordered =
      amount > 0
        ? [cells[amount], ...cells.filter((_, at) => at !== amount)]
        : cells;
    return {
      type: "item",
      ordered: false,
      depth: 0,
      text: ordered.join(" "),
      bold: false,
    };
  });
};

const TYPED_BULLET = /^(?:[•◦▪‣·*–—-]|\[[ x]?\]|[▢☐□◻⬜])\s+/i;
const TICKED = /^[▢☐□◻⬜]\s/;
const TYPED_NUMBER = /^\d{1,2}[.)]\s+(?=\D|\d)/;

/** Text pasted from elsewhere often has typed bullets instead of a list. */
const paragraphBlock = (text: string, bold: boolean): Block => {
  const bullet = TYPED_BULLET.exec(text);
  const number = TYPED_NUMBER.exec(text);
  // "**1. Dough**" is a title that happens to be numbered.
  const marker = bullet ?? (bold ? null : number);
  return marker
    ? {
        type: "item",
        ordered: !bullet,
        depth: 0,
        text: text.slice(marker[0].length),
        bold,
        ticked: TICKED.test(text),
      }
    : { type: "paragraph", text, bold };
};

const lineBlocks = (text: string, bold: boolean, isFirst: boolean): Block[] => {
  const run = splitRun(text);
  if (!run) {
    return [paragraphBlock(text, bold)];
  }
  const lines: Block[] = run.items.map((item) => ({
    type: "item",
    ordered: false,
    depth: 0,
    text: item,
    bold: false,
  }));
  if (run.title) {
    // The first line names the dish; a later one names a part of it.
    const text = isFirst ? run.title : `${run.title}:`;
    lines.unshift({ type: "paragraph", text, bold });
  }
  // The method usually follows on the same line, one sentence per step.
  const steps = run.rest?.split(/(?<=[.!?])\s+(?=\p{L})/u) ?? [];
  return [
    ...lines,
    ...steps.map((step): Block => ({ type: "paragraph", text: step, bold })),
  ];
};

const TABLE_ROW = /^\|.+\|/;
const RULE = /^(?:---|\*\*\*|___)\s*$/;
const HEADING = /^(#{1,6})\s(.*)/;
const QUOTE = /^>\s/;
const LIST_ITEM = /^(\s*)(?:(\d+)\.|[-*+])\s(.*)/;

/** A tab or four spaces, as the editor nests them. */
const depthOf = (indent: string): number =>
  (indent.match(/\t/g)?.length ?? 0) +
  Math.floor((indent.match(/ /g)?.length ?? 0) / 4);

/**
 * Far past any real recipe. The readers compare the words of a line with each
 * other, so without a limit one endless line would hold up the server.
 */
const MAX_LINE = 2000;
const MAX_TEXT = 60_000;

/** False when the limits would leave some of it out. */
export const isReadWhole = (markdown: string): boolean =>
  markdown.length <= MAX_TEXT &&
  markdown.split("\n").every((line) => line.length <= MAX_LINE);

const toBlocks = (markdown: string): Block[] => {
  const out: Block[] = [];
  const lines = markdown
    .slice(0, MAX_TEXT)
    .split("\n")
    .map((line) => line.slice(0, MAX_LINE));
  for (let at = 0; at < lines.length; at++) {
    const line = lines[at];
    if (TABLE_ROW.test(line) && lines[at + 1]?.startsWith("|")) {
      const after = lines.findIndex((l, i) => i > at && !l.startsWith("|"));
      const end = after === -1 ? lines.length : after;
      out.push(...tableBlocks(lines.slice(at, end)));
      at = end - 1;
      continue;
    }
    if (RULE.test(line)) {
      continue;
    }
    const heading = HEADING.exec(line);
    const item = heading ? null : LIST_ITEM.exec(line);
    if (heading) {
      const { text } = readLine(heading[2]);
      out.push({ type: "heading", level: heading[1].length, text });
    } else if (item) {
      const { text, bold } = readLine(item[3]);
      if (text) {
        out.push({
          type: "item",
          ordered: item[2] !== undefined,
          depth: depthOf(item[1]),
          text,
          bold,
        });
      }
    } else {
      const { text, bold } = readLine(line.replace(QUOTE, ""));
      if (text) {
        out.push(...lineBlocks(text, bold, out.length === 0));
      }
    }
  }
  return out;
};

/** Joins a tick box to the line it belongs to and drops what the site added. */
const withoutClutter = (blocks: Block[]): Block[] => {
  const out: Block[] = [];
  let ticked = false;
  let ended = false;
  for (const block of blocks) {
    if (block.type === "heading" || resumesRecipe(block.text)) {
      ended = false;
    } else if (
      ended ||
      (block.type === "paragraph" && endsRecipe(block.text))
    ) {
      ended = true;
      continue;
    }
    if (block.type !== "heading" && isTickBox(block.text)) {
      ticked = true;
      continue;
    }
    if (block.type === "heading" || !isClutter(block.text)) {
      out.push(
        ticked && block.type === "paragraph"
          ? { ...block, type: "item", ordered: false, depth: 0, ticked }
          : block,
      );
    }
    ticked = false;
  }
  return out;
};

/**
 * Reads the markdown the editor saves. Written out here because the editor's
 * own reader is large, and groceries and plans need this on every page.
 */
export const readBlocks = (markdown: string): Block[] =>
  withoutClutter(toBlocks(markdown));
