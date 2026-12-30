import { recipeGridStyle } from "./gridLayout";
import { RECIPES_SNAPSHOT_KEY } from "./recipesSnapshot";
import {
  CARD_PHOTO_SIZES,
  NEW_RECIPE_THRESHOLD_MS,
} from "../RecipeCard/cardLimits";

// Those Next offers for `CARD_PHOTO_SIZES`, so React reuses the photo already
// downloading.
const PHOTO_WIDTHS = [384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840];

const gridStyle = Object.entries(recipeGridStyle)
  .map(([name, value]) => `${name}:${value}`)
  .join(";");

/**
 * Draws the recipe cards before React loads, matching `RecipeCard`: first as
 * last seen on this device, then as the server replies. They are links, so
 * they work before React does. Runs after `earlySlotScript`, where `pageSize`
 * and `recipesResponse` are in scope.
 */
export const recipesEarlyPaintScript = `
    if (!slot) return;
    var months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
    var photo = function(recipe, index, showEmoji){
      var url = recipe.imageURL;
      var image = img('mediaImage', showEmoji);
      image.alt = recipe.title;
      image.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
      if (index < 4) image.fetchPriority = 'high';
      else image.loading = 'lazy';
      if (isOwn(url)) {
        image.sizes = '${CARD_PHOTO_SIZES}';
        image.srcset = ${JSON.stringify(PHOTO_WIDTHS)}.map(function(width){
          return resized(url, width) + ' ' + width + 'w';
        }).join(', ');
      } else image.src = url;
      return image;
    };
    var card = function(recipe, index){
      var link = el('a', 'card');
      link.href = '/recipes/' + encodeURIComponent(recipe._id);
      link.setAttribute('aria-label', recipe.title || 'Untitled Recipe');
      var media = el('span', 'media');
      var showEmoji = function(){
        var emoji = el('span', 'emoji', recipe.emoji || '\\u{1F372}');
        emoji.setAttribute('aria-hidden', 'true');
        media.prepend(emoji);
      };
      if (recipe.imageURL) media.append(photo(recipe, index, showEmoji));
      else showEmoji();
      var created = new Date(recipe.createdAt);
      if (Date.now() - created < ${NEW_RECIPE_THRESHOLD_MS}) media.append(el('span', 'newBadge', 'NEW'));
      var body = el('span', 'body');
      var meta = el('span', 'meta', isNaN(created) ? recipe.createdAt : months[created.getMonth()] + ' ' + created.getDate() + ', ' + created.getFullYear());
      body.append(el('h3', recipe.title ? 'title' : 'untitled', recipe.title || 'Untitled Recipe'), meta);
      link.append(media, body);
      return link;
    };
    var drawCards = function(recipes){
      var grid = el('div', 'grid');
      grid.style.cssText = '${gridStyle}';
      recipes.forEach(function(recipe, index){
        var wrapper = el('div', 'cardWrapper');
        wrapper.append(card(recipe, index));
        grid.append(wrapper);
      });
      slot.replaceChildren.apply(slot, recipes.length ? [grid] : []);
    };
    drawReply(recipesResponse, function(body){ drawCards(body.recipes); });
    var seen = JSON.parse(localStorage.getItem('${RECIPES_SNAPSHOT_KEY}') || 'null');
    if (seen && seen.pageSize === pageSize) drawCards(seen.recipes);
`.trim();
