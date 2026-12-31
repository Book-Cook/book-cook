import type { NextApiRequest, NextApiResponse } from "next";

import { getDb } from "src/utils/db";

/** Answers 200 while the site and its database work, for the uptime check. */
export default async function handler(
  _req: NextApiRequest,
  res: NextApiResponse,
): Promise<void> {
  res.setHeader("Cache-Control", "no-store");
  try {
    const db = await getDb();
    await db.command({ ping: 1 }, { timeoutMS: 8000 });
    res.status(200).json({ ok: true });
  } catch {
    res.status(503).json({ ok: false });
  }
}
