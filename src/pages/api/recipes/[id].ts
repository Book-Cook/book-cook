import { ObjectId } from "mongodb";
import type { NextApiRequest, NextApiResponse } from "next";
import type { Session } from "next-auth";
import { getServerSession } from "next-auth";
import { z } from "zod";

import type { Recipe } from "src/clientToServer";
import { isChangedCopy } from "src/server/forks";
import { refreshPublicPage } from "src/server/publicPages";
import { SHAREABLE, shelve } from "src/server/shelves";
import { authOptions } from "../auth/[...nextauth]";

const putBodySchema = z.object({
  title: z.string().max(500).optional(),
  data: z.string().optional(),
  tags: z.array(z.string().max(200)).optional(),
  imageURL: z.string().max(2000).optional(),
  emoji: z.string().max(MAX_EMOJI_LENGTH).optional(),
  isPublic: z.boolean().optional(),
  hasLink: z.boolean().optional(),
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
  hasLink?: boolean;
  publishedAt?: Date;
  editedAt?: Date;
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
  // (only the owner or a user in the owner's sharedWith list can update it, and only the owner delete it)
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

  const readRecipe = async (id: string) => {
    const recipe = await recipesCollection.findOne(
      { _id: new ObjectId(id) },
      { projection: { shelf: 0 } },
    );

    if (!recipe) {
      res.status(404).json({ message: "Recipe not found" });
      return undefined;
    }

    // The owner, and those they share their recipes with, can change it.
    let canEdit = isOwnedByViewer(recipe.owner);
    if (!canEdit && session?.user?.email && recipe.owner) {
      const ownerUser = await db.collection("users").findOne({
        _id: new ObjectId(recipe.owner),
        sharedWithUsers: session.user.email,
      });
      canEdit = Boolean(ownerUser);
    }
    if (canEdit) {
      const { copiedFrom, data } = recipe;
      return {
        ...recipe,
        canEdit,
        ...(copiedFrom && {
          isChanged: await isChangedCopy(db, { copiedFrom, data }),
        }),
      };
    }

    // Anyone else reads it in Community, and learns no more than that here.
    if (recipe.isPublic === true && recipe.hidden !== true) {
      const { _id, title, data, emoji, imageURL, createdAt } = recipe;
      return {
        _id,
        title,
        data,
        emoji,
        imageURL,
        createdAt,
        tags: [],
        canEdit,
      };
    }

    res.status(403).json({ message: "Not authorized to view this recipe" });
    return undefined;
  };

  if (req.method === "GET") {
    // Get a certain recipe
    try {
      // Find the recipe with the given ID
      const recipe = await readRecipe(id);
      if (recipe === undefined) {
        return;
      }

      res.status(200).json(withDishEmoji(recipe));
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

      const { title, data, tags, imageURL, emoji, isPublic, hasLink } =
        parsed.data;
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
      if ((title ?? data ?? imageURL) !== undefined) {
        setFields.editedAt = new Date();
      }
      if (hasLink !== undefined) {
        setFields.hasLink = hasLink;
      }
      if (isPublic !== undefined) {
        setFields.isPublic = isPublic;
        if (isPublic) {
          setFields.publishedAt = new Date();
        } else {
          // Nobody else sees it from now on, whatever links are out there.
          setFields.hasLink = false;
        }
      }

      const hasOther = Object.keys(setFields).length > 0;
      if (!hasOther && !tags) {
        return res.status(400).json({ message: "Nothing to update." });
      }

      // Community files it again, from the new words.
      const isRefiled = (title ?? data ?? tags ?? isPublic) !== undefined;
      const save = async (
        filter: object,
        fields: UpdateFields = setFields,
      ): Promise<boolean> => {
        const before = await recipesCollection.findOneAndUpdate(
          { _id: new ObjectId(id), ...filter },
          {
            $set: fields,
            ...(isRefiled && { $unset: { shelf: "" as const } }),
          },
          { projection: { owner: 1, tags: 1, isPublic: 1, hasLink: 1 } },
        );
        if (!before) {
          return false;
        }
        // The save itself is done; these must not make it look failed.
        await Promise.all([
          isRefiled &&
            (isPublic ?? before.isPublic) &&
            shelve(db, new ObjectId(id)),
          [isPublic, hasLink, before.isPublic, before.hasLink].includes(true) &&
            refreshPublicPage(res, id),
          // Its cook wants no tags on it, so it is not given any again.
          fields.tags?.length === 0 &&
            before.tags?.length > 0 &&
            recipesCollection.updateOne(
              { _id: new ObjectId(id) },
              { $set: { autoTagged: true } },
            ),
        ]).catch((error) =>
          console.error("Failed to file an edited recipe:", error),
        );
        return true;
      };

      // Nearly every save is the owner's: check and write in one trip.
      if (session?.user?.id) {
        const own = {
          owner: session.user.id,
          ...((isPublic ?? hasLink) && SHAREABLE),
        };
        if (isPublic) {
          const copy = await recipesCollection.findOne(
            { _id: new ObjectId(id), ...own, copiedFrom: { $exists: true } },
            { projection: { copiedFrom: 1, data: 1 } },
          );
          if (
            copy &&
            !(await isChangedCopy(db, {
              copiedFrom: copy.copiedFrom,
              data: data ?? copy.data,
            }))
          ) {
            return res
              .status(403)
              .json({ message: "Change this recipe to publish your version" });
          }
        }
        // Tags are the owner's: from anyone else, the rest is saved without
        // them.
        const isSaved =
          tags !== undefined && (await save(own, { ...setFields, tags }));
        if (isSaved || (hasOther && (await save(own)))) {
          return res
            .status(200)
            .json({ message: "Recipe updated successfully" });
        }
      }

      const recipe = await canUpdateOrDelete(id);
      if (recipe === undefined) {
        return;
      }

      if (
        (isPublic ?? hasLink) !== undefined &&
        !isOwnedByViewer(recipe.owner)
      ) {
        return res
          .status(403)
          .json({ message: "Only the owner can change who sees this recipe" });
      }

      if (isPublic ?? hasLink) {
        return res
          .status(403)
          .json({ message: "Only your own recipes can be shared" });
      }

      if (!hasOther) {
        return res
          .status(403)
          .json({ message: "Only its owner can change a recipe's tags" });
      }

      if (await save({})) {
        res.status(200).json({ message: "Recipe updated successfully" });
      } else {
        res.status(404).json({ message: "Recipe not found" });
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
      if (!isOwnedByViewer(recipe.owner)) {
        return res
          .status(403)
          .json({ message: "Only its owner can delete this recipe" });
      }

      const result = await recipesCollection.deleteOne({
        _id: new ObjectId(id),
      });

      if (result.deletedCount === 0) {
        res.status(404).json({ message: "Recipe not found." });
        return;
      }

      if (recipe.isPublic || recipe.hasLink) {
        await refreshPublicPage(res, id);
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
