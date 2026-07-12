# plane

شات بسيط بين شخصين (lion / cat)، React + Vite + Supabase، شغال كـ PWA قابل للتثبيت.

## 1) Supabase

1. اعمل حساب على https://supabase.com وأنشئ مشروع جديد (مجاني).
2. من **Project Settings → API** خد:
   - `Project URL`
   - `anon public key`
3. من **SQL Editor** افتح query جديدة، الصق محتوى ملف `supabase.sql` اللي في المشروع ده، **غيّر الباسوردين** (`CHANGE_ME_1` / `CHANGE_ME_2`) لباسوردين حقيقيين الأول، وبعدين شغّل.

## 2) الأسرار في GitHub

في الريبو: **Settings → Secrets and variables → Actions → New repository secret**، ضيف:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

(`VITE_VAPID_PUBLIC_KEY` سيبها فاضية دلوقتي، مش لازمة إلا لو عملت الإشعارات الحقيقية بعدين — شوف `NOTIFICATIONS.md`)

## 3) تفعيل GitHub Pages

**Settings → Pages → Source → GitHub Actions**. الـ workflow (`.github/workflows/deploy.yml`) هيبني وينشر تلقائي مع كل push على `main`.

⚠️ مهم: عشان الـ PWA تشتغل صح (manifest + service worker على المسار `/`)، الأسهل إنك تعمل الريبو باسم `<اسم-المستخدم-بتاعك>.github.io` عشان يتنشر على الجذر مباشرة. لو الريبو اسمه مختلف، هيتنشر على `/اسم-الريبو/` وهنحتاج نظبط `base` في `vite.config.js` ومسارات الـ manifest/service-worker معاه — قولّي لو ده اللي هيحصل ونظبطه.

## 4) بعد النشر

- افتح اللينك من المتصفح، سجل دخول بالـ username/password اللي حطيتهم في SQL.
- المتصفح هيقترح "Add to Home Screen" / تثبيت — من يثبته بس هيشتغل عنده نظام الإشعارات المحلي وقت ما التطبيق شغال في الخلفية.
- الشخص التاني يفتح نفس اللينك، يسجل بحسابه هو.

## هيكل المشروع

```
src/
  App.jsx        # التوجيه بين تسجيل الدخول والشات
  Login.jsx      # شاشة الدخول
  Chat.jsx       # المحادثة + حالة الاتصال + realtime
  push.js        # اشتراك الإشعارات (لو التطبيق متثبت)
  supabaseClient.js
public/
  manifest.json
  sw.js          # service worker: تخزين offline + push
supabase.sql     # كل إعداد قاعدة البيانات
```

## تحديث: الميزات الجديدة

بعد أول نسخة، اتضاف:
- تصميم جديد (بوردينج باس / طيران) بدل التصميم الأساسي
- ضغطة مطولة على أي رسالة → وضع تحديد → Copy / Delete for me / Delete for everyone
- مؤشر "بيكتب دلوقتي" (طيارة بتتحرك على خط متقطع بدل النقط العادية)
- صوت عند الإرسال والاستقبال
- إشعارات حقيقية توصل حتى لو التطبيق مقفول (شوف `NOTIFICATIONS.md`)

عشان الميزات دي تشتغل، شغّل ملف `supabase_update_1.sql` مرة واحدة في SQL Editor (بيضيف صلاحية الحذف بس، الجداول التانية موجودة أصلاً).

## ملاحظة أمان

الـ anon key بتاع Supabase بيبقى ظاهر جوه الكود المبني (أي حد يقدر يشوفه من devtools). صلاحيات القراءة/الكتابة على جدول الرسائل مفتوحة لأي حد معاه الـ anon key ده، مش بس لكم الاتنين. الحماية الفعلية هنا هي شاشة تسجيل الدخول بس، مش RLS حقيقي. ده مقبول لتطبيق شخصي بسيط بين شخصين، لكن متستخدمش نفس الطريقة لأي حاجة حساسة أكتر.
