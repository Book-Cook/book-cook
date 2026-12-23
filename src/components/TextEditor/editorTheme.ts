import styles from "./TextEditor.module.css";
import typography from "../Typography/Typography.module.css";

/** Lexical theme values accept a space-separated class list, so each block keeps
 * the shared Typography primitive for family, weight and colour, and adds an
 * editor-scoped class that owns rhythm, indent and rules. */
const prose = (...classNames: string[]): string => classNames.join(" ");

export const editorTheme = {
  paragraph: prose(typography.bodyText, styles.paragraph),
  heading: {
    h1: prose(typography.sectionHeading, styles.heading, styles.h1),
    h2: prose(typography.sectionHeading, styles.heading, styles.h2),
    h3: prose(typography.subsectionHeading, styles.heading, styles.h3),
  },
  text: {
    bold: typography.bold,
    italic: typography.italic,
    underline: typography.underline,
    strikethrough: typography.strikethrough,
  },
  quote: prose(typography.bodyText, styles.quote),
  hr: styles.hr,
  list: {
    ol: prose(styles.list, styles.ol),
    ul: prose(styles.list, styles.ul),
    listitem: styles.listItem,
    nested: {
      listitem: styles.nestedListItem,
    },
  },
  table: styles.table,
  tableRow: styles.tableRow,
  tableCell: styles.tableCell,
  tableCellHeader: styles.tableCellHeader,
};
