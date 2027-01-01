/** @jest-environment node */

import { type Db, ObjectId } from "mongodb";

import { duplicateRecipe } from "src/server/community";

it("duplicates privately, keeping the credit but not the popularity", async () => {
  const recipe = {
    _id: new ObjectId(),
    owner: "cook",
    isPublic: true,
    hasLink: true,
    title: "Chili",
    data: "2 cups beans",
    tags: ["dinner"],
    emoji: "🌶️",
    imageURL: "",
    sourceUrl: "https://example.com/chili",
    copiedFrom: { id: "a", name: "Sam", wording: "w" },
    views: 9,
    trend: 3,
    stars: { sum: 5, count: 1 },
  };
  const insertOne = jest.fn();
  const db = {
    collection: () => ({ findOne: () => Promise.resolve(recipe), insertOne }),
  } as unknown as Db;

  const made = await duplicateRecipe(db, recipe._id, "cook");

  expect(insertOne).toHaveBeenCalledWith(made);
  expect(made).toEqual({
    _id: made?._id,
    createdAt: made?.createdAt,
    owner: "cook",
    isPublic: false,
    title: "Chili (copy)",
    data: "2 cups beans",
    tags: ["dinner"],
    emoji: "🌶️",
    imageURL: "",
    sourceUrl: "https://example.com/chili",
    copiedFrom: {
      id: "a",
      name: "Sam",
      wording: "w",
      duplicate: made?._id.toString(),
    },
  });
});
