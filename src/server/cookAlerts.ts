import { Client, Receiver } from "@upstash/qstash";
import { sendNotification } from "web-push";
import { z } from "zod";

/**
 * Cook timer alerts that ring a locked phone. Starting a timer schedules a
 * delayed QStash message; when it is due QStash calls the ring endpoint, which
 * sends a Web Push to the browser that started it. Nothing is stored: the
 * push subscription travels inside the message.
 */

export const RING_PATH = "/api/cook/alerts/ring";

/** Longest timer worth an alert; QStash's free plan allows up to 7 days. */
export const MAX_DELAY_SECONDS = 24 * 60 * 60;

export const isCookAlertsConfigured = () =>
  Boolean(
    process.env.QSTASH_TOKEN &&
      process.env.QSTASH_CURRENT_SIGNING_KEY &&
      process.env.QSTASH_NEXT_SIGNING_KEY &&
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY &&
      process.env.VAPID_PRIVATE_KEY,
  );

/** The public URL QStash calls back, which its signature is bound to. */
export const ringUrl = () => {
  const host =
    process.env.VERCEL_ENV === "production"
      ? process.env.VERCEL_PROJECT_PRODUCTION_URL
      : process.env.VERCEL_URL;
  const origin = host ? `https://${host}` : process.env.NEXTAUTH_URL;
  return origin ? new URL(RING_PATH, origin).toString() : null;
};

/**
 * Browsers' push services. Only these are sent to, so a made-up
 * "subscription" can't turn the server into a request proxy.
 */
const PUSH_HOSTS = [
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "push.apple.com",
  "notify.windows.com",
];

export const isPushEndpoint = (endpoint: string) => {
  try {
    const { protocol, hostname, port } = new URL(endpoint);
    return (
      protocol === "https:" &&
      port === "" &&
      PUSH_HOSTS.some(
        (host) => hostname === host || hostname.endsWith(`.${host}`),
      )
    );
  } catch {
    return false;
  }
};

export const subscriptionSchema = z.object({
  endpoint: z.string().max(2000).refine(isPushEndpoint),
  keys: z.object({
    p256dh: z.string().max(200),
    auth: z.string().max(100),
  }),
});

export const alertSchema = z.object({
  subscription: subscriptionSchema,
  title: z.string().max(120),
  body: z.string().max(200),
  /** Replaces an earlier alert with the same tag instead of stacking. */
  tag: z.string().max(100),
  /** Where tapping the alert goes; same-site paths only. */
  path: z
    .string()
    .max(300)
    .refine((path) => path.startsWith("/") && !path.startsWith("//")),
});

export type CookAlert = z.infer<typeof alertSchema>;

export const scheduleAlert = async (alert: CookAlert, delaySeconds: number) => {
  const url = ringUrl();
  if (!url) {
    throw new Error("No public URL for cook alerts");
  }
  const { messageId } = await new Client({
    token: process.env.QSTASH_TOKEN,
    baseUrl: process.env.QSTASH_URL,
  }).publishJSON({ url, body: alert, delay: delaySeconds, retries: 2 });
  return messageId;
};

export const cancelAlert = async (messageId: string) => {
  try {
    await new Client({
      token: process.env.QSTASH_TOKEN,
      baseUrl: process.env.QSTASH_URL,
    }).messages.delete(messageId);
  } catch {
    // Already delivered or gone; either way it won't ring.
  }
};

export const verifyRing = async (signature: string, body: string) => {
  const url = ringUrl();
  if (!url) {
    return false;
  }
  try {
    return await new Receiver({
      currentSigningKey: process.env.QSTASH_CURRENT_SIGNING_KEY,
      nextSigningKey: process.env.QSTASH_NEXT_SIGNING_KEY,
      devMode: false,
    }).verify({ signature, body, url });
  } catch {
    return false;
  }
};

/** Sends the push. A gone subscription is not an error worth retrying. */
export const ring = async ({ subscription, ...message }: CookAlert) => {
  try {
    await sendNotification(subscription, JSON.stringify(message), {
      TTL: 10 * 60,
      urgency: "high",
      vapidDetails: {
        // Push services contact this if the sender misbehaves.
        subject: "https://book-cook.vercel.app",
        publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "",
        privateKey: process.env.VAPID_PRIVATE_KEY ?? "",
      },
    });
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode;
    if (status !== 404 && status !== 410) {
      throw error;
    }
  }
};
