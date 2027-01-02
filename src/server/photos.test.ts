/** @jest-environment node */

jest.mock("./recipeImport/publicFetch", () => ({ fetchPublic: jest.fn() }));
const mockStored = {
  insertOne: jest.fn().mockResolvedValue({ insertedId: "new" }),
  countDocuments: jest.fn().mockResolvedValue(1),
  deleteOne: jest.fn(),
};
jest.mock("../utils/db", () => ({
  getDb: () => Promise.resolve({ collection: () => mockStored }),
}));

import type { Db } from "mongodb";
import sharp from "sharp";

import { deletePhotos } from "./photos";
import { fetchPublic } from "./recipeImport/publicFetch";
import { rehostImage } from "./recipeImport/rehostImage";
import { PHOTOS_URL } from "../utils/photos";

const mockFetch = jest.fn();
const context = { owner: "u1", pageUrl: "https://x.com/r" };

const serve = (bytes: Buffer, truncated = false): void => {
  (fetchPublic as jest.Mock).mockResolvedValue({ ok: true, bytes, truncated });
};
const jpeg = (): Promise<Buffer> =>
  sharp({
    create: { width: 2000, height: 1000, channels: 3, background: "red" },
  })
    .withExif({ IFD3: { GPSLatitudeRef: "N" } })
    .jpeg()
    .toBuffer();

beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = mockFetch;
  mockFetch.mockResolvedValue(new Response(null, { status: 204 }));
});

it("stores an imported photo in two sizes, without where it was taken", async () => {
  const original = await jpeg();
  expect((await sharp(original).metadata()).exif).toBeDefined();
  serve(original);
  const url = await rehostImage("https://cdn.x.com/p", context);
  const stored = new Map(
    await Promise.all(
      (mockFetch.mock.calls as [string, { body: Uint8Array }][]).map(
        async ([to, { body }]) => [to, await sharp(body).metadata()] as const,
      ),
    ),
  );
  expect(url).toMatch(new RegExp(`^${PHOTOS_URL}/u1/[\\w-]+\\.webp$`));
  expect(stored.get(url!)).toMatchObject({ format: "webp", width: 1280 });
  expect(stored.get(url!)?.exif).toBeUndefined();
  expect(stored.get(url!.replace(".webp", "-small.webp"))?.width).toBe(640);
});

it("leaves the link alone when it isn't a whole photo or storage is down", async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  serve(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'));
  expect(await rehostImage("https://cdn.x.com/p", context)).toBeUndefined();
  serve(await jpeg(), true);
  expect(await rehostImage("https://cdn.x.com/p", context)).toBeUndefined();
  expect(mockFetch).not.toHaveBeenCalled();
  serve(await jpeg());
  // The first size to fail is enough to give up, but the other is still sent.
  const bothSent = new Promise<void>((resolve) => {
    mockFetch.mockImplementation(() => {
      if (mockFetch.mock.calls.length === 2) {
        resolve();
      }
      return Promise.resolve(new Response(null, { status: 503 }));
    });
  });
  expect(await rehostImage("https://cdn.x.com/p", context)).toBeUndefined();
  await bothSent;
});

it("stores nothing more for someone over the daily limit", async () => {
  serve(await jpeg());
  mockStored.countDocuments.mockResolvedValueOnce(51);
  expect(await rehostImage("https://cdn.x.com/p", context)).toBeUndefined();
  expect(mockStored.deleteOne).toHaveBeenCalledWith({ _id: "new" });
  expect(mockFetch).not.toHaveBeenCalled();
});

it("keeps a closed account's photos that other people's copies show", async () => {
  const toArray = jest
    .fn()
    .mockResolvedValue([{ imageURL: `${PHOTOS_URL}/u1/a.webp` }]);
  const db = {
    collection: () => ({ find: () => ({ project: () => ({ toArray }) }) }),
  } as unknown as Db;
  mockFetch
    .mockResolvedValueOnce(Response.json({ cursor: "next" }))
    .mockResolvedValueOnce(Response.json({ cursor: null }));
  await deletePhotos(db, "u1");
  expect(mockFetch).toHaveBeenCalledTimes(2);
  expect(mockFetch).toHaveBeenLastCalledWith(
    `${PHOTOS_URL}/u1/?cursor=next`,
    expect.objectContaining({
      body: JSON.stringify({ keep: ["u1/a.webp", "u1/a-small.webp"] }),
    }),
  );
});
