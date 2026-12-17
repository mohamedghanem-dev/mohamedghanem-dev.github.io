import { supabase } from "./supabaseClient.js";

// VAPID public key. Public by design: it ships in the bundle. The matching
// private key lives only in the Supabase Edge Function secrets.
const VAPID_PUBLIC_KEY =
  "BPQyR8T8RzWSg5zNYfc0CB__FeGSdkCcgPfPhZDFn3w1xo23NuEHro7Q_P6-uG9Pj8yLgm5UdMXxZFEvzgc-zpY";

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
}

function sameKey(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false;
  return true;
}

export async function subscribePush(username) {
  const vapidKey = VAPID_PUBLIC_KEY || import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (!vapidKey) return;
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;

  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return;

    const registration = await navigator.serviceWorker.ready;
    const wanted = urlBase64ToUint8Array(vapidKey);
    let subscription = await registration.pushManager.getSubscription();

    // A push subscription is bound to the VAPID key that created it. After a
    // key rotation the old one can never be delivered to, so drop it and make
    // a new one instead of silently keeping a dead subscription.
    if (subscription) {
      const current = subscription.options && subscription.options.applicationServerKey
        ? new Uint8Array(subscription.options.applicationServerKey)
        : null;
      if (!sameKey(current, wanted)) {
        await subscription.unsubscribe();
        subscription = null;
      }
    }

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: wanted,
      });
    }

    await supabase.from("push_subscriptions").upsert(
      { username, subscription },
      { onConflict: "username" }
    );
  } catch (err) {
    console.error("Push subscription failed:", err);
  }
}
