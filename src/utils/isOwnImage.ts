/**
 * Photos in our own storage go through Next's image optimiser, which only
 * accepts allowlisted hosts. Any other photo, such as one imported from a
 * recipe site, loads straight from its host.
 */
export const isOwnImage = (url: string) => {
  try {
    return new URL(url).hostname.endsWith(".r2.dev");
  } catch {
    return false;
  }
};
