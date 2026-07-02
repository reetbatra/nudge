import webpush from "web-push";

let configured = false;

export function isPushConfigured(): boolean {
  return Boolean(process.env["VAPID_PUBLIC_KEY"] && process.env["VAPID_PRIVATE_KEY"]);
}

export function getWebPush(): typeof webpush {
  if (!configured) {
    const publicKey = process.env["VAPID_PUBLIC_KEY"];
    const privateKey = process.env["VAPID_PRIVATE_KEY"];
    const subject = process.env["VAPID_SUBJECT"] || "mailto:hello@example.com";

    if (!publicKey || !privateKey) {
      throw new Error("VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY must be set to send push notifications");
    }

    webpush.setVapidDetails(subject, publicKey, privateKey);
    configured = true;
  }
  return webpush;
}

export type PushPayload = {
  title: string;
  body: string;
  url: string;
};

/**
 * A push subscription's endpoint stops working (410 Gone, or 404) once the
 * browser unsubscribes or the underlying push service revokes it — this is
 * normal, expected churn, not an error worth surfacing.
 */
export function isExpiredSubscriptionError(err: unknown): boolean {
  const statusCode = (err as { statusCode?: number } | null)?.statusCode;
  return statusCode === 404 || statusCode === 410;
}
