const mockVerify = jest.fn();
const mockSend = jest.fn();
const mockPublish = jest.fn();

jest.mock("@upstash/qstash", () => ({
  Receiver: jest.fn(() => ({ verify: mockVerify })),
  Client: jest.fn(() => ({
    publishJSON: mockPublish,
    messages: { delete: jest.fn() },
  })),
}));
jest.mock("web-push", () => ({
  sendNotification: (...args: unknown[]) => mockSend(...args),
}));
jest.mock("../../../pages/api/auth/[...nextauth]", () => ({
  authOptions: {},
}));
jest.mock("src/server/rateLimit", () => ({
  isRateLimited: jest.fn().mockResolvedValue(false),
}));
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));

import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";
import { createMocks } from "node-mocks-http";

import alertsHandler from "../../../pages/api/cook/alerts";
import ringHandler from "../../../pages/api/cook/alerts/ring";
import { isPushEndpoint } from "../../../server/cookAlerts";
import { Readable } from "stream";

const mockSession = getServerSession as jest.MockedFunction<
  typeof getServerSession
>;

const alert = {
  subscription: {
    endpoint: "https://fcm.googleapis.com/fcm/send/abc",
    keys: { p256dh: "key", auth: "auth" },
  },
  title: "Timer done",
  body: "Bolognese · Step 3 · 20 minutes",
  tag: "r1:t1",
  path: "/recipes/r1?cook",
};

const ringRequest = (body: string, signature?: string) => {
  const req = Object.assign(Readable.from([Buffer.from(body)]), {
    method: "POST",
    headers: signature ? { "upstash-signature": signature } : {},
  }) as unknown as NextApiRequest;
  const { res } = createMocks<NextApiRequest, NextApiResponse>();
  return { req, res };
};

beforeEach(() => {
  jest.clearAllMocks();
  process.env.QSTASH_TOKEN = "token";
  process.env.QSTASH_CURRENT_SIGNING_KEY = "current";
  process.env.QSTASH_NEXT_SIGNING_KEY = "next";
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = "public";
  process.env.VAPID_PRIVATE_KEY = "private";
  process.env.NEXTAUTH_URL = "https://book-cook.test";
});

describe("isPushEndpoint", () => {
  it.each([
    "https://fcm.googleapis.com/fcm/send/x",
    "https://web.push.apple.com/x",
    "https://wns2-par02p.notify.windows.com/w/x",
    "https://updates.push.services.mozilla.com/wpush/v2/x",
  ])("accepts %s", (url) => expect(isPushEndpoint(url)).toBe(true));

  it.each([
    "http://fcm.googleapis.com/x",
    "https://fcm.googleapis.com:8443/x",
    "https://evilpush.apple.com.attacker.dev/x",
    "https://169.254.169.254/latest",
    "not a url",
  ])("rejects %s", (url) => expect(isPushEndpoint(url)).toBe(false));
});

describe("POST /api/cook/alerts", () => {
  it("needs a signed-in cook", async () => {
    mockSession.mockResolvedValue(null);
    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: "POST",
      body: { ...alert, delaySeconds: 60 },
    });
    await alertsHandler(req, res);
    expect(res._getStatusCode()).toBe(401);
    expect(mockPublish).not.toHaveBeenCalled();
  });

  it("refuses a subscription that isn't a push service", async () => {
    mockSession.mockResolvedValue({ user: { id: "u1" } });
    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: "POST",
      body: {
        ...alert,
        subscription: { ...alert.subscription, endpoint: "https://10.0.0.1/" },
        delaySeconds: 60,
      },
    });
    await alertsHandler(req, res);
    expect(res._getStatusCode()).toBe(400);
    expect(mockPublish).not.toHaveBeenCalled();
  });

  it("schedules the ring for when the timer ends", async () => {
    mockSession.mockResolvedValue({ user: { id: "u1" } });
    mockPublish.mockResolvedValue({ messageId: "msg_1" });
    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: "POST",
      body: { ...alert, delaySeconds: 1200 },
    });
    await alertsHandler(req, res);
    expect(res._getStatusCode()).toBe(201);
    expect(res._getJSONData()).toEqual({ id: "msg_1" });
    expect(mockPublish).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "https://book-cook.test/api/cook/alerts/ring",
        body: alert,
        delay: 1200,
      }),
    );
  });
});

describe("POST /api/cook/alerts/ring", () => {
  it("ignores calls QStash didn't sign", async () => {
    mockVerify.mockRejectedValue(new Error("invalid signature"));
    const { req, res } = ringRequest(JSON.stringify(alert), "forged");
    await ringHandler(req, res);
    expect(res._getStatusCode()).toBe(401);
    expect(mockSend).not.toHaveBeenCalled();
  });

  it("pushes the alert to the cook's phone", async () => {
    mockVerify.mockResolvedValue(true);
    const body = JSON.stringify(alert);
    const { req, res } = ringRequest(body, "signed");
    await ringHandler(req, res);
    expect(res._getStatusCode()).toBe(200);
    expect(mockVerify).toHaveBeenCalledWith({
      signature: "signed",
      body,
      url: "https://book-cook.test/api/cook/alerts/ring",
    });
    expect(mockSend).toHaveBeenCalledWith(
      alert.subscription,
      expect.stringContaining('"path":"/recipes/r1?cook"'),
      expect.objectContaining({ urgency: "high" }),
    );
  });

  it("asks QStash to retry when the push service fails", async () => {
    mockVerify.mockResolvedValue(true);
    mockSend.mockRejectedValue(
      Object.assign(new Error("down"), { statusCode: 500 }),
    );
    jest.spyOn(console, "error").mockImplementation(() => {});
    const { req, res } = ringRequest(JSON.stringify(alert), "signed");
    await ringHandler(req, res);
    expect(res._getStatusCode()).toBe(502);
  });
});
