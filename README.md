# plane

شات خاص بين شخصين (lion / cat)، React + Vite + Supabase، شغال كـ PWA قابل للتثبيت + ملف APK.

## الميزات
- تسجيل دخول بباسورد مشفّر، شات realtime، متصل الآن / آخر ظهور
- ضغطة مطولة → تحديد رسايل → Copy / Delete for me / Unsend
- سحب رسالة يمين أو شمال → رد عليها (اضغط على الاقتباس فوق أي رسالة يوديك لأصلها)
- إرسال صور، بتتفتح بالضغط عليها بحجم كامل
- زرار ⏱ "Let's meet" جنب الاسم، بمدد جاهزة أو رقم مخصوص، وعداد تنازلي حي عند الاتنين
- إشعارات حقيقية تفتح والتطبيق مقفول (Web Push)
- تنضيف يدوي أو تلقائي للمحادثة

## 1) إعداد Supabase

1. اعمل مشروع مجاني على supabase.com
2. من Project Settings → API خد الـ Project URL والـ anon public key
3. من SQL Editor شغّل الملفات دي **بالترتيب**، كل واحد في query منفصلة:
   - `supabase.sql` (غيّر الباسوردين الأول)
   - `supabase_update_1.sql`
   - `supabase_update_2.sql`
   - `supabase_update_3.sql`
   - `supabase_update_4.sql`
   - `supabase_update_5.sql`

## 2) أسرار GitHub

Settings → Secrets and variables → Actions:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_VAPID_PUBLIC_KEY` (شوف NOTIFICATIONS.md)

## 3) النشر

- **GitHub Pages**: Settings → Pages → Source: GitHub Actions. لو الريبو مش `<username>.github.io`، هتحتاج تظبط `base` في `vite.config.js`.
- **Vercel** (أفضل، من غير مشاكل المسار): اربط الريبو، ضيف نفس الأسرار الثلاثة كـ Environment Variables، Deploy.
- **APK**: تبويب Actions → "Build Android APK" → Run workflow → نزّل من Artifacts.
- **Keep-alive**: workflow "Keep Supabase awake" بيشتغل تلقائي كل يوم أحد وأربعاء عشان المشروع ميتوقفش (الخطة المجانية بتوقف المشروع بعد 7 أيام بدون استخدام).

## هيكل المشروع

```
src/
  App.jsx / Login.jsx / Chat.jsx / push.js / sounds.js / supabaseClient.js
public/
  manifest.json, sw.js, icons
supabase.sql + supabase_update_1..5.sql
supabase/functions/send-push/index.ts
.github/workflows/
  deploy.yml        # نشر GitHub Pages
  build-apk.yml      # بناء APK يدوي
  keep-alive.yml      # منع توقف Supabase
```

## ملاحظة أمان

الـ anon key ظاهر جوه الكود المبني (أي حد يشوفه من devtools). صلاحيات القراءة/الكتابة مفتوحة لأي حد معاه المفتاح ده، مش بس لكم الاتنين. الحماية الفعلية هي شاشة تسجيل الدخول بس، مش RLS حقيقي — مقبول لتطبيق شخصي بين شخصين، متستخدموش نفس الطريقة لحاجة حساسة أكتر.
