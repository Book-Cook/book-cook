/**
 * localStorage key set while a session is known to exist. Read synchronously
 * by the inline script in _document so a signed-in user opening `/` goes
 * straight to their recipes instead of flashing the landing page.
 */
export const SIGNED_IN_HINT_KEY = "book-cook-signed-in";

export const hasSignedInHint = (): boolean => {
  try {
    return localStorage.getItem(SIGNED_IN_HINT_KEY) !== null;
  } catch {
    return false;
  }
};
