/**
 * Changes to a meal plan, applied the same way by the server when saving and
 * by the client when showing the change before the save lands.
 */

export type PlanOp<Item> =
  | { type: "add"; date: string; item: Item }
  | { type: "remove"; date: string; id: string }
  | {
      type: "update";
      date: string;
      id: string;
      scale?: number;
      note?: string;
    }
  | {
      type: "move";
      from: string;
      to: string;
      id: string;
      /** Its place among the day's other entries; the end when left out. */
      index?: number;
    };

type Entry = { id: string; scale?: number; note?: string };

export const datesOf = (op: PlanOp<unknown>): string[] =>
  op.type === "move" ? [op.from, op.to] : [op.date];

/** The days the change rewrites, each with its new list of entries. */
export const applyPlanOp = <Item extends Entry>(
  op: PlanOp<Item>,
  itemsOn: (date: string) => Item[],
): { date: string; items: Item[] }[] => {
  switch (op.type) {
    case "add": {
      const items = itemsOn(op.date).filter(({ id }) => id !== op.item.id);
      return [{ date: op.date, items: [...items, op.item] }];
    }
    case "remove":
      return [
        {
          date: op.date,
          items: itemsOn(op.date).filter(({ id }) => id !== op.id),
        },
      ];
    case "update":
      return [
        {
          date: op.date,
          items: itemsOn(op.date).map((item) => {
            if (item.id !== op.id) {
              return item;
            }
            const next = { ...item };
            if (op.scale !== undefined && "scale" in item) {
              next.scale = op.scale;
            }
            if (op.note !== undefined && "note" in item) {
              next.note = op.note;
            }
            return next;
          }),
        },
      ];
    case "move": {
      const item = itemsOn(op.from).find(({ id }) => id === op.id);
      if (!item) {
        return [];
      }
      const others = itemsOn(op.to).filter(({ id }) => id !== op.id);
      const index = op.index ?? others.length;
      const placed = [...others.slice(0, index), item, ...others.slice(index)];
      if (op.from === op.to) {
        return op.index === undefined ? [] : [{ date: op.to, items: placed }];
      }
      return [
        {
          date: op.from,
          items: itemsOn(op.from).filter(({ id }) => id !== op.id),
        },
        { date: op.to, items: placed },
      ];
    }
  }
};
