/** "850", "2.4K". */
export const shortCount = (count: number): string =>
  count.toLocaleString("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  });

/** "1 recipe", "1,204 recipes". */
export const countOf = (count: number, one: string, many = `${one}s`): string =>
  `${count.toLocaleString("en")} ${count === 1 ? one : many}`;
