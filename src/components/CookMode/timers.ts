import { useEffect, useState } from "react";

import type { CookTimer } from "./useCookSession";

export const timeLeft = (timer: CookTimer, now: number): number =>
  timer.endsAt === null ? timer.remaining : Math.max(0, timer.endsAt - now);

export const isRinging = (timer: CookTimer, now: number) =>
  timer.endsAt !== null && timer.endsAt <= now;

/** "4:05", or "1:02:00" past an hour. */
export const formatClock = (ms: number): string => {
  const total = Math.ceil(ms / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, "0");
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}`
    : `${minutes}:${seconds}`;
};

/** The current time, ticking only while something is counting down. */
export const useNow = (ticking: boolean): number => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!ticking) {
      return;
    }
    const handle = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(handle);
  }, [ticking]);
  return now;
};

let audio: AudioContext | null = null;

/**
 * Browsers only let a page make sound after a tap, so this is called from the
 * tap that starts a timer; the alarm can then sound minutes later.
 */
export const primeAlarm = () => {
  if (typeof window === "undefined" || !("AudioContext" in window)) {
    return;
  }
  audio ??= new AudioContext();
  void audio.resume();
};

const beep = (context: AudioContext) => {
  const start = context.currentTime;
  for (const offset of [0, 0.22, 0.44]) {
    const tone = context.createOscillator();
    const gain = context.createGain();
    tone.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, start + offset);
    gain.gain.exponentialRampToValueAtTime(0.3, start + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.16);
    tone.connect(gain).connect(context.destination);
    tone.start(start + offset);
    tone.stop(start + offset + 0.18);
  }
};

/** Stops on its own eventually, so a forgotten timer is not endless noise. */
const RING_FOR = 3 * 60 * 1000;

/** Beeps and buzzes while any timer has finished and not been dismissed. */
export const useAlarm = (ringing: boolean) => {
  useEffect(() => {
    if (!ringing) {
      return;
    }
    const startedAt = Date.now();
    const ring = () => {
      if (Date.now() - startedAt > RING_FOR) {
        return;
      }
      if (audio) {
        void audio.resume();
        beep(audio);
      }
      navigator.vibrate?.([200, 100, 200]);
    };
    ring();
    const handle = window.setInterval(ring, 1500);
    return () => {
      window.clearInterval(handle);
      navigator.vibrate?.(0);
    };
  }, [ringing]);
};
