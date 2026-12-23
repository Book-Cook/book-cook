/**
 * Draws this week's meals before React loads. The page leaves an empty slot
 * above its day list; the inline script fills it with a copy of that list plus
 * the meals, first as last seen on this device, then as the server replies.
 * React never looks inside the slot and drops it once it has the plan itself.
 */
export const PLAN_SLOT_ATTRIBUTE = "data-plan-early";

/** This week's plan as last seen: `{ start, days }`. */
export const PLAN_SNAPSHOT_KEY = "book-cook-plan-week";

/** Runs where `iso(offset)`, `week` and `planResponse` are in scope. */
export const planEarlyPaintScript = `
      var slot = document.querySelector('[${PLAN_SLOT_ATTRIBUTE}]');
      if (!slot) return;
      var css = JSON.parse(slot.getAttribute('${PLAN_SLOT_ATTRIBUTE}'));
      var el = function(tag, name, text){
        var node = document.createElement(tag);
        node.className = css[name] || '';
        if (text) node.textContent = text;
        return node;
      };
      var thumb = function(recipe){
        var box = el('span', 'thumb');
        box.setAttribute('aria-hidden', 'true');
        if (!recipe || !recipe.imageURL) {
          box.textContent = (recipe && recipe.emoji) || '\\u{1F372}';
          return box;
        }
        var url = recipe.imageURL;
        var image = el('img', 'thumbImage');
        image.alt = '';
        image.referrerPolicy = 'no-referrer';
        image.onerror = function(){ image.remove(); };
        image.src = /^https:\\/\\/[^/]+\\.r2\\.dev\\//.test(url)
          ? '/_next/image?url=' + encodeURIComponent(url) + '&w=' + (devicePixelRatio > 1 ? 64 : 32) + '&q=75'
          : url;
        box.append(image);
        return box;
      };
      var entry = function(item){
        var recipe = item.recipe;
        var row = el('li', 'entry');
        var main = el(recipe ? 'a' : 'span', 'entryMain');
        if (recipe) main.href = '/recipes/' + encodeURIComponent(item.recipeId);
        if (item.recipeId) main.append(thumb(recipe));
        var title = el('span', 'entryTitle', !item.recipeId ? item.note : recipe ? recipe.title || 'Untitled Recipe' : 'Recipe unavailable');
        if (!item.recipeId) title.setAttribute('data-muted', '');
        main.append(title);
        if (item.recipeId && item.scale !== 1) main.append(el('span', 'scaleBadge', (item.scale === 0.5 ? '\\u00bd' : item.scale) + '\\u00d7'));
        row.append(main, el('span', 'iconButton'));
        return row;
      };
      var now = new Date();
      var paint = function(days){
        var copy = slot.nextElementSibling.cloneNode(true);
        Array.from(copy.children).forEach(function(row, index){
          var date = iso(index);
          var parts = date.split('-');
          var day = new Date(parts[0], parts[1] - 1, parts[2], 12);
          row.querySelector('h2 span').textContent = new Intl.DateTimeFormat(undefined, { day: 'numeric' }).format(day);
          if (day.toDateString() === now.toDateString()) row.setAttribute('data-today', '');
          else if (day < now) row.setAttribute('data-past', '');
          var planned = days.find(function(each){ return each.date === date; });
          if (!planned) return;
          var list = el('ul', 'entries');
          planned.items.forEach(function(item){ list.append(entry(item)); });
          row.querySelector('button').replaceWith(list);
        });
        slot.replaceChildren.apply(slot, Array.from(copy.children));
      };
      planResponse.then(function(response){
        return response.ok ? response.clone().json().then(function(body){ paint(body.days); }) : undefined;
      }).catch(function(){});
      var seen = JSON.parse(localStorage.getItem('${PLAN_SNAPSHOT_KEY}') || 'null');
      if (seen && seen.start === week.start) paint(seen.days);
`.trim();
