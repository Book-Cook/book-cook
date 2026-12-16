import { PauseIcon, PlayIcon, XIcon } from "@phosphor-icons/react";

import styles from "./CookMode.module.css";
import { formatClock, isRinging, timeLeft } from "./timers";
import type { CookTimer } from "./useCookSession";

type TimerDockProps = {
  timers: CookTimer[];
  now: number;
  onShowStep: (step: number) => void;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
};

/** Every timer stays in view whichever step is showing. */
export const TimerDock = ({
  timers,
  now,
  onShowStep,
  onToggle,
  onRemove,
}: TimerDockProps) => {
  if (timers.length === 0) {
    return null;
  }
  return (
    <ul className={styles.dock} aria-label="Timers">
      {timers.map((timer) => {
        const ringing = isRinging(timer, now);
        const paused = timer.endsAt === null;
        return (
          <li
            key={timer.id}
            className={styles.timer}
            data-ringing={ringing}
            data-paused={paused}
          >
            <button
              type="button"
              className={styles.timerLabel}
              onClick={() => onShowStep(timer.step)}
              aria-label={`Show step ${timer.step}`}
            >
              <span className={styles.timerStep}>Step {timer.step}</span>
              <span className={styles.timerClock} role="timer">
                {ringing ? "Done" : formatClock(timeLeft(timer, now))}
              </span>
            </button>
            {ringing ? (
              <button
                type="button"
                className={styles.timerDismiss}
                onClick={() => onRemove(timer.id)}
              >
                Dismiss
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className={styles.timerAction}
                  onClick={() => onToggle(timer.id)}
                  aria-label={paused ? "Resume timer" : "Pause timer"}
                >
                  {paused ? (
                    <PlayIcon size={16} weight="fill" />
                  ) : (
                    <PauseIcon size={16} weight="fill" />
                  )}
                </button>
                <button
                  type="button"
                  className={styles.timerAction}
                  onClick={() => onRemove(timer.id)}
                  aria-label="Cancel timer"
                >
                  <XIcon size={16} />
                </button>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
};
