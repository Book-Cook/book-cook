import { ObjectId } from "mongodb";
import type { NextApiRequest, NextApiResponse } from "next";
import type { Session } from "next-auth";
import { getServerSession } from "next-auth";
import { z } from "zod";

import type { Recipe } from "src/clientToServer";
import { authOptions } from "../auth/[...nextauth]";

const putBodySchema = z.object({
  title: z.string().max(500).optional(),
  data: z.string().optional(),
  tags: z.array(z.string().max(200)).optional(),
  imageURL: z.string().max(2000).optional(),
  emoji: z.string().max(MAX_EMOJI_LENGTH).optional(),
  isPublic: z.boolean().optional(),
});

import { getDb } from "../../../utils/db";
import { MAX_EMOJI_LENGTH, withDishEmoji } from "../../../utils/recipeEmoji";

type UpdateFields = {
  title?: string;
  data?: string;
  tags?: string[];
  imageURL?: string;
  emoji?: string;
  isPublic?: boolean;
};

type ResponseData =
  { message?: string; error?: string; recipeId?: string } | Recipe;

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ResponseData>,
) {
  if (req.method !== "GET" && req.method !== "PUT" && req.method !== "DELETE") {
    res.setHeader("Allow", ["GET", "PUT", "DELETE"]);
    return res
      .status(405)
      .json({ message: `Method ${req.method} not allowed` });
  }

  const session: Session | null = await getServerSession(req, res, authOptions);
  const db = await getDb();
  const recipesCollection = db.collection("recipes");
  const { id } = req.query as { id: string }; // Extract the recipe ID from the query parameters

  if (typeof id !== "string") {
    res.status(400).json({ message: "Invalid recipe ID" });
    return;
  }

  if (!ObjectId.isValid(id)) {
    res.status(400).json({ message: "Invalid ID format" });
    return;
  }

  // A recipe without an owner must not match a visitor without a session.
  const isOwnedByViewer = (owner: unknown): boolean =>
    Boolean(owner) && owner === session?.user?.id;

  // Check if the user can update the recipe
  // (only the owner or a user in the owner's sharedWith list can update or delete)
  const canUpdateOrDelete = async (id: string) => {
    const recipe = await recipesCollection.findOne({ _id: new ObjectId(id) });

    if (!recipe) {
      res.status(404).json({ message: "Recipe not found" });
      return undefined;
    }

    // Case 1: User is the recipe owner
    const isOwner = isOwnedByViewer(recipe.owner);

    // Case 2: Recipe owner has shared with the current user via sharedWithUsers
    let isSharedViaOwner = false;
    if (session?.user?.email && recipe.owner) {
      const ownerUser = await db.collection("users").findOne({
        _id: new ObjectId(recipe.owner),
        sharedWithUsers: session.user.email,
      });

      isSharedViaOwner = Boolean(ownerUser);
    }

    // If neither condition is met, user is not authorized
    if (!isOwner && !isSharedViaOwner) {
      res.status(403).json({ message: "Not authorized to update this recipe" });
      return undefined;
    }

    return recipe;
  };

  const isAuthorized = async (id: string) => {
    const recipe = await recipesCollection.findOne({ _id: new ObjectId(id) });

    if (!recipe) {
      res.status(404).json({ message: "Recipe not found" });
      return undefined;
    }

    // Check if the user is authorized to view:
    // 1. Recipe is public, OR
    // 2. User is the recipe owner, OR
    // 3. Recipe owner has shared with the current user via sharedWithUsers
    const isPublic = recipe.isPublic === true;
    const isOwner = isOwnedByViewer(recipe.owner);

    // Check if user is part of sharedWithUsers in the owner's profile
    let isSharedViaUser = false;
    if (!isPublic && !isOwner && session?.user?.email && recipe.owner) {
      // Find if the owner has shared with this user
      const ownerUser = await db.collection("users").findOne({
        _id: new ObjectId(recipe.owner),
        sharedWithUsers: session.user.email,
      });

      isSharedViaUser = Boolean(ownerUser);
    }

    if (!isPublic && !isOwner && !isSharedViaUser) {
      res.status(403).json({ message: "Not authorized to view this recipe" });
      return undefined;
    }

    return recipe;
  };

  if (req.method === "GET") {
    // Get a certain recipe
    try {
      // Find the recipe with the given ID
      const recipe = await isAuthorized(id);
      if (recipe === undefined) {
        return;
      }

      res.status(200).json(withDishEmoji(recipe) as unknown as Recipe);
    } catch (error) {
      console.error("Failed to retrieve recipe:", error);
      res.status(500).json({ error: "Failed to load recipe" });
    }
  } else if (req.method === "PUT") {
    // Update a specific recipe
    // Sharing, updating tags, and other fields
    try {
      const parsed = putBodySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid request body." });
      }

      const { title, data, tags, imageURL, emoji, isPublic } = parsed.data;
      const setFields: UpdateFields = {};

      // Empty text is a real edit: the cook cleared it.
      if (title !== undefined) {
        setFields.title = title;
      }
      if (data !== undefined) {
        setFields.data = data;
      }
      if (imageURL !== undefined) {
        setFields.imageURL = imageURL;
      }
      if (emoji) {
        setFields.emoji = emoji;
      }
      if (isPublic !== undefined) {
        setFields.isPublic = isPublic;
      }
      if (tags) {
        setFields.tags = tags;
      }

      if (Object.keys(setFields).length === 0) {
        return res.status(400).json({ message: "Nothing to update." });
      }

      // Nearly every save is the owner's: check and write in one trip.
      if (session?.user?.id) {
        const own = await recipesCollection.updateOne(
          { _id: new ObjectId(id), owner: session.user.id },
          { $set: setFields },
        );
        if (own.matchedCount > 0) {
          return res
            .status(200)
            .json({ message: "Recipe updated successfully" });
        }
      }

      const recipe = await canUpdateOrDelete(id);
      if (recipe === undefined) {
        return;
      }

      if (isPublic !== undefined && !isOwnedByViewer(recipe.owner)) {
        return res
          .status(403)
          .json({ message: "Only the owner can change who sees this recipe" });
      }

      const result = await recipesCollection.updateOne(
        { _id: new ObjectId(id) },
        { $set: setFields },
      );

      if (result.matchedCount === 0) {
        res.status(404).json({ message: "Recipe not found" });
      } else {
        res.status(200).json({ message: "Recipe updated successfully" });
      }
    } catch (error) {
      console.error("Failed to update recipe:", error);
      res.status(500).json({ message: "Internal Server Error" });
    }
  } else {
    // DELETE a recipe by ID
    try {
      const recipe = await canUpdateOrDelete(id);
      if (recipe === undefined) {
        return;
      }

      const result = await recipesCollection.deleteOne({
        _id: new ObjectId(id),
      });

      if (result.deletedCount === 0) {
        res.status(404).json({ message: "Recipe not found." });
        return;
      }

      res
        .status(200)
        .json({ message: "Recipe deleted successfully.", recipeId: id });
    } catch (error) {
      console.error("Failed to delete recipe:", error);
      res.status(500).json({ message: "Internal Server Error" });
    }
  }
}
