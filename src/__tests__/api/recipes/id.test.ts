/** @jest-environment node */

jest.mock("../../../pages/api/auth/[...nextauth]", () => ({ authOptions: {} }));
jest.mock("src/utils/db", () => ({ getDb: jest.fn() }));
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));

import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";
import { createMocks } from "node-mocks-http";

import { getDb } from "src/utils/db";

import handler from "../../../pages/api/recipes/[id]";

const OWNER = "6507a5a5a5a5a5a5a5a5a5a5";

const put = async (viewerId: string, body: Record<string, unknown>) => {
  (getServerSession as jest.Mock).mockResolvedValue({
    user: { id: viewerId, email: "cook@example.com" },
  });
  const written = jest.fn();
  const bulkWrite = jest.fn();
  const findOneAndUpdate = (filter: { owner?: string }, update: unknown) => {
    const matches = (filter.owner ?? OWNER) === OWNER;
    if (matches) {
      written(update);
    }
    return Promise.resolve(
      matches ? { owner: OWNER, tags: ["dinner", "quick"] } : null,
    );
  };
  (getDb as jest.Mock).mockResolvedValue({
    // The recipe, and an owner who shares with every viewer.
    collection: () => ({
      findOne: jest.fn().mockResolvedValue({ owner: OWNER }),
      findOneAndUpdate,
      updateOne: jest.fn(),
      bulkWrite,
    }),
  });
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method: "PUT",
    query: { id: "6507a5a5a5a5a5a5a5a5a5a6" },
    body,
  });
  await handler(req, res);
  return { status: res._getStatusCode(), written, bulkWrite };
};

describe("PUT /api/recipes/[id]", () => {
  it("lets someone it is shared with edit it but not make it public", async () => {
    expect((await put("guest", { title: "Soup" })).status).toBe(200);
    const { status, written } = await put("guest", { isPublic: true });
    expect(status).toBe(403);
    expect(written).not.toHaveBeenCalled();
  });

  it("lets the owner make it public", async () => {
    expect((await put(OWNER, { isPublic: true })).status).toBe(200);
  });

  it("marks only the collections that changed as edited", async () => {
    const { bulkWrite } = await put(OWNER, { tags: ["dinner", "baking"] });
    const [[edits]] = bulkWrite.mock.calls;
    expect(
      edits.map(
        (edit: { updateOne: { filter: { name: { $eq: string } } } }) =>
          edit.updateOne.filter.name.$eq,
      ),
    ).toEqual(["baking", "quick"]);
  });

  it("rejects an update that changes nothing", async () => {
    expect((await put(OWNER, {})).status).toBe(400);
  });
});
