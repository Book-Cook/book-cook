/** @jest-environment node */

jest.mock("../../../pages/api/auth/[...nextauth]", () => ({ authOptions: {} }));
jest.mock("src/utils/db", () => ({ getDb: jest.fn() }));
jest.mock("src/server/rateLimit", () => ({
  isRateLimited: jest.fn().mockResolvedValue(false),
}));
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("src/server/recipeImport/fetchRecipePage", () => ({
  fetchRecipePage: jest.fn(),
}));
jest.mock("src/server/recipeImport/rehostImage", () => ({
  rehostImage: jest.fn(),
}));

import { getServerSession } from "next-auth";

import { fetchRecipePage } from "src/server/recipeImport/fetchRecipePage";
import { rehostImage } from "src/server/recipeImport/rehostImage";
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

const servePage = (jsonLd: string) =>
  (fetchRecipePage as jest.Mock).mockResolvedValue({
    ok: true,
    url: "https://x.com/r",
    html: `<script type="application/ld+json">${jsonLd}</script>`,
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
    servePage(recipeJsonLd);
    const res = mockRes();
    await handler(post({ url: "https://x.com/r?utm_source=ig" }), res);
    expect(fetchRecipePage).toHaveBeenCalledWith("https://x.com/r");
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      recipeId: "new-id",
      existing: false,
    });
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
    await handler(post({ url: "https://x.com/r#comments" }), res);
    expect(recipes.findOne).toHaveBeenCalledWith(
      { owner: "u1", sourceUrl: "https://x.com/r" },
      expect.anything(),
    );
    expect(res.json).toHaveBeenCalledWith({
      recipeId: "old-id",
      existing: true,
    });
    expect(recipes.insertOne).not.toHaveBeenCalled();
    expect(fetchRecipePage).not.toHaveBeenCalled();
  });

  it("stores a copy of the photo, keeping the original link if copying fails", async () => {
    const photo = JSON.stringify({
      "@type": "Recipe",
      name: "Chow Mein",
      image: "https://cdn.x.com/chow.jpg",
      recipeIngredient: ["noodles"],
      recipeInstructions: ["Fry."],
    });
    const recipes = mockRecipes();
    servePage(photo);
    (rehostImage as jest.Mock).mockResolvedValueOnce(
      "https://pub-1.r2.dev/a.jpg",
    );
    await handler(post({ url: "https://x.com/r" }), mockRes());
    expect(rehostImage).toHaveBeenCalledWith("https://cdn.x.com/chow.jpg", {
      owner: "u1",
      pageUrl: "https://x.com/r",
    });
    expect(recipes.insertOne).toHaveBeenLastCalledWith(
      expect.objectContaining({ imageURL: "https://pub-1.r2.dev/a.jpg" }),
    );

    (rehostImage as jest.Mock).mockResolvedValueOnce(undefined);
    await handler(post({ url: "https://x.com/r" }), mockRes());
    expect(recipes.insertOne).toHaveBeenLastCalledWith(
      expect.objectContaining({ imageURL: "https://cdn.x.com/chow.jpg" }),
    );
  });

  it("explains when a page has no recipe", async () => {
    mockRecipes();
    servePage('{"@type":"Article"}');
    const res = mockRes();
    await handler(post({ url: "https://x.com/r" }), res);
    expect(res.status).toHaveBeenCalledWith(422);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ reason: "no-recipe" }),
    );
  });
});
