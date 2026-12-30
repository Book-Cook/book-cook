import type { DragEvent } from "react";
import { useSyncExternalStore } from "react";

type Dragged = { _id: string; title: string; emoji?: string };

let dragged: Dragged | undefined;
const listeners = new Set<() => void>();

const show = (next: Dragged | undefined): void => {
  dragged = next;
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** A small label under the pointer, as a whole card would hide the targets. */
const labelFor = ({ title, emoji }: Dragged): HTMLElement => {
  const label = document.createElement("div");
  label.textContent = `${emoji ?? ""} ${title || "Untitled Recipe"}`.trim();
  label.style.cssText =
    "position:fixed;top:-100px;left:0;max-width:240px;padding:8px 12px;" +
    "overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" +
    "border-radius:8px;background:var(--ui-TextPrimary);" +
    "color:var(--ui-PageBackground);font:500 14px var(--font-sans)";
  return label;
};

export const startRecipeDrag = (event: DragEvent, recipe: Dragged): void => {
  const label = labelFor(recipe);
  document.body.append(label);
  event.dataTransfer.setDragImage(label, 12, 18);
  event.dataTransfer.effectAllowed = "copyLink";
  const { _id, title, emoji } = recipe;
  // Chrome calls the drag off when the page changes as it starts.
  setTimeout(() => {
    label.remove();
    show({ _id, title, emoji });
  });
};

export const endRecipeDrag = (): void => show(undefined);

/** The recipe being dragged, if any. */
export const useDraggedRecipe = (): Dragged | undefined =>
  useSyncExternalStore(
    subscribe,
    () => dragged,
    () => undefined,
  );
