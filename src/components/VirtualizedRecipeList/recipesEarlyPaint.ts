import { recipeGridStyle } from "./gridLayout";
import { RECIPES_SNAPSHOT_KEY } from "./recipesSnapshot";
import {
  MAX_VISIBLE_TAGS,
  NEW_RECIPE_THRESHOLD_MS,
} from "../RecipeCard/cardLimits";

// Next's default `deviceSizes`, so React reuses the photo already downloading.
const PHOTO_WIDTHS = [640, 750, 828, 1080, 1200, 1920, 2048, 3840];

const gridStyle = Object.entries(recipeGridStyle)
  .map(([name, value]) => `${name}:${value}`)
  .join(";");

/**
 * Draws the recipe cards before React loads, matching `RecipeCard`: first as
 * last seen on this device, then as the server replies. They are links, so
 * they work before React does. Runs where `slot`, `el`, `drawReply`,
 * `pageSize` and `recipesResponse` are in scope.
 */
export const recipesEarlyPaintScript = `
    if (!slot) return;
    var months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
    var photo = function(recipe, index, showEmoji){
      var url = recipe.imageURL;
      var image = el('img', 'mediaImage');
      image.alt = recipe.title;
      image.referrerPolicy = 'no-referrer';
      image.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
      if (index < 4) image.fetchPriority = 'high';
      else image.loading = 'lazy';
      image.onerror = function(){ image.remove(); showEmoji(); };
      if (/^https:\\/\\/[^/]+\\.r2\\.dev\\//.test(url)) {
        image.sizes = '(max-width: 720px) 100vw, 240px';
        image.srcset = ${JSON.stringify(PHOTO_WIDTHS)}.map(function(width){
          return '/_next/image?url=' + encodeURIComponent(url) + '&w=' + width + '&q=75 ' + width + 'w';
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
      var meta = el('span', 'metaRow');
      meta.append(el('span', 'metaItem', isNaN(created) ? recipe.createdAt : months[created.getMonth()] + ' ' + created.getDate() + ', ' + created.getFullYear()));
      var tags = el('span', 'tags');
      var all = recipe.tags || [];
      all.slice(0, ${MAX_VISIBLE_TAGS}).forEach(function(tag){ tags.append(el('span', 'tag', tag)); });
      if (all.length > ${MAX_VISIBLE_TAGS}) tags.append(el('span', 'tagMore', '+' + (all.length - ${MAX_VISIBLE_TAGS}) + ' more'));
      body.append(el('h3', recipe.title ? 'title' : 'untitled', recipe.title || 'Untitled Recipe'), meta, tags);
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
