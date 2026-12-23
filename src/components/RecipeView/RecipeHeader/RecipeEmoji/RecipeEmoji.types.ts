export type RecipeEmojiProps = {
  emoji: string;
  /** Read when the picker opens, to suggest emojis that fit the recipe. */
  getTitle: () => string;
  onEmojiChange: (emoji: string) => void;
};
