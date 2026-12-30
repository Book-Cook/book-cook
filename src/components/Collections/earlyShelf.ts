/** Marks the element the inline script draws the collections in. */
export const EARLY_SHELF_ATTRIBUTE = "data-early-shelf";

/** Cover width in CSS pixels, and what Next offers for it at 1x and 2x. */
export const COVER_WIDTH = 160;
const [COVER_1X, COVER_2X] = [256, 384];

/**
 * Draws the collections before React loads, matching `CollectionTile`. Runs
 * after `earlySlotScript`, where `collectionsResponse` is in scope.
 */
export const earlyShelfScript = `
    var shelf = document.querySelector('[${EARLY_SHELF_ATTRIBUTE}]');
    if (shelf) Object.assign(css, JSON.parse(shelf.getAttribute('${EARLY_SHELF_ATTRIBUTE}')));
    var drawShelf = function(collections){
      if (!shelf || !collections) return;
      shelf.replaceChildren.apply(shelf, collections.map(function(collection){
        var tile = el('a', 'tile');
        tile.href = '/recipes?collection=' + encodeURIComponent(collection.name);
        var cover = el('span', 'cover');
        var showEmoji = function(){ cover.textContent = collection.emoji || '\\u{1F372}'; };
        var url = collection.imageURL;
        if (url) {
          var image = img('coverImage', showEmoji);
          image.src = isOwn(url) ? resized(url, devicePixelRatio > 1 ? ${COVER_2X} : ${COVER_1X}) : url;
          cover.append(image);
        } else showEmoji();
        tile.append(
          cover,
          el('span', 'collectionName', collection.name.charAt(0).toUpperCase() + collection.name.slice(1)),
          el('span', 'collectionCount', String(collection.count))
        );
        return tile;
      }));
    };
    drawReply(collectionsResponse, drawShelf);
`.trim();
