import type { MutableRefObject } from "react";

/**
 * What the recipe page needs from the editor. It hides Lexical so the page can
 * render before Lexical has downloaded.
 */
export type RecipeEditorHandle = {
  getMarkdown: () => string;
  focusStart: () => void;
  /** Pastes at the start of an empty document; false if it has text. */
  pasteIntoEmpty: (clipboard: DataTransfer) => boolean;
};

/**
 * Offers the name of a recipe that was pasted whole. Returns null if it is not
 * wanted; otherwise a function that puts back what was there before.
 */
export type TakeRecipeName = (name: string) => (() => void) | null;

export type TextEditorProps = {
  /** Initial markdown; later changes are ignored. */
  text: string;
  viewingMode?: "editor" | "viewer";
  /** Called after each content edit (not selection changes). */
  onChange?: () => void;
  editorRef?: MutableRefObject<RecipeEditorHandle | null>;
  /** Called once `editorRef` is set and holds the loaded document. */
  onReady?: () => void;
  /** Must be stable. */
  takeRecipeName?: TakeRecipeName;
};
