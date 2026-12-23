/**
 * Draws a recipe's emoji and title before React loads, where `RecipePage` will
 * put them. A recipe with a photo waits, as its photo comes first. Runs where
 * `slot`, `el`, `drawReply` and `recipeResponse` are in scope.
 */
export const recipeEarlyPaintScript = `
    if (!slot) return;
    drawReply(recipeResponse, function(recipe){
      if (recipe.imageURL || !recipe.title) return;
      var view = el('div', 'container');
      var main = el('div', 'main');
      var emoji = el('div', 'emoji', recipe.emoji || '\\u{1F372}');
      emoji.setAttribute('aria-hidden', 'true');
      main.append(emoji, el('h1', 'title', recipe.title));
      view.append(main);
      slot.replaceChildren(el('div', 'bar'), view);
    });
`.trim();
