import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CaretLeftIcon,
  ListBulletsIcon,
  TimerIcon,
  XIcon,
} from "@phosphor-icons/react";
import * as DialogPrimitive from "@radix-ui/react-dialog";

import styles from "./CookMode.module.css";
import { IngredientList, IngredientRow } from "./IngredientList";
import { partAt, readCookRecipe } from "./recipe/readCookRecipe";
import type { CookRecipe, CookStep, StepPart } from "./recipe/readCookRecipe";
import { primeAlerts, useTimerAlerts } from "./timerAlerts";
import { TimerDock } from "./TimerDock";
import {
  formatClock,
  isRinging,
  primeAlarm,
  timeLeft,
  useAlarm,
  useNow,
} from "./timers";
import { signatureOf, useCookSession } from "./useCookSession";
import type { CookTimer } from "./useCookSession";
import { useWakeLock } from "./useWakeLock";
import { formatScale, ScaleControl } from "../ScaleControl/ScaleControl";

export type CookModeProps = {
  /** Keys the saved progress; a recipe's progress is kept per recipe. */
  recipeId: string;
  title: string;
  emoji: string;
  markdown: string;
  /** The size to start at, such as the one a meal was planned at. */
  initialScale?: number;
  onClose: () => void;
};

/** A horizontal swipe, not a scroll or a tap, turns the page. */
const SWIPE_DISTANCE = 56;

const useSwipe = (onSwipe: (direction: 1 | -1) => void) => {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onPointerDown: (event: React.PointerEvent) => {
      start.current =
        event.pointerType === "mouse"
          ? null
          : { x: event.clientX, y: event.clientY };
    },
    onPointerUp: (event: React.PointerEvent) => {
      const from = start.current;
      start.current = null;
      if (!from) {
        return;
      }
      const dx = event.clientX - from.x;
      const dy = event.clientY - from.y;
      if (Math.abs(dx) >= SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy) * 1.5) {
        onSwipe(dx < 0 ? 1 : -1);
      }
    },
    onPointerCancel: () => {
      start.current = null;
    },
  };
};

const minutesLabel = (seconds: number) =>
  seconds >= 3600
    ? `${Math.round((seconds / 3600) * 10) / 10} hr`
    : seconds < 60
      ? `${seconds} sec`
      : `${Math.round(seconds / 60)} min`;

type StepTextProps = {
  parts: StepPart[];
  step: number;
  /** Where this text starts within the step, so each time has its own timer. */
  start?: number;
  scale: number;
  timers: CookTimer[];
  now: number;
  onStartTimer: (part: Extract<StepPart, { kind: "time" }>, at: number) => void;
};

const timerId = (step: number, at: number) => `${step}:${at}`;

/** A step at the size being made, with each time turned into a timer to tap. */
const StepText = ({
  parts,
  step,
  start = 0,
  scale,
  timers,
  now,
  onStartTimer,
}: StepTextProps) => {
  let at = start;
  return (
    <>
      {parts.map((part, index) => {
        // Offsets name timers, so they follow the text as written.
        const offset = at;
        at += part.text.length;
        if (part.kind === "ingredient") {
          return (
            <span key={index} className={styles.mention}>
              {partAt(part, scale)}
            </span>
          );
        }
        if (part.kind !== "time") {
          return <span key={index}>{partAt(part, scale)}</span>;
        }
        const timer = timers.find(({ id }) => id === timerId(step, offset));
        return (
          <button
            key={index}
            type="button"
            className={styles.timeChip}
            data-running={Boolean(timer)}
            onClick={() => onStartTimer(part, offset)}
            aria-label={
              timer
                ? `Timer running, ${formatClock(timeLeft(timer, now))} left`
                : `Start a ${minutesLabel(part.duration.seconds)} timer`
            }
          >
            <TimerIcon size={18} weight="bold" aria-hidden="true" />
            {timer && !isRinging(timer, now)
              ? formatClock(timeLeft(timer, now))
              : part.text}
          </button>
        );
      })}
    </>
  );
};

/** Offsets of a step's sub-points, counted on from the end of its own text. */
const detailStarts = ({ text, details }: CookStep): number[] => {
  let at = text.length;
  return details.map((detail) => {
    const start = at;
    at += detail.length;
    return start;
  });
};

/** Amounts that stay the same at any size, such as "40g" balls. */
const fixedAmountsIn = ({ parts, detailParts }: CookStep): string[] => [
  ...new Set(
    [parts, ...detailParts]
      .flat()
      .flatMap((part) =>
        (part.kind === "amount" && part.fixed) ||
        (part.kind === "ingredient" && part.counted === false)
          ? [part.text]
          : [],
      ),
  ),
];

const stepsUsing = (recipe: CookRecipe) => {
  const uses = new Map<number, number[]>();
  recipe.steps.forEach((step, index) => {
    for (const ingredient of step.ingredients) {
      uses.set(ingredient, [...(uses.get(ingredient) ?? []), index + 1]);
    }
  });
  return uses;
};

const otherSteps = (steps: number[] | undefined, current: number) => {
  const others = (steps ?? []).filter((step) => step !== current);
  if (others.length === 0) {
    return undefined;
  }
  // The listed amount is the recipe total, not this step's share.
  return `Total · also step ${others.join(", ")}`;
};

export const CookMode = ({
  recipeId,
  title,
  emoji,
  markdown,
  initialScale = 1,
  onClose,
}: CookModeProps) => {
  const recipe = useMemo(() => readCookRecipe(markdown), [markdown]);
  const signature = useMemo(
    () =>
      signatureOf([
        ...recipe.ingredients.map(({ text }) => text),
        ...recipe.steps.flatMap(({ text, details }) => [text, ...details]),
      ]),
    [recipe],
  );
  const { session, update, clear, resumed } = useCookSession(
    recipeId,
    signature,
    initialScale,
  );
  useWakeLock();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [showResumed, setShowResumed] = useState(resumed);
  const bodyRef = useRef<HTMLDivElement>(null);

  const stepCount = recipe.steps.length;
  const firstPage = recipe.ingredients.length > 0 ? 0 : 1;
  const lastPage = stepCount + 1;
  const page = Math.min(Math.max(session.page, firstPage), lastPage);
  const step: CookStep | undefined = recipe.steps[page - 1];
  const uses = useMemo(() => stepsUsing(recipe), [recipe]);

  const anyRunning = session.timers.some(({ endsAt }) => endsAt !== null);
  const now = useNow(anyRunning);
  useAlarm(session.timers.some((timer) => isRinging(timer, now)));
  useTimerAlerts({ recipeId, title, timers: session.timers });

  const goTo = useCallback(
    (next: number) => {
      const target = Math.min(Math.max(next, firstPage), lastPage);
      if (target === page) {
        return;
      }
      setDirection(target > page ? 1 : -1);
      setShowResumed(false);
      update(() => ({ page: target }));
    },
    [firstPage, lastPage, page, update],
  );

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [page]);

  const finish = () => {
    clear();
    onClose();
  };

  const toggleChecked = (index: number) =>
    update(({ checked }) => ({
      checked: checked.includes(index)
        ? checked.filter((item) => item !== index)
        : [...checked, index],
    }));

  const startTimer = (
    part: Extract<StepPart, { kind: "time" }>,
    at: number,
  ) => {
    primeAlarm();
    primeAlerts();
    const id = timerId(page, at);
    if (session.timers.some((timer) => timer.id === id)) {
      return;
    }
    const ms = part.duration.seconds * 1000;
    update(({ timers }) => ({
      timers: [
        ...timers,
        {
          id,
          step: page,
          label: part.text,
          seconds: part.duration.seconds,
          endsAt: Date.now() + ms,
          remaining: ms,
        },
      ],
    }));
  };

  const toggleTimer = (id: string) => {
    if (session.timers.some((timer) => timer.id === id && !timer.endsAt)) {
      primeAlerts();
    }
    update(({ timers }) => ({
      timers: timers.map((timer) => {
        if (timer.id !== id) {
          return timer;
        }
        const current = Date.now();
        return timer.endsAt === null
          ? { ...timer, endsAt: current + timer.remaining }
          : { ...timer, endsAt: null, remaining: timer.endsAt - current };
      }),
    }));
  };

  const removeTimer = (id: string) =>
    update(({ timers }) => ({
      timers: timers.filter((timer) => timer.id !== id),
    }));

  const swipe = useSwipe((delta) => goTo(page + delta));

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (sheetOpen || event.altKey || event.metaKey || event.ctrlKey) {
      return;
    }
    if (event.key === "ArrowRight") {
      goTo(page + 1);
    } else if (event.key === "ArrowLeft") {
      goTo(page - 1);
    }
  };

  const heading =
    page === 0
      ? "Ingredients"
      : page === lastPage
        ? "Done"
        : `Step ${page} of ${stepCount}`;
  const nextLabel =
    page === 0 ? "Start cooking" : page >= stepCount ? "Finish" : "Next step";
  const nextStep = recipe.steps[page];
  const fixedAmounts = step ? fixedAmountsIn(step) : [];

  return (
    <DialogPrimitive.Root
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          className={styles.root}
          aria-describedby={undefined}
          onKeyDown={onKeyDown}
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          <header className={styles.header}>
            <DialogPrimitive.Close
              className={styles.iconButton}
              aria-label="Exit cook mode"
            >
              <XIcon size={20} />
            </DialogPrimitive.Close>
            <div className={styles.heading}>
              <DialogPrimitive.Title className={styles.title}>
                <span aria-hidden="true">{emoji}</span> {title || "Untitled"}
              </DialogPrimitive.Title>
              <span className={styles.position} aria-live="polite">
                {stepCount > 0 ? heading : ""}
              </span>
            </div>
            {recipe.ingredients.length > 0 ? (
              <button
                type="button"
                className={styles.iconButton}
                aria-label="All ingredients"
                onClick={() => setSheetOpen(true)}
              >
                <ListBulletsIcon size={20} />
              </button>
            ) : (
              <span className={styles.iconButton} aria-hidden="true" />
            )}
          </header>
          {stepCount > 0 && (
            <div
              className={styles.progress}
              role="progressbar"
              aria-label="Progress"
              aria-valuemin={0}
              aria-valuemax={stepCount}
              aria-valuenow={Math.min(page, stepCount)}
            >
              <span
                style={{
                  transform: `scaleX(${Math.min(page, stepCount) / stepCount})`,
                }}
              />
            </div>
          )}

          <div ref={bodyRef} className={styles.body} {...swipe}>
            {stepCount === 0 ? (
              <div className={styles.empty}>
                <p className={styles.emptyTitle}>No steps to cook yet</p>
                <p className={styles.emptyText}>
                  Add a numbered list under a Steps heading and each step will
                  show here, one at a time.
                </p>
              </div>
            ) : (
              <div
                key={page}
                className={styles.page}
                data-direction={direction}
              >
                {showResumed && page > 0 && (
                  <div className={styles.resumed}>
                    <span>Resumed</span>
                    <button
                      type="button"
                      onClick={() => {
                        clear();
                        setShowResumed(false);
                      }}
                    >
                      Start over
                    </button>
                  </div>
                )}

                {page === 0 && (
                  <>
                    <div className={styles.prepHeader}>
                      <ScaleControl
                        scale={session.scale}
                        onChange={(scale) => update(() => ({ scale }))}
                      />
                    </div>
                    <IngredientList
                      ingredients={recipe.ingredients}
                      scale={session.scale}
                      checked={session.checked}
                      onToggle={toggleChecked}
                    />
                  </>
                )}

                {step && (
                  <>
                    {step.group && <p className={styles.group}>{step.group}</p>}
                    {step.title && (
                      <h2 className={styles.stepTitle}>{step.title}</h2>
                    )}
                    <p className={styles.stepText}>
                      <StepText
                        parts={step.parts}
                        step={page}
                        scale={session.scale}
                        timers={session.timers}
                        now={now}
                        onStartTimer={startTimer}
                      />
                    </p>
                    {step.details.length > 0 && (
                      <ul className={styles.details}>
                        {step.detailParts.map((parts, index) => (
                          <li key={index}>
                            <StepText
                              parts={parts}
                              step={page}
                              start={detailStarts(step)[index]}
                              scale={session.scale}
                              timers={session.timers}
                              now={now}
                              onStartTimer={startTimer}
                            />
                          </li>
                        ))}
                      </ul>
                    )}
                    {session.scale !== 1 && fixedAmounts.length > 0 && (
                      <p className={styles.unscaled}>
                        Left as written: {fixedAmounts.join(", ")}
                      </p>
                    )}
                    {step.ingredients.length > 0 && (
                      <section className={styles.stepIngredients}>
                        <h2 className={styles.sectionLabel}>
                          For this step
                          {session.scale !== 1 && (
                            <span className={styles.scaled}>
                              {`${formatScale(session.scale)} amounts`}
                            </span>
                          )}
                        </h2>
                        <ul className={styles.ingredients}>
                          {step.ingredients.map((index) => (
                            <IngredientRow
                              key={index}
                              ingredient={recipe.ingredients[index]}
                              scale={session.scale}
                              checked={session.checked.includes(index)}
                              onToggle={() => toggleChecked(index)}
                              note={otherSteps(uses.get(index), page)}
                            />
                          ))}
                        </ul>
                      </section>
                    )}
                    <div className={styles.next}>
                      <span className={styles.sectionLabel}>Next</span>
                      <p className={styles.nextText}>
                        {nextStep
                          ? (nextStep.title ??
                            nextStep.parts
                              .map((part) => partAt(part, session.scale))
                              .join(""))
                          : "That's the last step."}
                      </p>
                    </div>
                  </>
                )}

                {page === lastPage && (
                  <div className={styles.done}>
                    <span className={styles.doneEmoji} aria-hidden="true">
                      {emoji}
                    </span>
                    <p className={styles.doneTitle}>Enjoy your meal</p>
                    {recipe.notes.map((note) => (
                      <section key={note.heading} className={styles.note}>
                        <h2 className={styles.sectionLabel}>{note.heading}</h2>
                        <ul className={styles.details}>
                          {note.lines.map((line, index) => (
                            <li key={index}>{line}</li>
                          ))}
                        </ul>
                      </section>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <TimerDock
            timers={session.timers}
            now={now}
            onShowStep={goTo}
            onToggle={toggleTimer}
            onRemove={removeTimer}
          />

          <footer className={styles.footer}>
            {stepCount === 0 ? (
              <button
                type="button"
                className={styles.primary}
                onClick={onClose}
              >
                Back to recipe
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className={styles.back}
                  onClick={() => goTo(page - 1)}
                  disabled={page <= firstPage}
                  aria-label="Previous step"
                >
                  <CaretLeftIcon size={22} weight="bold" />
                </button>
                <button
                  type="button"
                  className={styles.primary}
                  onClick={() =>
                    page === lastPage ? finish() : goTo(page + 1)
                  }
                >
                  {page === lastPage ? "Finish" : nextLabel}
                </button>
              </>
            )}
          </footer>

          <DialogPrimitive.Root open={sheetOpen} onOpenChange={setSheetOpen}>
            <DialogPrimitive.Portal>
              <DialogPrimitive.Overlay className={styles.sheetOverlay} />
              <DialogPrimitive.Content
                className={styles.sheet}
                aria-describedby={undefined}
              >
                <div className={styles.sheetHeader}>
                  <DialogPrimitive.Title className={styles.sheetTitle}>
                    Ingredients
                  </DialogPrimitive.Title>
                  <ScaleControl
                    scale={session.scale}
                    onChange={(scale) => update(() => ({ scale }))}
                  />
                </div>
                <div className={styles.sheetBody}>
                  <IngredientList
                    ingredients={recipe.ingredients}
                    scale={session.scale}
                    checked={session.checked}
                    onToggle={toggleChecked}
                  />
                </div>
                <DialogPrimitive.Close className={styles.sheetClose}>
                  Done
                </DialogPrimitive.Close>
              </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
          </DialogPrimitive.Root>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};
