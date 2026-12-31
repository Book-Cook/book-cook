/** How long until a view or an add counts for half as much. */
const HALF_LIFE_MS = 3 * 24 * 60 * 60 * 1000;
/** Kept as whole numbers, for a page's cursor. */
const SCALE = 1e6;

/** What each kind of attention is worth, in views. */
export const WORTH = { view: 1, loved: 3, add: 4 } as const;

const halvesAt = (time: number): number => time / HALF_LIFE_MS;

/**
 * Attention that fades: the log of all of it, each part worth half as much
 * every three days it is old. Written so, a stored number stays right in order
 * against the others without ever being worked out again.
 */
export const trendAt = (time: number, worth = 1): number =>
  Math.round((halvesAt(time) + Math.log2(worth)) * SCALE);

/** A tag is trending once this many people looked at it lately. */
export const FANS_TO_TREND = 3;
export const FAN_FOR_MS = 14 * 24 * 60 * 60 * 1000;

/** For an update: the stored trend with this much more attention, now. */
export const raisedTrend = (worth: number, now = Date.now()) => {
  const halves = halvesAt(now);
  return {
    $round: {
      $multiply: [
        SCALE,
        {
          $add: [
            halves,
            {
              $log: [
                {
                  $add: [
                    worth,
                    {
                      $pow: [
                        2,
                        {
                          $subtract: [
                            { $divide: [{ $ifNull: ["$trend", 0] }, SCALE] },
                            halves,
                          ],
                        },
                      ],
                    },
                  ],
                },
                2,
              ],
            },
          ],
        },
      ],
    },
  };
};
