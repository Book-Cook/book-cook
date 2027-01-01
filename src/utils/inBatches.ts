/** Works through a long list a few at a time, in order. */
export const inBatches = async <T>(
  items: T[],
  size: number,
  run: (batch: T[], start: number) => Promise<unknown>,
): Promise<void> => {
  for (let start = 0; start < items.length; start += size) {
    await run(items.slice(start, start + size), start);
  }
};
