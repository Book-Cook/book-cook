import { whenIdle } from "../hooks/useIdleImport";

/** Runs once the page has loaded and the browser is idle, so it delays nothing. */
export const whenLoaded = (run: () => void): void => {
  const start = () => void whenIdle(run);
  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
};
