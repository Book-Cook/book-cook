import { PHOTOS_URL, SMALL_PHOTO_SIDE } from "./photos";

/**
 * An empty element a page leaves for the inline script in `_document`, which
 * draws the page's content in it before React loads. The attribute holds the
 * CSS module class names to draw with, as JSON.
 */
export const EARLY_SLOT_ATTRIBUTE = "data-early-slot";

/**
 * Defines what the pages draw with: `slot`, `el(tag, name, text)`,
 * `img(name, onFail)`, `isOwn(url)` and
 * `resized(url, width)` (as `photoSource`), and
 * `drawReply(response, draw)`.
 */
export const earlySlotScript = `
    var slot = document.querySelector('[${EARLY_SLOT_ATTRIBUTE}]');
    var css = slot ? JSON.parse(slot.getAttribute('${EARLY_SLOT_ATTRIBUTE}')) : {};
    var el = function(tag, name, text){
      var node = document.createElement(tag);
      node.className = css[name] || '';
      if (text) node.textContent = text;
      return node;
    };
    var img = function(name, onFail){
      var image = el('img', name);
      image.alt = '';
      image.referrerPolicy = 'no-referrer';
      image.onerror = function(){ image.remove(); onFail(); };
      return image;
    };
    var isOwn = function(url){ return url.indexOf('${PHOTOS_URL}/') === 0; };
    var resized = function(url, width){
      return width > ${SMALL_PHOTO_SIDE} ? url : url.replace(/\\.webp$/, '-small.webp');
    };
    var drawReply = function(response, draw){
      response.then(function(reply){
        return reply.ok ? reply.clone().json().then(draw) : undefined;
      }).catch(function(){});
    };
`.trim();
