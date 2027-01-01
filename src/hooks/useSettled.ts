import { useEffect, useState } from "react";

const PAUSE_MS = 150;

/** What was typed, once typing pauses: the server is not asked for each letter. */
export const useSettled = (typed: string): string => {
  const [settled, setSettled] = useState(typed);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(typed), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [typed]);
  return settled;
};
