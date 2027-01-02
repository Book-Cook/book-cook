/** @jest-environment node */
import type { NextApiRequest, NextApiResponse } from "next";

const readCook = jest.fn();
const setFollow = jest.fn();

jest.mock("next-auth", () => ({
  getServerSession: () => Promise.resolve(null),
}));
jest.mock("src/pages/api/auth/[...nextauth]", () => ({ authOptions: {} }));
jest.mock("src/utils/db", () => ({ getDb: () => Promise.resolve({}) }));
jest.mock("src/server/accounts", () => ({ deleteUser: jest.fn() }));
jest.mock("src/server/publicPages", () => ({ refreshPublicPages: jest.fn() }));
jest.mock("src/server/rateLimit", () => ({ isRateLimited: jest.fn() }));
jest.mock("src/server/cooks", () => ({
  readCook: (...args: unknown[]): unknown => readCook(...args),
  setFollow: (...args: unknown[]): unknown => setFollow(...args),
}));

import handler from "src/pages/api/cooks/[id]";

const call = async (method: string): Promise<number> => {
  const res = { setHeader: jest.fn(), status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  await handler(
    {
      method,
      query: { id: "a".repeat(24) },
      body: { isFollowing: true },
    } as unknown as NextApiRequest,
    res as unknown as NextApiResponse,
  );
  return (res.status.mock.calls as number[][])[0][0];
};

it("lets visitors read a cook's page, and change nothing", async () => {
  readCook.mockResolvedValue({ id: "a".repeat(24), isCookbook: true });

  expect(await call("GET")).toBe(200);
  expect(await call("POST")).toBe(401);
  expect(await call("DELETE")).toBe(401);
  expect(setFollow).not.toHaveBeenCalled();
});
