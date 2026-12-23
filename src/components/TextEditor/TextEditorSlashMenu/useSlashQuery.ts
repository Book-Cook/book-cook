import { useCallback, useEffect, useRef, useState } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $isTableCellNode } from "@lexical/table";
import { $findMatchingParent } from "@lexical/utils";
import type { EditorState, NodeKey, TextNode } from "lexical";
import {
  $getNodeByKey,
  $getSelection,
  $isRangeSelection,
  $isTextNode,
  BLUR_COMMAND,
  COMMAND_PRIORITY_LOW,
  HISTORIC_TAG,
  PASTE_TAG,
} from "lexical";

/** The slash being typed after, and the text between it and the caret. */
export type SlashQuery = { key: NodeKey; start: number; query: string };

const $getCaret = (): { node: TextNode; offset: number } | null => {
  const selection = $getSelection();
  if (!$isRangeSelection(selection) || !selection.isCollapsed()) {
    return null;
  }
  const node = selection.anchor.getNode();
  return $isTextNode(node) ? { node, offset: selection.anchor.offset } : null;
};

/** A slash just typed at the caret, at the start of a line or after a space. */
const $findTypedSlash = (previous: EditorState): SlashQuery | null => {
  const caret = $getCaret();
  if (!caret) {
    return null;
  }
  const { node, offset } = caret;
  const start = offset - 1;
  const text = node.getTextContent();
  if (text[start] !== "/") {
    return null;
  }
  const before =
    start > 0
      ? text[start - 1]
      : (node.getPreviousSibling()?.getTextContent().slice(-1) ?? "");
  if (before && !/\s/.test(before)) {
    return null;
  }
  const key = node.getKey();
  const previousLength = previous.read(
    () => $getNodeByKey(key)?.getTextContentSize() ?? 0,
  );
  // Markdown tables only hold plain text, so there are no blocks to offer.
  if (
    text.length <= previousLength ||
    $findMatchingParent(node, $isTableCellNode)
  ) {
    return null;
  }
  return { key, start, query: "" };
};

const $followSlash = ({ key, start }: SlashQuery): SlashQuery | null => {
  const caret = $getCaret();
  if (caret?.node.getKey() !== key || caret.offset <= start) {
    return null;
  }
  const text = caret.node.getTextContent();
  const query = text.slice(start + 1, caret.offset);
  return text[start] === "/" && !/^\s/.test(query)
    ? { key, start, query }
    : null;
};

/**
 * Follows a slash from the moment it is typed until the caret or focus leaves
 * it. Moving next to an old slash, pasting or undoing never starts one.
 */
export const useSlashQuery = (): {
  slash: SlashQuery | null;
  close: () => void;
} => {
  const [editor] = useLexicalComposerContext();
  const [slash, setSlash] = useState<SlashQuery | null>(null);
  const current = useRef<SlashQuery | null>(null);

  const update = useCallback((next: SlashQuery | null): void => {
    const last = current.current;
    if (
      last?.key !== next?.key ||
      last?.start !== next?.start ||
      last?.query !== next?.query
    ) {
      current.current = next;
      setSlash(next);
    }
  }, []);
  const close = useCallback((): void => update(null), [update]);

  useEffect(() => {
    const stopUpdates = editor.registerUpdateListener(
      ({ editorState, prevEditorState, dirtyLeaves, tags }) => {
        editorState.read(() => {
          const followed = current.current && $followSlash(current.current);
          const typed =
            dirtyLeaves.size > 0 &&
            !tags.has(HISTORIC_TAG) &&
            !tags.has(PASTE_TAG);
          update(followed ?? (typed ? $findTypedSlash(prevEditorState) : null));
        });
      },
    );
    const stopBlur = editor.registerCommand(
      BLUR_COMMAND,
      () => {
        close();
        return false;
      },
      COMMAND_PRIORITY_LOW,
    );
    return () => {
      stopUpdates();
      stopBlur();
    };
  }, [editor, update, close]);

  return { slash, close };
};
