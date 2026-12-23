import type { TextEditorProps } from "./TextEditor.types";

/** Downloads the editor (Lexical is most of the recipe page's code). */
export const loadTextEditor = (): Promise<React.FC<TextEditorProps>> =>
  import("./TextEditor").then((mod) => mod.TextEditor);
