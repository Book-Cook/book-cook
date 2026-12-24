import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";
import { z } from "zod";

import {
  MAX_DELAY_SECONDS,
  alertSchema,
  cancelAlert,
  isCookAlertsConfigured,
  scheduleAlert,
} from "../../../../server/cookAlerts";
import { isRateLimited } from "../../../../server/rateLimit";
import { authOptions } from "../../auth/[...nextauth]";

const scheduleSchema = alertSchema.extend({
  delaySeconds: z.number().int().min(1).max(MAX_DELAY_SECONDS),
});

/**
 * POST schedules a lock-screen alert for a cook timer and returns its id;
 * DELETE ?id= cancels one (pause, reset or dismiss).
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<{ id: string } | { message: string }>,
) {
  if (req.method !== "POST" && req.method !== "DELETE") {
    res.setHeader("Allow", ["POST", "DELETE"]);
    return res
      .status(405)
      .json({ message: `Method ${req.method} not allowed` });
  }
  if (!isCookAlertsConfigured()) {
    return res.status(503).json({ message: "Timer alerts are not set up." });
  }
  const session = await getServerSession(req, res, authOptions);
  if (!session?.user?.id) {
    return res.status(401).json({ message: "Sign in to use timer alerts." });
  }

  try {
    if (req.method === "DELETE") {
      const id = typeof req.query.id === "string" ? req.query.id : "";
      if (!id || id.length > 200) {
        return res.status(400).json({ message: "Missing alert id." });
      }
      await cancelAlert(id);
      return res.status(204).end();
    }

    const parsed = scheduleSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Invalid timer alert." });
    }
    if (await isRateLimited("alert", session.user.id)) {
      return res.status(429).json({ message: "Too many timer alerts." });
    }
    const { delaySeconds, ...alert } = parsed.data;
    const id = await scheduleAlert(alert, delaySeconds);
    return res.status(201).json({ id });
  } catch (error) {
    console.error("[cook alerts] failed", error);
    return res.status(502).json({ message: "Couldn't set the timer alert." });
  }
}
