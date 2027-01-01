import { useEffect, useRef } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { mergeRegister } from "@lexical/utils";
import type { EditorState } from "lexical";
import { $getRoot, $getSelection, $isRangeSelection } from "lexical";

import styles from "./TextEditorPlaceholder.module.css";
import type { PlaceholderState } from "./TextEditorPlaceholder.types";

export function TextEditorPlaceholder() {
  const [editor] = useLexicalComposerContext();
  const state = useRef<PlaceholderState | null>(null);

  useEffect(() => {
    const show = (editorState: EditorState): void =>
      editorState.read(() => {
        const selection = $getSelection();
        let current: PlaceholderState | null = null;

        if ($isRangeSelection(selection) && selection.isCollapsed()) {
          const element = selection.anchor.getNode().getTopLevelElement();
          if (element?.getType() === "paragraph") {
            const text = element.getTextContent();
            if (text === "") {
              current = { key: element.getKey(), type: "empty" };
            }
            if (text === "/") {
              current = { key: element.getKey(), type: "slash" };
            }
          }
        }

        // Nothing written yet: show where to start before it is tapped.
        const first = $getRoot().getFirstChild();
        if (
          $getRoot().getChildrenSize() === 1 &&
          first?.getType() === "paragraph" &&
          first.getTextContent() === ""
        ) {
          current = { key: first.getKey(), type: "start" };
        }

        const prev = state.current;
        if (current?.key === prev?.key && current?.type === prev?.type) {
          return;
        }

        if (prev) {
          editor
            .getElementByKey(prev.key)
            ?.classList.remove(styles.start, styles.empty, styles.slash);
        }
        if (current) {
          editor
            .getElementByKey(current.key)
            ?.classList.add(styles[current.type]);
        }
        state.current = current;
      });
    // The page is drawn before the first update, and again in a new root.
    return mergeRegister(
      editor.registerUpdateListener(({ editorState }) => show(editorState)),
      editor.registerRootListener(() => {
        state.current = null;
        show(editor.getEditorState());
      }),
    );
  }, [editor]);

  return null;
}
