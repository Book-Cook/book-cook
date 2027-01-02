import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";
import type { Session } from "next-auth";

import { deleteUser } from "src/server/accounts";
import { deletePhotos } from "src/server/photos";
import { refreshPublicPages } from "src/server/publicPages";
import { getDb } from "src/utils/db";
import { authOptions } from "../auth/[...nextauth]";

type ResponseData = { message: string };

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ResponseData>,
) {
  if (req.method !== "DELETE") {
    res.setHeader("Allow", ["DELETE"]);
    return res.status(405).json({ message: "Method not allowed" });
  }

  const session: Session | null = await getServerSession(req, res, authOptions);

  if (!session?.user?.id) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  try {
    const shared = await deleteUser(session.user.id);

    // The account is gone either way, so a storage failure only leaves files.
    await deletePhotos(await getDb(), session.user.id).catch((error) =>
      console.error("Failed to delete a closed account's photos:", error),
    );
    await refreshPublicPages(res, shared);

    // Sign out the user (client-side will need to handle this)
    res.status(200).json({ message: "Account deleted successfully" });
  } catch (error) {
    console.error("Failed to delete account:", error);
    res.status(500).json({ message: "Failed to delete account" });
  }
}
