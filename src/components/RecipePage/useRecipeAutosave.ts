import { useCallback, useEffect, useRef, useState } from "react";

import type { RecipeContent } from "../../clientToServer";
import { toast } from "../../utils/toast";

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
  /** Leaves a document unsaved, e.g. a new recipe with nothing in it yet. */
  skip?: (fields: RecipeFields) => boolean;
  delayMs?: number;
};

/**
 * Saves the recipe a moment after the last edit, Notion-style. Saves run one
 * at a time; edits made while one is in flight are saved right after it. A
 * pending save is flushed when the page is hidden, closed or unmounted. A
 * failed one is sent again when the connection returns.
 */
export const useRecipeAutosave = ({
  read,
  save,
  skip,
  delayMs = 800,
}: UseRecipeAutosaveOptions) => {
  const [status, setStatus] = useState<AutosaveStatus>("idle");
  const readRef = useRef(read);
  const saveRef = useRef(save);
  const skipRef = useRef(skip);
  readRef.current = read;
  saveRef.current = save;
  skipRef.current = skip;

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef<Promise<void> | null>(null);
  const lastSaved = useRef<string | null>(null);
  const dirty = useRef(false);
  const edited = useRef(false);
  const failed = useRef(false);
  const stopped = useRef(false);
  const unmounted = useRef(false);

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
    if (skipRef.current?.(fields)) {
      failed.current = false;
      setStatus("idle");
      return Promise.resolve();
    }
    const serialized = JSON.stringify(fields);
    // A failed save may still have reached the server, so it is always resent.
    if (serialized === lastSaved.current && !failed.current) {
      setStatus((current) => (current === "saving" ? "saved" : current));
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
          if (unmounted.current) {
            toast.error("Couldn't save your last changes to the recipe.");
          }
        },
      )
      .finally(() => {
        inFlight.current = null;
      });
    inFlight.current = run;
    return run;
  }, []);

  const schedule = useCallback(() => {
    edited.current = true;
    dirty.current = true;
    if (stopped.current) {
      return;
    }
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

  /** Saves again after `stop`, starting with anything edited meanwhile. */
  const resume = useCallback(() => {
    stopped.current = false;
    void flush();
  }, [flush]);

  const hasEdits = useCallback(() => edited.current, []);

  useEffect(() => {
    unmounted.current = false;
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

    const onOnline = () => {
      if (failed.current) {
        void flush();
      }
    };

    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("online", onOnline);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      unmounted.current = true;
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("beforeunload", onBeforeUnload);
      void flush();
    };
  }, [flush]);

  return { status, schedule, flush, setBaseline, stop, resume, hasEdits };
};
