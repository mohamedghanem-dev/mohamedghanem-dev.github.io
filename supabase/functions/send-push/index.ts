// Deploy from Supabase Dashboard: Edge Functions -> Deploy a new function -> name it "send-push"
// -> paste this file's content. Then set the secrets listed in NOTIFICATIONS.md.
// A Database Webhook (Database -> Webhooks) on INSERT into "messages" calls this function.

import webpush from "npm:web-push@3.6.7";

const OTHER = { lion: "cat", cat: "lion" };

Deno.serve(async (req) => {
  try {
    const payload = await req.json();
    const message = payload.record; // { sender, content, image_url, ... }
    if (!message) return new Response("no record", { status: 400 });

    const recipient = OTHER[message.sender];
    if (!recipient) return new Response("unknown sender", { status: 400 });

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const vapidPublic = Deno.env.get("VAPID_PUBLIC_KEY");
    const vapidPrivate = Deno.env.get("VAPID_PRIVATE_KEY");

    webpush.setVapidDetails("mailto:no-reply@example.com", vapidPublic, vapidPrivate);

    const res = await fetch(
      `${supabaseUrl}/rest/v1/push_subscriptions?username=eq.${recipient}&select=subscription`,
      {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
      }
    );
    const rows = await res.json();
    if (!rows || rows.length === 0) {
      return new Response("no subscription for recipient", { status: 200 });
    }

    const subscription = rows[0].subscription;
    const body = message.image_url ? "📷 Photo" : message.content;
    await webpush.sendNotification(
      subscription,
      JSON.stringify({
        title: "plane",
        body,
        url: "/",
        vibrate: [80, 40, 80],
      })
    );

    return new Response("sent", { status: 200 });
  } catch (err) {
    console.error(err);
    return new Response(String(err), { status: 500 });
  }
});
