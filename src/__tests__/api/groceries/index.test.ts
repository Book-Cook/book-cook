jest.mock("../../../pages/api/auth/[...nextauth]", () => ({
  authOptions: {},
}));
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));

const mockFind = jest.fn();
const mockBulkWrite = jest.fn();
const mockDeleteMany = jest.fn();
jest.mock("src/utils/db", () => ({
  getDb: () =>
    Promise.resolve({
      collection: () => ({
        find: mockFind,
        bulkWrite: mockBulkWrite,
        deleteMany: mockDeleteMany,
      }),
    }),
}));

import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";
import { createMocks } from "node-mocks-http";

import handler from "../../../pages/api/groceries";

const mockSession = getServerSession as jest.MockedFunction<
  typeof getServerSession
>;

const post = async (ops: unknown) => {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method: "POST",
    body: { ops },
  });
  await handler(req, res);
  return { status: res._getStatusCode(), body: res._getJSONData() };
};

const stored = (docs: unknown[]) => {
  const cursor = {
    sort: () => cursor,
    limit: () => cursor,
    toArray: () => Promise.resolve(docs),
  };
  mockFind.mockReturnValue(cursor);
};

beforeEach(() => {
  jest.clearAllMocks();
  mockSession.mockResolvedValue({ user: { id: "u1" } });
  stored([]);
});

it("needs a signed-in cook", async () => {
  mockSession.mockResolvedValue(null);
  expect((await post([])).status).toBe(401);
  expect(mockFind).not.toHaveBeenCalled();
});

it("saves the good changes of a batch, for this cook only", async () => {
  const { status } = await post([
    { type: "tick", items: [{ entry: { $gt: "" }, food: "Eggs", scale: 1 }] },
    { type: "tick", items: [{ entry: "mon", food: "Eggs", scale: 2 }] },
    { type: "remove", id: "x" },
  ]);
  expect(status).toBe(200);
  expect(
    mockBulkWrite.mock.calls[0][0].map(
      (write: Record<string, { filter: unknown }>) =>
        Object.values(write)[0].filter,
    ),
  ).toEqual([
    { _id: { $eq: "u1/tick/mon/Eggs" } },
    { _id: { $eq: "u1/typed/x" } },
    { _id: { $eq: "u1/tick/x/typed" } },
  ]);
  expect(mockFind).toHaveBeenCalledWith({ _id: { $gte: "u1/", $lt: "u10" } });
});

it("forgets a typed item some days after it was bought", async () => {
  stored([
    { _id: "u1/tick/x/typed", entry: "x", food: "typed", scale: 1, at: 1 },
    { _id: "u1/typed/x", entry: "x", text: "Soap", at: 1 },
    { _id: "u1/typed/y", entry: "y", text: "Foil", at: 1 },
    { _id: "u1/place/Limes", food: "Limes", place: "Cupboard", at: 1 },
    { _id: "u1/pantry/Limes", entry: "x", food: "Limes", text: "Limes", at: 1 },
  ]);
  const { body } = await post([]);
  expect(body).toEqual({
    ticks: [],
    extras: [{ id: "y", text: "Foil" }],
    pantry: [{ food: "Limes", name: "Limes", from: "x", at: 1 }],
    places: [{ food: "Limes", place: "Cupboard" }],
  });
  expect(mockDeleteMany).toHaveBeenCalledWith({
    _id: { $in: ["u1/tick/x/typed", "u1/typed/x"] },
  });
});

it("keeps the date on a pack until the food is bought again", async () => {
  const milk = { food: "Milk", name: "Milk" };
  await post([
    { type: "stock", items: [{ ...milk, useBy: "2027-01-05" }] },
    { type: "stock", items: [milk] },
    { type: "stock", items: [{ ...milk, useBy: "2027-02-31" }] },
  ]);
  const updates = mockBulkWrite.mock.calls[0][0].map(
    ({ updateOne }: { updateOne: { update: unknown } }) => updateOne.update,
  );
  expect(updates).toEqual([
    { $set: expect.objectContaining({ useBy: "2027-01-05" }) },
    {
      $set: expect.not.objectContaining({ useBy: expect.anything() }),
      $unset: { useBy: "" },
    },
  ]);
});
