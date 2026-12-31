/** @jest-environment node */

jest.mock("../../../pages/api/auth/[...nextauth]", () => ({ authOptions: {} }));
jest.mock("src/utils/db", () => ({ getDb: jest.fn() }));
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));

import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";
import { createMocks } from "node-mocks-http";

import { wordingOf } from "src/server/forks";
import { getDb } from "src/utils/db";

import handler from "../../../pages/api/recipes/[id]";

const OWNER = "6507a5a5a5a5a5a5a5a5a5a5";

const put = async (
  viewerId: string,
  body: Record<string, unknown>,
  copy?: object,
) => {
  (getServerSession as jest.Mock).mockResolvedValue({
    user: { id: viewerId, email: "cook@example.com" },
  });
  const written = jest.fn();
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
      findOne: (filter: { copiedFrom?: object }) =>
        Promise.resolve(filter.copiedFrom ? (copy ?? null) : { owner: OWNER }),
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

  it("lets only its owner open it to anyone with the link", async () => {
    expect((await put("guest", { hasLink: true })).status).toBe(403);
    const { status, written } = await put(OWNER, { hasLink: true });
    expect(status).toBe(200);
    expect(written.mock.calls[0][0].$set).toEqual({ hasLink: true });
  });

  it("turns the link off when it is unpublished", async () => {
    const { written } = await put(OWNER, { isPublic: false });
    expect(written.mock.calls[0][0].$set).toEqual({
      isPublic: false,
      hasLink: false,
    });
  });

  it("shares a copy only once its cook changed what it says", async () => {
    const copy = {
      copiedFrom: { id: "a", wording: wordingOf("- 1 egg") },
      data: "* 1 Egg\n",
    };
    const refused = await put(OWNER, { isPublic: true }, copy);
    expect(refused.status).toBe(403);
    expect(refused.written).not.toHaveBeenCalled();
    const changed = { ...copy, data: "- 2 eggs" };
    expect((await put(OWNER, { isPublic: true }, changed)).status).toBe(200);
  });

  it("lets only its owner change the tags, saving the rest without them", async () => {
    const edit = { title: "Soup", tags: ["soup"] };
    const setBy = async (viewer: string) => {
      const { status, written } = await put(viewer, edit);
      expect(status).toBe(200);
      expect(written).toHaveBeenCalledTimes(1);
      return written.mock.calls[0][0].$set;
    };
    expect(await setBy(OWNER)).toEqual({
      ...edit,
      editedAt: expect.any(Date) as Date,
    });
    expect(await setBy("guest")).toEqual({
      title: "Soup",
      editedAt: expect.any(Date) as Date,
    });
    expect((await put("guest", { tags: ["soup"] })).status).toBe(403);
  });

  it("rejects an update that changes nothing", async () => {
    expect((await put(OWNER, {})).status).toBe(400);
  });
});
