/**
 * Every Phosphor icon ships six drawings; the app uses regular, bold and fill.
 * This drops the others from the bundle. To use one of them, remove it here
 * first: without its drawing the icon renders empty (in development too).
 */
const UNUSED = /^ {2}\[\n {4}"(?:duotone|light|thin)",\n[\s\S]*?^ {2}\],?\n/gm;

module.exports = (source) => source.replace(UNUSED, "");
