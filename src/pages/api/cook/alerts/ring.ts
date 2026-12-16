import type { NextApiRequest, NextApiResponse } from "next";

import { alertSchema, ring, verifyRing } from "../../../../server/cookAlerts";

// The signature covers the exact bytes QStash sent, so read them unparsed.
export const config = { api: { bodyParser: false } };

const readBody = async (req: NextApiRequest) => {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString("utf8");
};

/** Called by QStash when a cook timer is due; rings the cook's phone. */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).end();
  }
  const signature = req.headers["upstash-signature"];
  const body = await readBody(req);
  if (typeof signature !== "string" || !(await verifyRing(signature, body))) {
    return res.status(401).end();
  }

  let json: unknown = null;
  try {
    json = JSON.parse(body);
  } catch {
    // Falls through to the schema check below.
  }
  const alert = alertSchema.safeParse(json);
  if (!alert.success) {
    // Retrying a malformed message would never help.
    return res.status(200).end();
  }

  try {
    await ring(alert.data);
    return res.status(200).end();
  } catch (error) {
    console.error("[cook alerts] push failed", error);
    // A non-2xx makes QStash retry.
    return res.status(502).end();
  }
}
