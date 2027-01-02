/** @jest-environment node */
import type { NextApiRequest, NextApiResponse } from "next";

let email: string | undefined;
const readStats = jest.fn().mockResolvedValue([]);

jest.mock("next-auth", () => ({
  getServerSession: () => Promise.resolve(email ? { user: { email } } : null),
}));
jest.mock("src/pages/api/auth/[...nextauth]", () => ({ authOptions: {} }));
jest.mock("src/utils/db", () => ({ getDb: () => Promise.resolve({}) }));
jest.mock("src/server/stats", () => ({
  readStats: (): unknown => readStats(),
}));

import handler from "src/pages/api/stats";

it("shows stats only to the people who run the app", async () => {
  process.env.CURATOR_EMAILS = "owner@example.com";
  const call = async (as?: string): Promise<number> => {
    email = as;
    const res = { setHeader: jest.fn(), status: jest.fn(), json: jest.fn() };
    res.status.mockReturnValue(res);
    await handler(
      { method: "GET" } as NextApiRequest,
      res as unknown as NextApiResponse,
    );
    return (res.status.mock.calls as number[][])[0][0];
  };

  expect(await call()).toBe(403);
  expect(await call("cook@example.com")).toBe(403);
  expect(readStats).not.toHaveBeenCalled();
  expect(await call("owner@example.com")).toBe(200);
});
