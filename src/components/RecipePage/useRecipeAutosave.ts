import { useCallback, useEffect, useRef, useState } from "react";

import type { RecipeContent } from "../../clientToServer";

export type RecipeFields = RecipeContent;

export type AutosaveStatus = "idle" | "saving" | "saved" | "error";

type SaveOptions = {
  /** Set while the page is being hidden or unloaded, so the request outlives it. */
  keepalive: boolean;
};

type UseRecipeAutosaveOptions = {
  /** Reads the document as it is right now. */
  read: () => RecipeFields;
  save: (fields: RecipeFields, options: SaveOptions) => Promise<void>;
  delayMs?: number;
};

/**
 * Saves the recipe a moment after the last edit, Notion-style. Saves run one
 * at a time; edits made while one is in flight are saved right after it. A
 * pending save is flushed when the page is hidden, closed or unmounted.
 */
export const useRecipeAutosave = ({
  read,
  save,
  delayMs = 800,
}: UseRecipeAutosaveOptions) => {
  const [status, setStatus] = useState<AutosaveStatus>("idle");
  const readRef = useRef(read);
  const saveRef = useRef(save);
  readRef.current = read;
  saveRef.current = save;

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef<Promise<void> | null>(null);
  const lastSaved = useRef<string | null>(null);
  const dirty = useRef(false);
  const edited = useRef(false);
  const failed = useRef(false);
  const stopped = useRef(false);

  const clearTimer = () => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  };

  const flush = useCallback((keepalive = false): Promise<void> => {
    clearTimer();
    if (inFlight.current) {
      return inFlight.current.then(() => flush(keepalive));
    }
    if (stopped.current || !dirty.current) {
      return Promise.resolve();
    }
    dirty.current = false;

    const fields = readRef.current();
    const serialized = JSON.stringify(fields);
    if (serialized === lastSaved.current) {
      return Promise.resolve();
    }

    setStatus("saving");
    const run = saveRef
      .current(fields, { keepalive })
      .then(
        () => {
          lastSaved.current = serialized;
          failed.current = false;
          if (!dirty.current) {
            setStatus("saved");
          }
        },
        () => {
          dirty.current = true;
          failed.current = true;
          setStatus("error");
        },
      )
      .finally(() => {
        inFlight.current = null;
      });
    inFlight.current = run;
    return run;
  }, []);

  const schedule = useCallback(() => {
    if (stopped.current) {
      return;
    }
    edited.current = true;
    dirty.current = true;
    clearTimer();
    timer.current = setTimeout(() => void flush(), delayMs);
  }, [delayMs, flush]);

  /** Marks the given fields as already saved, so an unchanged document is never re-sent. */
  const setBaseline = useCallback((fields: RecipeFields) => {
    lastSaved.current = JSON.stringify(fields);
  }, []);

  /** Drops any pending save, e.g. once the recipe is being deleted. */
  const stop = useCallback(() => {
    stopped.current = true;
    clearTimer();
  }, []);

  const hasEdits = useCallback(() => edited.current, []);

  useEffect(() => {
    const hasUnsaved = () =>
      !stopped.current &&
      (dirty.current || failed.current || inFlight.current !== null);

    const onHide = () => {
      if (document.visibilityState === "hidden") {
        void flush(true);
      }
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      void flush(true);
      if (hasUnsaved()) {
        event.preventDefault();
        event.returnValue = "";
      }
    };

    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("beforeunload", onBeforeUnload);
      void flush();
    };
  }, [flush]);

  return { status, schedule, flush, setBaseline, stop, hasEdits };
};
