import type { MutableRefObject } from "react";
import type { LexicalEditor } from "lexical";

export type TextEditorProps = {
  /** Initial markdown; later changes are ignored. */
  text: string;
  viewingMode?: "editor" | "viewer";
  /** Called after each content edit (not selection changes). */
  onChange?: () => void;
  editorRef?: MutableRefObject<LexicalEditor | null>;
};
