# إشعارات حقيقية (تفتح حتى لو التطبيق مقفول تماماً)

## 1) مفتاح VAPID العام

المفتاح العام بقى جوه الكود في `src/push.js`، ومش محتاج أي secret في GitHub. المفتاح ده عام بطبيعته لأنه بينزل مع الصفحة.

## 2) انشر الـ Edge Function من Supabase Dashboard (من غير CLI)

1. Supabase → **Edge Functions** → **Deploy a new function**
2. اسمها بالظبط `send-push`
3. امسح أي كود موجود، والصق مكانه محتوى `supabase/functions/send-push/index.ts`
4. Deploy. الفانكشن مش محتاجة "Verify JWT": هي بتتحقق من هيدر `x-webhook-secret` بدل التوكن.

## 3) ضيف أسرار الـ Edge Function

Edge Functions → Secrets:
- `VAPID_PUBLIC_KEY` = نفس المفتاح اللي في `src/push.js`
- `VAPID_PRIVATE_KEY` = المفتاح الخاص. مكانه هنا بس، ومينفعش يتحفظ في الريبو.
- `PUSH_WEBHOOK_SECRET` = نص عشوائي طويل. نفس القيمة تتحط في الـ webhook كـ header اسمه `x-webhook-secret`، ومكانها هنا بس.

(`SUPABASE_URL` و`SUPABASE_SERVICE_ROLE_KEY` متاحين تلقائي جوه أي edge function، مش لازم تضيفهم.)

## 4) اربط الحدث

Database → Webhooks → Create a new hook:
- Name: `on-new-message`
- Table: `messages`
- Events: **Insert** بس
- Type: **Supabase Edge Functions**
- Edge Function: `send-push`
- HTTP Headers: `x-webhook-secret` = نفس قيمة `PUSH_WEBHOOK_SECRET`

## 5) جرب

افتح التطبيق، سجل دخول، ثبته، ووافق على إذن الإشعارات. اقفله تماماً واطلب من الطرف التاني يبعتلك رسالة.

لو مش شغال، Edge Functions → send-push → Logs عشان تشوف الخطأ.
