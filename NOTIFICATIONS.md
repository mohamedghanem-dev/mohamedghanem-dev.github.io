# إشعارات حقيقية (تفتح حتى لو التطبيق مقفول تماماً)

## 1) ضيف الـ secret الأول في GitHub (عشان الفرونت إند)

Settings → Secrets and variables → Actions → New repository secret:
- `VITE_VAPID_PUBLIC_KEY` = `BPW3GJ7PSGqGeNVDUtnxzuSZK98JVKNRqz7qoXXVvkh1PmlxkrpRy2TRRErof1GNHnf6cjzRfM7In0Dmk6PeMMQ`

## 2) انشر الـ Edge Function من Supabase Dashboard (من غير CLI)

1. Supabase → **Edge Functions** → **Deploy a new function**
2. اسمها بالظبط `send-push`
3. امسح أي كود موجود، والصق مكانه محتوى `supabase/functions/send-push/index.ts`
4. Deploy، وبعدين من Settings بتاعت الفانكشن أطفي "Verify JWT with legacy secret"

## 3) ضيف أسرار الـ Edge Function

Edge Functions → Secrets:
- `VAPID_PUBLIC_KEY` = `BPW3GJ7PSGqGeNVDUtnxzuSZK98JVKNRqz7qoXXVvkh1PmlxkrpRy2TRRErof1GNHnf6cjzRfM7In0Dmk6PeMMQ`
- `VAPID_PRIVATE_KEY` = `jIJShw2gMcoss0podtDqWx4Lzs2_mz9TejtsoD9SYb4`

(`SUPABASE_URL` و`SUPABASE_SERVICE_ROLE_KEY` متاحين تلقائي جوه أي edge function، مش لازم تضيفهم.)

## 4) اربط الحدث

Database → Webhooks → Create a new hook:
- Name: `on-new-message`
- Table: `messages`
- Events: **Insert** بس
- Type: **Supabase Edge Functions**
- Edge Function: `send-push`

## 5) جرب

افتح التطبيق، سجل دخول، ثبته، ووافق على إذن الإشعارات. اقفله تماماً واطلب من الطرف التاني يبعتلك رسالة.

لو مش شغال، Edge Functions → send-push → Logs عشان تشوف الخطأ.
