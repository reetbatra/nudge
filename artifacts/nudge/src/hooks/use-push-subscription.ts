import { useCallback, useEffect, useState } from "react";

const baseUrl = import.meta.env.BASE_URL;

export type PushStatus = "unsupported" | "checking" | "denied" | "unsubscribed" | "subscribed";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function isSupported(): boolean {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

export function usePushSubscription() {
  const [status, setStatus] = useState<PushStatus>("checking");
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshStatus = useCallback(async () => {
    if (!isSupported()) {
      setStatus("unsupported");
      return;
    }
    if (Notification.permission === "denied") {
      setStatus("denied");
      return;
    }
    try {
      const registration = await navigator.serviceWorker.ready;
      const existing = await registration.pushManager.getSubscription();
      if (existing) {
        setEndpoint(existing.endpoint);
        setStatus("subscribed");
      } else {
        setStatus("unsubscribed");
      }
    } catch {
      setStatus("unsubscribed");
    }
  }, []);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  const subscribe = useCallback(async () => {
    setError(null);
    if (!isSupported()) {
      setStatus("unsupported");
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus(permission === "denied" ? "denied" : "unsubscribed");
        return;
      }

      const keyRes = await fetch(`${baseUrl}api/push/vapid-public-key`);
      if (!keyRes.ok) throw new Error("Push isn't configured on the server yet");
      const { publicKey } = (await keyRes.json()) as { publicKey: string };

      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
      });

      const subscribeRes = await fetch(`${baseUrl}api/push/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: subscription.toJSON() }),
      });
      if (!subscribeRes.ok) throw new Error("Failed to save subscription");

      setEndpoint(subscription.endpoint);
      setStatus("subscribed");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to enable notifications");
      await refreshStatus();
    }
  }, [refreshStatus]);

  const unsubscribe = useCallback(async () => {
    try {
      const registration = await navigator.serviceWorker.ready;
      const existing = await registration.pushManager.getSubscription();
      if (existing) {
        await fetch(`${baseUrl}api/push/unsubscribe`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: existing.endpoint }),
        });
        await existing.unsubscribe();
      }
      setEndpoint(null);
      setStatus("unsubscribed");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to disable notifications");
    }
  }, []);

  const sendTest = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    if (!endpoint) return { ok: false, error: "Not subscribed yet" };
    try {
      const res = await fetch(`${baseUrl}api/push/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (res.status === 410) await refreshStatus();
        return { ok: false, error: data.error ?? "Failed to send test notification" };
      }
      return { ok: true };
    } catch {
      return { ok: false, error: "Failed to reach the server" };
    }
  }, [endpoint, refreshStatus]);

  return { status, error, subscribe, unsubscribe, sendTest };
}
