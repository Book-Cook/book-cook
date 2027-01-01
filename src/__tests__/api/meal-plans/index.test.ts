jest.mock("../../../pages/api/auth/[...nextauth]", () => ({
  authOptions: {},
}));
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));

const mockFind = jest.fn();
const mockBulkWrite = jest.fn();
jest.mock("src/utils/db", () => ({
  getDb: () =>
    Promise.resolve({
      collection: () => ({ find: mockFind, bulkWrite: mockBulkWrite }),
    }),
}));

import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";
import { createMocks } from "node-mocks-http";

import handler from "../../../pages/api/meal-plans";

const mockSession = getServerSession as jest.MockedFunction<
  typeof getServerSession
>;

const call = async (options: Parameters<typeof createMocks>[0]) => {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>(options);
  await handler(req, res);
  return { status: res._getStatusCode(), body: res._getJSONData() };
};

const found = (docs: unknown[]) => ({
  toArray: () => Promise.resolve(docs),
  sort: () => ({ toArray: () => Promise.resolve(docs) }),
});

beforeEach(() => {
  jest.clearAllMocks();
  mockSession.mockResolvedValue({ user: { id: "u1" } });
});

it("needs a signed-in cook", async () => {
  mockSession.mockResolvedValue(null);
  expect((await call({ method: "GET" })).status).toBe(401);
});

it("rejects a malformed change without writing", async () => {
  const { status } = await call({
    method: "POST",
    body: { type: "add", date: "2026-03-02", item: { id: "1" } },
  });
  expect(status).toBe(400);
  expect(mockBulkWrite).not.toHaveBeenCalled();
});

it("moves an entry, rewriting both days for this cook only", async () => {
  mockFind.mockReturnValue(
    found([{ date: "2026-03-02", items: [{ id: "1", note: "Out" }] }]),
  );
  const { status, body } = await call({
    method: "POST",
    body: { type: "move", from: "2026-03-02", to: "2026-03-04", id: "1" },
  });
  expect(status).toBe(200);
  expect(body.days).toEqual([
    { date: "2026-03-02", items: [] },
    { date: "2026-03-04", items: [{ id: "1", note: "Out" }] },
  ]);
  const writes = mockBulkWrite.mock.calls[0][0];
  expect(
    writes.map((w: { updateOne: { filter: unknown } }) => w.updateOne.filter),
  ).toEqual([
    { userId: "u1", date: { $eq: "2026-03-02" } },
    { userId: "u1", date: { $eq: "2026-03-04" } },
  ]);
});

it("moves an entry within its day", async () => {
  const items = ["1", "2", "3"].map((id) => ({ id, note: id }));
  mockFind.mockReturnValue(found([{ date: "2026-03-02", items }]));
  const day = "2026-03-02";
  const { body } = await call({
    method: "POST",
    body: { type: "move", from: day, to: day, id: "1", index: 1 },
  });
  expect(body.days).toEqual([
    { date: day, items: [items[1], items[0], items[2]] },
  ]);
});

it("refuses to overfill a day", async () => {
  mockFind.mockReturnValue(
    found([
      {
        date: "2026-03-02",
        items: Array.from({ length: 30 }, (_, i) => ({
          id: `${i}`,
          note: "x",
        })),
      },
    ]),
  );
  const { status } = await call({
    method: "POST",
    body: { type: "add", date: "2026-03-02", item: { id: "new", note: "y" } },
  });
  expect(status).toBe(400);
  expect(mockBulkWrite).not.toHaveBeenCalled();
});

it("reads a range, leaving out empty days", async () => {
  mockFind.mockReturnValue(
    found([
      { date: "2026-03-02", items: [] },
      { date: "2026-03-03", items: [{ id: "1", note: "Out" }] },
    ]),
  );
  const { body } = await call({
    method: "GET",
    query: { start: "2026-03-02", end: "2026-03-08" },
  });
  expect(body.days).toEqual([
    { date: "2026-03-03", items: [{ id: "1", note: "Out", emoji: "🍽️" }] },
  ]);
});
