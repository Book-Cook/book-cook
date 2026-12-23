import bar from "./RecipeTopBar.module.css";
import { EarlySlot } from "../EarlySlot";
import emoji from "../RecipeView/RecipeHeader/RecipeEmoji/RecipeEmoji.module.css";
import header from "../RecipeView/RecipeHeader/RecipeHeader.module.css";
import view from "../RecipeView/RecipeView.module.css";

const classes = {
  bar: bar.bar,
  container: view.container,
  main: header.main,
  emoji: emoji.emoji,
  title: header.title,
};

/** Holds the emoji and title drawn before React loads, in place of the spinner. */
export const RecipeEarlySlot = (): React.ReactElement => (
  <EarlySlot classes={classes} />
);
