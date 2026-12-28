import { useEffect, useRef } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  $getRoot,
  HISTORIC_TAG,
  HISTORY_PUSH_TAG,
  PASTE_COMMAND,
} from "lexical";

import { tidyRecipeText, type TidyRecipe } from "src/recipeReader";
import {
  $insertPastedMarkdown,
  $replacesDocument,
  LEXICAL_CLIPBOARD_TYPE,
  looksLikeMarkdown,
} from "./pasteMarkdown";
import type { TakeRecipeName } from "../TextEditor.types";
import {
  exportRecipeMarkdown,
  importRecipeMarkdown,
} from "../textEditorConfig";

const $documentText = (): string => $getRoot().getTextContent();

/** Only paragraphs: no headings, lists, links or bold. */
const isPlainHtml = (html: string): boolean =>
  html !== "" && !/<(?!\/|(?:p|span|br|div|meta)\b)/i.test(html);

/**
 * Headings and bold text are only in the formatted copy, so when the plain
 * text leaves the name in doubt, look at how the paste turned out.
 */
const withNameFrom = (
  tidied: TidyRecipe | null,
  pasted: string,
): TidyRecipe | null => {
  const formatted = tidyRecipeText(pasted);
  const name = formatted?.named?.name;
  if (!name || !tidied) {
    return name ? formatted : tidied;
  }
  const blocks = tidied.markdown.split("\n\n");
  const at = blocks.indexOf(name);
  return at < 0
    ? tidied
    : {
        ...tidied,
        named: { name, markdown: blocks.toSpliced(at, 1).join("\n\n") },
      };
};

/** A paste whose name was moved out, so undo and redo can move it too. */
type NamedPaste = {
  name: string;
  /** The document's text at each of the two history entries. */
  pasted: string;
  tidied: string;
  /** Puts the name back; null while the paste is undone. */
  release: (() => void) | null;
};

export function MarkdownPastePlugin({
  takeRecipeName,
}: {
  takeRecipeName?: TakeRecipeName;
}) {
  const [editor] = useLexicalComposerContext();
  const named = useRef<NamedPaste | null>(null);

  useEffect(
    () =>
      editor.registerUpdateListener(({ editorState, tags }) => {
        const paste = named.current;
        if (!paste || !tags.has(HISTORIC_TAG)) {
          return;
        }
        const text = editorState.read($documentText);
        if (text === paste.pasted) {
          paste.release?.();
          paste.release = null;
        } else if (text === paste.tidied && !paste.release) {
          paste.release = takeRecipeName?.(paste.name).release ?? null;
        }
      }),
    [editor, takeRecipeName],
  );

  useEffect(() => {
    const handler = (event: ClipboardEvent) => {
      const clipboardData = event.clipboardData;
      if (!clipboardData) {
        return;
      }

      const html = clipboardData.getData("text/html");
      const isFormatted = html !== "" && !isPlainHtml(html);
      const replaces = editor.read($replacesDocument);
      // Copies made inside a Lexical editor carry full node data — let Lexical
      // restore it rather than degrading it to markdown text.
      // Plain lines have nothing to lose, so those are still tidied.
      const isEditorCopy =
        Array.from(clipboardData.types).includes(LEXICAL_CLIPBOARD_TYPE) &&
        !isPlainHtml(html);
      const text = clipboardData.getData("text/plain");
      if (!text || (isEditorCopy && !replaces)) {
        return;
      }
      const isMarkdown = !isEditorCopy && looksLikeMarkdown(text);
      let tidied = replaces && !isEditorCopy ? tidyRecipeText(text) : null;
      const looksAtResult =
        replaces &&
        !isMarkdown &&
        !tidied?.named &&
        (isEditorCopy || isFormatted);
      if (!isMarkdown && tidied === null && !looksAtResult) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      const paste = () => {
        if (isMarkdown) {
          $insertPastedMarkdown(text);
        } else {
          editor.dispatchCommand(PASTE_COMMAND, event);
        }
      };
      const isWhole = looksAtResult || tidied !== null;
      if (!isWhole) {
        editor.update(paste);
        return;
      }
      // Two history entries, so one undo brings back exactly what was pasted.
      const entry = { discrete: true, tag: HISTORY_PUSH_TAG } as const;
      editor.update(paste, entry);
      const pasted = editor.read($documentText);
      if (looksAtResult) {
        tidied = withNameFrom(tidied, editor.read(exportRecipeMarkdown));
      }
      const name = tidied?.named?.name;
      const taken = name ? takeRecipeName?.(name) : undefined;
      const markdown = taken?.isTitle
        ? tidied?.named?.markdown
        : tidied?.markdown;
      if (markdown === undefined || (markdown === text && !taken?.isTitle)) {
        named.current = null;
        return;
      }
      editor.update(() => importRecipeMarkdown(markdown), entry);
      named.current =
        name && taken
          ? {
              name,
              pasted,
              tidied: editor.read($documentText),
              release: taken.release,
            }
          : null;
    };

    return editor.registerRootListener((rootElement, prevRootElement) => {
      prevRootElement?.removeEventListener("paste", handler, true);
      rootElement?.addEventListener("paste", handler, true); // capture phase
    });
  }, [editor, takeRecipeName]);

  return null;
}
