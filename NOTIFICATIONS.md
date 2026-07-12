# Real push notifications (optional)

Right now, if the app is **installed** and open in the background (tab visible but not focused), you'll get a local notification when a message arrives. That's built in already.

To get a notification even when the app is **fully closed**, you need real Web Push, which needs a small server piece. This is optional — do it later if you want it.

## Steps (when you're ready)

1. Generate a VAPID key pair (run once, anywhere with Node):
   ```
   npx web-push generate-vapid-keys
   ```
2. Put the **public** key in `.env` as `VITE_VAPID_PUBLIC_KEY` (and as a GitHub Actions secret).
3. Create a Supabase Edge Function (`supabase functions new send-push`) that:
   - Is called via a Postgres trigger on `messages` INSERT (or called from the client right after inserting).
   - Reads the recipient's row from `push_subscriptions`.
   - Sends the push using the `web-push` library with your VAPID **private** key (store it as a Supabase secret, never in the frontend).
4. Deploy the function: `supabase functions deploy send-push`.

If/when you want to do this step, tell me and I'll write the exact Edge Function code and the trigger for you.
