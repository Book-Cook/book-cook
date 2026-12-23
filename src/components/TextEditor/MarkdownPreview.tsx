import { Fragment, type ReactNode } from "react";

import { editorTheme } from "./editorTheme";
import { findEmphasis } from "./findEmphasis";
import styles from "./TextEditor.module.css";

const HR = /^(---|\*\*\*|___)\s*$/;
const HEADING = /^(#{1,6})\s/;
const QUOTE = /^>\s/;
const LIST_ITEM = /^(\s*)(?:(\d+)\.|[-*+])\s/;
const TABLE_ROW = /^\|.+\|/;
const TABLE_SEPARATOR_CELL = /^[\s\-:]+$/;
const SPACES_PER_INDENT = 4;

const CODE = /(?<![\\`])`((?:\\`|[^`])+?)`(?!`)/;

const { text: format } = editorTheme;

const wrapEmphasis = (marker: string, children: ReactNode): ReactNode => {
  if (marker === "~~") {
    return <span className={format.strikethrough}>{children}</span>;
  }
  if (marker === "==") {
    return <mark>{children}</mark>;
  }
  const emphasised =
    marker.length === 2 ? (
      children
    ) : (
      <em className={format.italic}>{children}</em>
    );
  return marker.length === 1 ? (
    emphasised
  ) : (
    <strong className={format.bold}>{emphasised}</strong>
  );
};

const unescapeMarkdown = (text: string): string =>
  text
    .replace(/\\([*_`~\\])/g, "$1")
    .replace(/&#(\d+);/g, (_, code: string) =>
      String.fromCodePoint(Number(code)),
    );

const renderInline = (text: string): ReactNode => {
  const code = CODE.exec(text);
  const codeSpan = code && {
    start: code.index,
    end: code.index + code[0].length,
  };
  const emphasis = findEmphasis(text, codeSpan ?? undefined);
  const codeIsFirst =
    codeSpan !== null && (!emphasis || codeSpan.start < emphasis.start);
  const span = codeIsFirst ? codeSpan : emphasis;
  if (!span) {
    return unescapeMarkdown(text);
  }
  return (
    <>
      {renderInline(text.slice(0, span.start))}
      {codeIsFirst ? (
        <code>{code?.[1]}</code>
      ) : (
        emphasis &&
        wrapEmphasis(emphasis.marker, renderInline(emphasis.content))
      )}
      {renderInline(text.slice(span.end))}
    </>
  );
};

const renderLine = (text: string): ReactNode =>
  text === "" ? <br /> : renderInline(text);

type ListItem = { depth: number; text: string };

const renderList = (
  items: ListItem[],
  ordered: boolean,
  start: number,
  depth: number,
  key?: number,
): ReactNode => {
  const { list } = editorTheme;
  const rows: ReactNode[] = [];
  let value = start;
  for (let i = 0; i < items.length; ) {
    if (items[i].depth <= depth) {
      rows.push(
        <li key={i} value={value} className={list.listitem}>
          {renderLine(items[i].text)}
        </li>,
      );
      value++;
      i++;
      continue;
    }
    const from = i;
    while (i < items.length && items[i].depth > depth) {
      i++;
    }
    rows.push(
      <li
        key={from}
        value={value}
        className={`${list.listitem} ${list.nested.listitem}`}
      >
        {renderList(items.slice(from, i), ordered, 1, depth + 1)}
      </li>,
    );
  }
  return ordered ? (
    <ol key={key} start={start} className={list.ol}>
      {rows}
    </ol>
  ) : (
    <ul key={key} className={list.ul}>
      {rows}
    </ul>
  );
};

const renderTable = (lines: string[], key: number): ReactNode => (
  <table key={key} className={editorTheme.table}>
    <tbody>
      {lines.map((line, row) => {
        const cells = line
          .split("|")
          .slice(1, -1)
          .map((cell) => cell.trim());
        if (cells.every((cell) => TABLE_SEPARATOR_CELL.test(cell))) {
          return null;
        }
        const Cell = row === 0 ? "th" : "td";
        return (
          <tr key={row} className={editorTheme.tableRow}>
            {cells.map((cell, column) => (
              <Cell
                key={column}
                className={
                  row === 0
                    ? `${editorTheme.tableCell} ${editorTheme.tableCellHeader}`
                    : editorTheme.tableCell
                }
              >
                <p className={editorTheme.paragraph}>
                  {cell === "" ? <br /> : cell}
                </p>
              </Cell>
            ))}
          </tr>
        );
      })}
    </tbody>
  </table>
);

const indentOf = (whitespace: string): number =>
  (whitespace.match(/\t/g)?.length ?? 0) +
  Math.floor((whitespace.match(/ /g)?.length ?? 0) / SPACES_PER_INDENT);

/** Mirrors the transformers in textEditorConfig, one block per line. */
const renderBlocks = (text: string): ReactNode[] => {
  const lines = text.split("\n");
  const blocks: ReactNode[] = [];
  /** Collects the run of lines from `i` that pass the test. */
  const takeWhile = (from: number, test: (line: string) => boolean) => {
    let end = from;
    while (end < lines.length && test(lines[end])) {
      end++;
    }
    return lines.slice(from, end);
  };

  for (let i = 0; i < lines.length; ) {
    const line = lines[i];
    const heading = HEADING.exec(line);
    const listItem = LIST_ITEM.exec(line);

    if (TABLE_ROW.test(line)) {
      const rows = takeWhile(i, (next) => next.startsWith("|"));
      if (rows.length > 1) {
        blocks.push(renderTable(rows, i));
        i += rows.length;
        continue;
      }
    }

    if (HR.test(line)) {
      blocks.push(<hr key={i} className={editorTheme.hr} />);
    } else if (heading) {
      const Tag = `h${heading[1].length}` as "h1" | "h2" | "h3";
      blocks.push(
        <Tag key={i} className={editorTheme.heading[Tag]}>
          {renderLine(line.slice(heading[0].length))}
        </Tag>,
      );
    } else if (QUOTE.test(line)) {
      const quoted = takeWhile(i, (next) => QUOTE.test(next));
      blocks.push(
        <blockquote key={i} className={editorTheme.quote}>
          {quoted.map((next, index) => (
            <Fragment key={index}>
              {index > 0 && <br />}
              {renderInline(next.replace(QUOTE, ""))}
            </Fragment>
          ))}
        </blockquote>,
      );
      i += quoted.length;
      continue;
    } else if (listItem) {
      const ordered = listItem[2] !== undefined;
      const items = takeWhile(i, (next) => {
        const match = LIST_ITEM.exec(next);
        return (
          match !== null &&
          (match[2] !== undefined) === ordered &&
          !HR.test(next)
        );
      }).map((next) => {
        const [marker, whitespace] = LIST_ITEM.exec(next) as RegExpExecArray;
        return { depth: indentOf(whitespace), text: next.slice(marker.length) };
      });
      const start = ordered ? Number(listItem[2]) : 1;
      blocks.push(renderList(items, ordered, start, 0, i));
      i += items.length;
      continue;
    } else {
      blocks.push(
        <p key={i} className={editorTheme.paragraph}>
          {renderLine(line)}
        </p>,
      );
    }
    i++;
  }
  return blocks;
};

/**
 * The recipe exactly as the editor will show it, without loading Lexical.
 * It uses the same tags and classes, so swapping in the editor moves nothing.
 */
export const MarkdownPreview = ({ text }: { text: string }) => (
  <div className={styles.container}>
    <div
      className={styles.input}
      style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}
    >
      {renderBlocks(text)}
    </div>
  </div>
);
