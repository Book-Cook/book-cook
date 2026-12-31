/** Longer than this, what is typed fits so few tags that they can be read. */
export const START_LENGTH = 12;

/** Without accents, capitals or punctuation, so that either way finds it. */
export const plainName = (name: string): string =>
  name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/**
 * All that may be typed to find a tag, from any of its words on: "beef st" and
 * "ste" for "beef stew". Stored with it, so finding one among millions reads
 * only those that fit.
 */
export const startsOf = (name: string): string[] => {
  const words = plainName(name).split(" ");
  const starts = words.flatMap((_word, index) => {
    const rest = words.slice(index).join(" ");
    return Array.from({ length: START_LENGTH - 1 }, (_, more) =>
      rest.slice(0, more + 2).trim(),
    );
  });
  return [...new Set(starts)].filter(({ length }) => length > 1);
};
