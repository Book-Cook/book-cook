import { useEffect, useRef, useState } from "react";
import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react";

import styles from "./RecipeShelf.module.css";
import { SectionHeader } from "../SectionHeader/SectionHeader";

/**
 * A titled row that scrolls sideways: by hand on a touch screen, by the arrows
 * where there is a mouse.
 */
export const ShelfRow = ({
  name,
  moreHref,
  children,
}: {
  name: string;
  moreHref?: string;
  children: React.ReactNode;
}) => {
  const rowRef = useRef<HTMLDivElement>(null);
  const [ends, setEnds] = useState({ isStart: true, isEnd: true });

  const measure = (): void => {
    const row = rowRef.current;
    if (!row) {
      return;
    }
    const isStart = row.scrollLeft < 8;
    const isEnd = row.scrollLeft + row.clientWidth > row.scrollWidth - 8;
    setEnds((old) =>
      old.isStart === isStart && old.isEnd === isEnd ? old : { isStart, isEnd },
    );
  };
  useEffect(() => {
    const row = rowRef.current;
    if (!row) {
      return;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    return () => observer.disconnect();
  }, []);

  const turn = (direction: 1 | -1): void => {
    const row = rowRef.current;
    row?.scrollBy({ left: direction * row.clientWidth, behavior: "smooth" });
  };

  return (
    <section className={styles.shelf} aria-label={name}>
      <SectionHeader name={name} moreHref={moreHref}>
        {!(ends.isStart && ends.isEnd) && (
          <div className={styles.arrows}>
            <button
              type="button"
              className={styles.arrow}
              aria-label={`Back in ${name}`}
              disabled={ends.isStart}
              onClick={() => turn(-1)}
            >
              <CaretLeftIcon size={16} weight="bold" />
            </button>
            <button
              type="button"
              className={styles.arrow}
              aria-label={`Forward in ${name}`}
              disabled={ends.isEnd}
              onClick={() => turn(1)}
            >
              <CaretRightIcon size={16} weight="bold" />
            </button>
          </div>
        )}
      </SectionHeader>
      <div ref={rowRef} className={styles.row} onScroll={measure}>
        {children}
      </div>
    </section>
  );
};
