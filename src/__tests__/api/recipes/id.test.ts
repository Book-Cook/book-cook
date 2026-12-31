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

const put = async (
  viewerId: string,
  body: Record<string, unknown>,
  isCopy = false,
) => {
  (getServerSession as jest.Mock).mockResolvedValue({
    user: { id: viewerId, email: "cook@example.com" },
  });
  const written = jest.fn();
  const findOneAndUpdate = (
    filter: { owner?: string; copiedFrom?: object },
    update: unknown,
  ) => {
    const matches =
      (filter.owner ?? OWNER) === OWNER && !(isCopy && filter.copiedFrom);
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
    }),
  });
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method: "PUT",
    query: { id: "6507a5a5a5a5a5a5a5a5a5a6" },
    body,
  });
  await handler(req, res);
  return { status: res._getStatusCode(), written };
};

it("lets only the owner delete it, not someone it is shared with", async () => {
  (getServerSession as jest.Mock).mockResolvedValue({
    user: { id: "someone-else", email: "cook@example.com" },
  });
  const deleteOne = jest.fn();
  (getDb as jest.Mock).mockResolvedValue({
    collection: () => ({
      findOne: jest.fn().mockResolvedValue({ owner: OWNER }),
      deleteOne,
    }),
  });
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method: "DELETE",
    query: { id: "6507a5a5a5a5a5a5a5a5a5a6" },
  });
  await handler(req, res);
  expect(res._getStatusCode()).toBe(403);
  expect(deleteOne).not.toHaveBeenCalled();
});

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

  it("lets only its writer change the tags, saving the rest without them", async () => {
    const edit = { title: "Soup", tags: ["soup"] };
    const setBy = async (viewer: string, isCopy = false) => {
      const { status, written } = await put(viewer, edit, isCopy);
      expect(status).toBe(200);
      expect(written).toHaveBeenCalledTimes(1);
      return written.mock.calls[0][0].$set;
    };
    expect(await setBy(OWNER)).toEqual(edit);
    expect(await setBy(OWNER, true)).toEqual({ title: "Soup" });
    expect(await setBy("guest")).toEqual({ title: "Soup" });
    expect((await put(OWNER, { tags: ["soup"] }, true)).status).toBe(403);
  });

  it("rejects an update that changes nothing", async () => {
    expect((await put(OWNER, {})).status).toBe(400);
  });
});
