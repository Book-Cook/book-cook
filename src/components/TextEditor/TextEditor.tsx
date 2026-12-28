import { useEffect } from "react";
import type { MutableRefObject } from "react";
import { LexicalComposer } from "@lexical/react/LexicalComposer";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { HorizontalRulePlugin } from "@lexical/react/LexicalHorizontalRulePlugin";
import { ListPlugin } from "@lexical/react/LexicalListPlugin";
import { MarkdownShortcutPlugin } from "@lexical/react/LexicalMarkdownShortcutPlugin";
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import { TablePlugin } from "@lexical/react/LexicalTablePlugin";
import { $getRoot } from "lexical";

import { editorTheme } from "./editorTheme";
import { SelectAllPlugin, MarkdownPastePlugin } from "./plugins";
import { $isEmptyDocument } from "./plugins/pasteMarkdown";
import styles from "./TextEditor.module.css";
import type { RecipeEditorHandle, TextEditorProps } from "./TextEditor.types";
import {
  exportRecipeMarkdown,
  importRecipeMarkdown,
  recipeEditorNodes,
  recipeShortcutTransformers,
} from "./textEditorConfig";
import { TextEditorPlaceholder } from "./TextEditorPlaceholder/TextEditorPlaceholder";
import { SlashMenu } from "./TextEditorSlashMenu/TextEditorSlashMenu";

// The ref keeps the editor after unmount so a final save can still read it.
function EditorRefPlugin({
  editorRef,
  onReady,
}: {
  editorRef: MutableRefObject<RecipeEditorHandle | null>;
  onReady?: () => void;
}) {
  const [editor] = useLexicalComposerContext();
  useEffect(() => {
    editorRef.current = {
      getMarkdown: () => editor.read(exportRecipeMarkdown),
      focusStart: () =>
        editor.focus(undefined, { defaultSelection: "rootStart" }),
      pasteIntoEmpty: (clipboard) => {
        const root = editor.getRootElement();
        if (!root || !editor.read($isEmptyDocument)) {
          return false;
        }
        root.focus();
        editor.update(() => $getRoot().selectStart(), { discrete: true });
        // A clipboard is only readable during its own event, so it is copied.
        const clipboardData = new DataTransfer();
        for (const type of ["text/plain", "text/html"]) {
          const text = clipboard.getData(type);
          if (text) {
            clipboardData.setData(type, text);
          }
        }
        root.dispatchEvent(
          new ClipboardEvent("paste", {
            clipboardData,
            bubbles: true,
            cancelable: true,
          }),
        );
        return true;
      },
    };
    onReady?.();
  }, [editor, editorRef, onReady]);
  return null;
}

/** Calls onChange for content edits only, skipping selection moves and the initial load. */
function ContentChangePlugin({ onChange }: { onChange: () => void }) {
  const [editor] = useLexicalComposerContext();
  useEffect(
    () =>
      editor.registerUpdateListener(
        ({ dirtyElements, dirtyLeaves, prevEditorState }) => {
          if (
            prevEditorState.isEmpty() ||
            (dirtyElements.size === 0 && dirtyLeaves.size === 0)
          ) {
            return;
          }
          onChange();
        },
      ),
    [editor, onChange],
  );
  return null;
}

export const TextEditor: React.FC<TextEditorProps> = (props) => {
  const {
    text,
    viewingMode = "editor",
    onChange,
    editorRef,
    onReady,
    takeRecipeName,
  } = props;
  const isEditable = viewingMode === "editor";

  const initialConfig = {
    namespace: "RecipeEditor",
    nodes: recipeEditorNodes,
    theme: editorTheme,
    editable: isEditable,
    editorState: () => {
      importRecipeMarkdown(text);
    },
    onError: (error: Error) => console.error(error),
  };

  return (
    // `text` seeds the document once; the editor owns it from then on, so
    // saving or refetching never rebuilds it under the caret.
    <LexicalComposer initialConfig={initialConfig}>
      <div className={styles.container}>
        {isEditable && <SelectAllPlugin />}
        {isEditable && <MarkdownPastePlugin takeRecipeName={takeRecipeName} />}
        {isEditable && <TextEditorPlaceholder />}
        {isEditable && <SlashMenu />}
        <RichTextPlugin
          contentEditable={
            <ContentEditable className={styles.input} readOnly={!isEditable} />
          }
          ErrorBoundary={LexicalErrorBoundary}
        />
        <HistoryPlugin />
        {isEditable && <ListPlugin />}
        <HorizontalRulePlugin />
        <TablePlugin />
        {isEditable && editorRef && (
          <EditorRefPlugin editorRef={editorRef} onReady={onReady} />
        )}
        {isEditable && onChange && <ContentChangePlugin onChange={onChange} />}
        {isEditable && (
          <MarkdownShortcutPlugin transformers={recipeShortcutTransformers} />
        )}
      </div>
    </LexicalComposer>
  );
};
