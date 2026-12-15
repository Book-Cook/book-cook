/** @jest-environment node */

jest.mock("../../../pages/api/auth/[...nextauth]", () => ({ authOptions: {} }));
jest.mock("src/utils/db", () => ({ getDb: jest.fn() }));
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));

import { getServerSession } from "next-auth";

import { getDb } from "src/utils/db";

import handler from "../../../pages/api/recipes/import";

const mockRes = () =>
  ({
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    setHeader: jest.fn(),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }) as any;

const post = (body: unknown) =>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ({ method: "POST", body }) as any;

const recipeJsonLd = JSON.stringify({
  "@type": "Recipe",
  name: "Chow Mein",
  recipeIngredient: ["noodles"],
  recipeInstructions: ["Fry."],
});

const mockRecipes = (existing: unknown = null) => {
  const recipes = {
    findOne: jest.fn().mockResolvedValue(existing),
    insertOne: jest.fn().mockResolvedValue({ insertedId: "new-id" }),
  };
  (getDb as jest.Mock).mockResolvedValue({ collection: () => recipes });
  return recipes;
};

beforeEach(() => {
  jest.clearAllMocks();
  (getServerSession as jest.Mock).mockResolvedValue({ user: { id: "u1" } });
});

describe("POST /api/recipes/import", () => {
  it("requires sign-in", async () => {
    (getServerSession as jest.Mock).mockResolvedValue(null);
    const res = mockRes();
    await handler(post({ url: "https://x.com/r" }), res);
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it("rejects a non-link", async () => {
    const res = mockRes();
    await handler(post({ url: "file:///etc/passwd" }), res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("saves the recipe with its cleaned source link", async () => {
    const recipes = mockRecipes();
    const res = mockRes();
    await handler(
      post({ url: "https://x.com/r?utm_source=ig", jsonLd: [recipeJsonLd] }),
      res,
    );
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ recipeId: "new-id", existing: false });
    expect(recipes.insertOne).toHaveBeenCalledWith(
      expect.objectContaining({
        owner: "u1",
        isPublic: false,
        title: "Chow Mein",
        sourceUrl: "https://x.com/r",
        data: expect.stringContaining("- noodles"),
      }),
    );
  });

  it("returns the copy already saved from the same link", async () => {
    const recipes = mockRecipes({ _id: "old-id" });
    const res = mockRes();
    await handler(post({ url: "https://x.com/r#comments", jsonLd: [recipeJsonLd] }), res);
    expect(recipes.findOne).toHaveBeenCalledWith(
      { owner: "u1", sourceUrl: "https://x.com/r" },
      expect.anything(),
    );
    expect(res.json).toHaveBeenCalledWith({ recipeId: "old-id", existing: true });
    expect(recipes.insertOne).not.toHaveBeenCalled();
  });

  it("explains when a page has no recipe", async () => {
    mockRecipes();
    const res = mockRes();
    await handler(post({ url: "https://x.com/r", jsonLd: ['{"@type":"Article"}'] }), res);
    expect(res.status).toHaveBeenCalledWith(422);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ reason: "no-recipe" }),
    );
  });
});
