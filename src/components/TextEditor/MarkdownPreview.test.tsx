import { act, render } from "@testing-library/react";
import { createEditor } from "lexical";

import { editorTheme } from "./editorTheme";
import { MarkdownPreview } from "./MarkdownPreview";
import { importRecipeMarkdown, recipeEditorNodes } from "./textEditorConfig";

const markdown = `## Dough
**Serves: 4 **
Mix *gently*, a_b_c and \`2*3*4\`

3. Rest **1 hour**
4. Bake
    - Turn \\*once\\*
> Note one
> Note two
| Item | Amount |
| --- | --- |
| Flour | 200g |
---`;

const blocksOf = (root: Element | null): string[] =>
  Array.from(
    root?.querySelectorAll("h2, p, li, blockquote, hr, strong, em, code") ?? [],
  ).map(
    ({ tagName, className, textContent }) =>
      `${tagName} ${className} ${textContent}`,
  );

// The editor replaces the preview in place, so any difference is a visible jump.
it("shows a recipe the way the editor will", () => {
  const root = document.createElement("div");
  const editor = createEditor({
    nodes: recipeEditorNodes,
    theme: editorTheme,
  });
  editor.setRootElement(root);
  act(() => {
    editor.update(() => importRecipeMarkdown(markdown), { discrete: true });
  });

  const { container } = render(<MarkdownPreview text={markdown} />);

  expect(blocksOf(container)).toEqual(blocksOf(root));
});
