/** @jest-environment node */

jest.mock("./publicFetch", () => ({ fetchPublic: jest.fn() }));
const mockSend = jest.fn();
jest.mock("../../lib/r2", () => ({
  r2: { send: (command: unknown) => mockSend(command) },
  R2_BUCKET: "bucket",
  R2_PUBLIC_URL: "https://pub-1.r2.dev",
}));

import { fetchPublic } from "./publicFetch";
import { rehostImage, sniffImage } from "./rehostImage";

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);
const WEBP = Buffer.from("RIFF\x00\x00\x00\x00WEBPVP8 ", "latin1");
const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>');

const serve = (bytes: Buffer, truncated = false) =>
  (fetchPublic as jest.Mock).mockResolvedValue({
    ok: true,
    bytes,
    truncated,
    contentType: "application/octet-stream",
    url: "https://cdn.x.com/p",
  });

const context = { owner: "u1", pageUrl: "https://x.com/r" };

beforeEach(() => jest.clearAllMocks());

describe("sniffImage", () => {
  it("reads the format from the bytes, not the header", () => {
    expect(sniffImage(JPEG)?.type).toBe("image/jpeg");
    expect(sniffImage(WEBP)?.type).toBe("image/webp");
    expect(sniffImage(SVG)).toBeNull();
  });
});

describe("rehostImage", () => {
  it("copies the photo into storage under the owner's imports", async () => {
    serve(WEBP);
    const url = await rehostImage("https://cdn.x.com/p", context);
    expect(fetchPublic).toHaveBeenCalledWith(
      "https://cdn.x.com/p",
      expect.objectContaining({ referer: "https://x.com/r" }),
    );
    expect(url).toMatch(
      /^https:\/\/pub-1\.r2\.dev\/uploads\/public\/imports\/u1\/[\w-]+\.webp$/,
    );
    const put = (mockSend.mock.calls[0][0] as { input: unknown }).input;
    expect(put).toEqual(
      expect.objectContaining({ ContentType: "image/webp", Body: WEBP }),
    );
  });

  it("gives up on anything that isn't a whole raster image", async () => {
    serve(SVG);
    expect(await rehostImage("https://cdn.x.com/p", context)).toBeUndefined();
    serve(JPEG, true);
    expect(await rehostImage("https://cdn.x.com/p", context)).toBeUndefined();
    (fetchPublic as jest.Mock).mockResolvedValue({
      ok: false,
      reason: "blocked",
    });
    expect(await rehostImage("https://cdn.x.com/p", context)).toBeUndefined();
    expect(mockSend).not.toHaveBeenCalled();
  });

  it("never fails the import when storage is down", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    serve(JPEG);
    mockSend.mockRejectedValue(new Error("R2 down"));
    expect(await rehostImage("https://cdn.x.com/p", context)).toBeUndefined();
  });
});
