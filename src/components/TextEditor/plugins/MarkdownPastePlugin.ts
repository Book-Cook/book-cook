import { useEffect } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { HISTORY_PUSH_TAG, PASTE_COMMAND } from "lexical";

import { tidyRecipeText } from "src/recipeReader";
import {
  $insertPastedMarkdown,
  $replacesDocument,
  LEXICAL_CLIPBOARD_TYPE,
  looksLikeMarkdown,
} from "./pasteMarkdown";
import { importRecipeMarkdown } from "../textEditorConfig";

export function MarkdownPastePlugin() {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    const handler = (event: ClipboardEvent) => {
      const clipboardData = event.clipboardData;
      if (!clipboardData) {
        return;
      }

      // Copies made inside a Lexical editor carry full node data — let Lexical
      // restore it rather than degrading it to markdown text.
      if (Array.from(clipboardData.types).includes(LEXICAL_CLIPBOARD_TYPE)) {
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
      if (tidied === null) {
        editor.update(paste);
        return;
      }
      // Two history entries, so one undo brings back exactly what was pasted.
      const entry = { discrete: true, tag: HISTORY_PUSH_TAG } as const;
      editor.update(paste, entry);
      editor.update(() => importRecipeMarkdown(tidied), entry);
    };

    return editor.registerRootListener((rootElement, prevRootElement) => {
      prevRootElement?.removeEventListener("paste", handler, true);
      rootElement?.addEventListener("paste", handler, true); // capture phase
    });
  }, [editor]);

  return null;
}
