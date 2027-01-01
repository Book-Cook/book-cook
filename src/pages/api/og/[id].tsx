import type { NextApiRequest, NextApiResponse } from "next";
import { ImageResponse } from "next/og";

import { readShared } from "src/server/community";
import { getDb } from "src/utils/db";

/** The preview picture for a shared recipe that has no photo. */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  const { id } = req.query;
  const recipe =
    typeof id === "string" && /^[a-f\d]{24}$/.test(id)
      ? await readShared(await getDb(), id)
      : null;
  if (!recipe) {
    return res.status(404).end();
  }
  const image = new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        padding: 72,
        background: "#ffffff",
        color: "#111113",
      }}
    >
      <div style={{ display: "flex", fontSize: 150 }}>
        {recipe.emoji || "🍲"}
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: 76, lineHeight: 1.15 }}>
          {recipe.title.length > 70
            ? `${recipe.title.slice(0, 69)}…`
            : recipe.title}
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 24,
            fontSize: 34,
            color: "#60646c",
          }}
        >
          {recipe.creatorName
            ? `${recipe.creatorName} · Book Cook`
            : "Book Cook"}
        </div>
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
  const body = Buffer.from(await image.arrayBuffer());
  res.setHeader("Content-Type", "image/png");
  // Short, as a recipe that is no longer shared must not stay visible.
  res.setHeader("Cache-Control", "public, max-age=300, s-maxage=300");
  return res.status(200).send(body);
}
