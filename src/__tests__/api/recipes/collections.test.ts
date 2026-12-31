jest.mock("../../../pages/api/auth/[...nextauth]", () => ({
  authOptions: {},
}));
jest.mock("src/utils/db", () => ({ getDb: jest.fn() }));
jest.mock("src/server/taste", () => ({
  recentUseOf: () => Promise.resolve(new Map()),
}));
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));

import type { Db } from "mongodb";
import { getServerSession } from "next-auth";
import { createMocks } from "node-mocks-http";

import { getDb } from "src/utils/db";

import handler from "../../../pages/api/recipes/collections";

const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;
const mockGetServerSession = getServerSession as jest.MockedFunction<
  typeof getServerSession
>;

const USER_ID = "user-1";

const makeDb = (
  sharedOwnerIds: string[],
  recipes: object[],
  edits: object[] = [],
) => {
  const toArray = jest.fn().mockResolvedValue(recipes);
  const find = jest.fn(() => ({ sort: () => ({ toArray }) }));
  const updateMany = jest.fn();
  const bulkWrite = jest.fn();
  const deleteMany = jest.fn();
  const collections: Record<string, object> = {
    recipes: { find, updateMany },
    collection_edits: {
      find: () => ({ sort: () => ({ toArray: () => Promise.resolve(edits) }) }),
      bulkWrite,
      deleteMany,
    },
  };
  const usersFind = jest.fn().mockReturnValue({
    map: (fn: (user: { _id: { toString: () => string } }) => string) => ({
      toArray: jest
        .fn()
        .mockResolvedValue(
          sharedOwnerIds.map((id) => fn({ _id: { toString: () => id } })),
        ),
    }),
  });
  collections.users = { find: usersFind };
  const collection = (name: string) => collections[name];
  return { db: { collection }, find, updateMany, bulkWrite, deleteMany };
};

describe("/api/recipes/collections", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetServerSession.mockResolvedValue({
      user: { id: USER_ID, email: "user@example.com" },
    });
  });

  it("returns 401 without a session", async () => {
    mockGetServerSession.mockResolvedValue(null);
    const { req, res } = createMocks({ method: "GET" });
    await handler(req, res);
    expect(res._getStatusCode()).toBe(401);
  });

  it("returns 405 for other methods", async () => {
    const { req, res } = createMocks({ method: "PUT" });
    await handler(req, res);
    expect(res._getStatusCode()).toBe(405);
  });

  it("covers own and shared recipes, most recently edited first", async () => {
    const { db, find } = makeDb(
      ["owner-2"],
      [
        { tags: ["dinner"], createdAt: "2026-02-01" },
        { tags: ["baking"], createdAt: "2026-01-01" },
      ],
      [{ name: "baking", editedAt: new Date("2026-03-01") }],
    );
    mockGetDb.mockResolvedValue(db as unknown as Db);

    const { req, res } = createMocks({ method: "GET" });
    await handler(req, res);

    expect(res._getJSONData()).toMatchObject([
      { name: "baking", count: 1 },
      { name: "dinner", count: 1 },
    ]);
    const [[query]] = find.mock.calls as unknown as [[object]];
    expect(query).toMatchObject({
      owner: { $in: [USER_ID, "owner-2"] },
    });
  });

  it("changes only the cook's own recipes", async () => {
    const { db, updateMany, bulkWrite } = makeDb([], []);
    mockGetDb.mockResolvedValue(db as unknown as Db);
    const id = "6b283439fc3981e32af5fc63";

    const { req, res } = createMocks({
      method: "POST",
      body: { name: " Supper ", from: "dinner", add: [id], remove: [id] },
    });
    await handler(req, res);

    expect(res._getStatusCode()).toBe(200);
    expect(updateMany).toHaveBeenCalledTimes(4);
    for (const [query] of updateMany.mock.calls as [{ owner: string }][]) {
      expect(query.owner).toBe(USER_ID);
    }
    expect(updateMany).toHaveBeenLastCalledWith(expect.anything(), {
      $addToSet: { tags: "supper" },
    });
    expect(bulkWrite).toHaveBeenCalledTimes(1);
  });

  it("lists the cook's own empty collections, not other cooks'", async () => {
    const editedAt = new Date("2026-03-01");
    const { db } = makeDb(
      ["owner-2"],
      [],
      [
        { userId: USER_ID, name: "picnics", editedAt, isKept: true },
        { userId: USER_ID, name: "deleted long ago", editedAt },
        { userId: "owner-2", name: "theirs", editedAt, isKept: true },
      ],
    );
    mockGetDb.mockResolvedValue(db as unknown as Db);

    const { req, res } = createMocks({ method: "GET" });
    await handler(req, res);

    expect(res._getJSONData()).toMatchObject([{ name: "picnics", count: 0 }]);
  });

  it("deletes a collection from the cook's recipes only", async () => {
    const { db, updateMany, bulkWrite, deleteMany } = makeDb([], []);
    mockGetDb.mockResolvedValue(db as unknown as Db);

    const { req, res } = createMocks({
      method: "POST",
      body: { name: "dinner", add: [], remove: [], isDeleted: true },
    });
    await handler(req, res);

    expect(updateMany.mock.calls).toEqual([
      [
        { owner: USER_ID, tags: { $eq: "dinner" } },
        { $pull: { tags: "dinner" } },
      ],
    ]);
    expect(deleteMany).toHaveBeenCalledTimes(1);
    expect(bulkWrite).not.toHaveBeenCalled();
  });

  it.each([
    { name: " ", add: [], remove: [] },
    { name: "dinner", add: ["nope"], remove: [] },
    { name: "a".repeat(41), add: [], remove: [] },
  ])("refuses %j", async (body) => {
    const { req, res } = createMocks({ method: "POST", body });
    await handler(req, res);
    expect(res._getStatusCode()).toBe(400);
  });
});
