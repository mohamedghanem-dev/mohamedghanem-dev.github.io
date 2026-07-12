# إشعارات حقيقية (تفتح حتى لو التطبيق مقفول تماماً)

مفاتيح VAPID جاهزة تحت، متولدتش من جهازك، وده مطلوب مرة واحدة بس.

```
VAPID_PUBLIC_KEY=BPW3GJ7PSGqGeNVDUtnxzuSZK98JVKNRqz7qoXXVvkh1PmlxkrpRy2TRRErof1GNHnf6cjzRfM7In0Dmk6PeMMQ
VAPID_PRIVATE_KEY=jIJShw2gMcoss0podtDqWx4Lzs2_mz9TejtsoD9SYb4
```

⚠️ الـ PRIVATE متتحطش في الفرونت إند ولا في GitHub خالص — بس السيرفر (edge function) هو اللي يشوفها.

## 1) ضيف الـ secret الأول في GitHub (عشان الفرونت إند)

Settings → Secrets and variables → Actions → New repository secret:
- `VITE_VAPID_PUBLIC_KEY` = `BPW3GJ7PSGqGeNVDUtnxzuSZK98JVKNRqz7qoXXVvkh1PmlxkrpRy2TRRErof1GNHnf6cjzRfM7In0Dmk6PeMMQ`

## 2) انشر الـ Edge Function من Supabase Dashboard (من غير CLI)

1. من القائمة الجانبية في Supabase → **Edge Functions**
2. **Deploy a new function** → اسمها بالظبط `send-push`
3. امسح أي كود موجود، والصق مكانه محتوى ملف `supabase/functions/send-push/index.ts` اللي في المشروع
4. Deploy

## 3) ضيف أسرار الـ Edge Function

في نفس صفحة الـ function أو من Settings → Edge Functions → Secrets، ضيف:
- `VAPID_PUBLIC_KEY` = القيمة اللي فوق
- `VAPID_PRIVATE_KEY` = القيمة اللي فوق
- `SUPABASE_URL` و `SUPABASE_SERVICE_ROLE_KEY` — غالباً متاحين تلقائي كـ secrets افتراضية، لو مش لاقيهم هات الـ service_role key من Project Settings → API (Legacy keys tab)

## 4) اربط الحدث: كل ما توصل رسالة جديدة، ينده على الـ function

1. Database → **Webhooks** → **Create a new hook**
2. Name: `on-new-message`
3. Table: `messages`
4. Events: تحديد **Insert** بس
5. Type: **Supabase Edge Functions**
6. Edge Function: اختار `send-push`
7. Save

## 5) جرب

افتح التطبيق من المتصفح، سجل دخول، ثبته، وسيبه يطلب صلاحية الإشعارات ووافق عليها. اقفل التطبيق تماماً (اقفله من الخلفية). خلي الشخص التاني يبعتلك رسالة. المفروض يوصلك إشعار حتى والتطبيق مقفول.

لو مش شغال، روح Edge Functions → send-push → Logs عشان تشوف الخطأ بالظبط وابعتلي صورة.
