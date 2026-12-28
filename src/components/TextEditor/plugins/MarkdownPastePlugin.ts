import { useEffect, useRef } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  $getRoot,
  HISTORIC_TAG,
  HISTORY_PUSH_TAG,
  PASTE_COMMAND,
} from "lexical";

import { tidyRecipeText } from "src/recipeReader";
import {
  $insertPastedMarkdown,
  $replacesDocument,
  LEXICAL_CLIPBOARD_TYPE,
  looksLikeMarkdown,
} from "./pasteMarkdown";
import type { TakeRecipeName } from "../TextEditor.types";
import { importRecipeMarkdown } from "../textEditorConfig";

const $documentText = (): string => $getRoot().getTextContent();

/** Only paragraphs: no headings, lists, links or bold. */
const isPlainHtml = (html: string): boolean =>
  html !== "" && !/<(?!\/|(?:p|span|br|div|meta)\b)/i.test(html);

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

      // Copies made inside a Lexical editor carry full node data — let Lexical
      // restore it rather than degrading it to markdown text.
      // Plain lines have nothing to lose, so those are still tidied.
      if (
        Array.from(clipboardData.types).includes(LEXICAL_CLIPBOARD_TYPE) &&
        !isPlainHtml(clipboardData.getData("text/html"))
      ) {
        return;
      }

      const text = clipboardData.getData("text/plain");
      if (!text) {
        return;
      }
      const isMarkdown = looksLikeMarkdown(text);
      const tidied = editor.read($replacesDocument)
        ? tidyRecipeText(text)
        : null;
      if (!isMarkdown && tidied === null) {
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
      const name = tidied?.named?.name;
      const taken = name ? takeRecipeName?.(name) : undefined;
      const markdown = taken?.isTitle
        ? tidied?.named?.markdown
        : tidied?.markdown;
      if (markdown === undefined || markdown === text) {
        editor.update(paste);
        return;
      }
      // Two history entries, so one undo brings back exactly what was pasted.
      const entry = { discrete: true, tag: HISTORY_PUSH_TAG } as const;
      editor.update(paste, entry);
      const pasted = editor.read($documentText);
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
