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

const makeDb = (sharedOwnerIds: string[], recipes: object[]) => {
  const find = jest.fn(() => ({ toArray: () => Promise.resolve(recipes) }));
  const usersFind = jest.fn().mockReturnValue({
    map: (fn: (user: { _id: { toString: () => string } }) => string) => ({
      toArray: jest
        .fn()
        .mockResolvedValue(
          sharedOwnerIds.map((id) => fn({ _id: { toString: () => id } })),
        ),
    }),
  });
  const collection = (name: string) => ({
    find: name === "users" ? usersFind : find,
  });
  return { db: { collection }, find };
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

  it("covers own and shared recipes", async () => {
    const { db, find } = makeDb(
      ["owner-2"],
      [{ tags: ["dinner"] }, { tags: ["baking", "dinner"] }],
    );
    mockGetDb.mockResolvedValue(db as unknown as Db);

    const { req, res } = createMocks({ method: "GET" });
    await handler(req, res);

    expect(res._getJSONData()).toMatchObject([
      { name: "dinner", count: 2 },
      { name: "baking", count: 1 },
    ]);
    const [[query]] = find.mock.calls as unknown as [[object]];
    expect(query).toMatchObject({
      owner: { $in: [USER_ID, "owner-2"] },
    });
  });
});
