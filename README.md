# ⚽ تصويت كأس العالم 2026

موقع تصويت مشترك لـ 20 مشارك مع نظام نقاط تلقائي.

---

## 🚀 رفع الموقع على Vercel (مجاني) — 5 دقائق

### الخطوة 1: رفع الملفات على GitHub

1. افتح [github.com](https://github.com) وسجّل دخول
2. اضغط **New Repository** → اسمه `wc2026-voting` → اضغط **Create**
3. اضغط **uploading an existing file**
4. اسحب مجلد المشروع كاملاً وافلته
5. اضغط **Commit changes**

### الخطوة 2: ربط Vercel

1. افتح [vercel.com](https://vercel.com) وسجّل دخول بـ GitHub
2. اضغط **Add New Project**
3. اختر repository `wc2026-voting`
4. في **Environment Variables** أضف:
   ```
   ADMIN_PIN = 2026
   FOOTBALL_API_KEY = [مفتاحك من football-data.org] ← اختياري
   ```
5. اضغط **Deploy**
6. ✅ رابط موقعك جاهز! مثلاً: `wc2026-voting.vercel.app`

### الخطوة 3 (اختياري): تفعيل النتائج التلقائية

1. افتح [football-data.org](https://www.football-data.org/client/register) وسجّل (مجاني)
2. انسخ الـ API Key من dashboard
3. في Vercel → Settings → Environment Variables → أضف `FOOTBALL_API_KEY`
4. الموقع سيحدّث نتائج المباريات تلقائياً كل 5 دقائق بعد انتهائها ✅

---

## 🖥️ تشغيل محلي (للتطوير)

```bash
npm install
npm run dev
```

الموقع يفتح على: http://localhost:5173

---

## 📋 المميزات

- ✅ 20 مشارك — كل شخص يختار اسمه من القائمة
- ✅ 72 مباراة (مجموعات كاملة)
- ✅ قفل التصويت ساعة قبل كل مباراة
- ✅ نتائج تلقائية من football-data.org
- ✅ نظام نقاط — توقع صح = نقطة
- ✅ لوحة متصدرين 🥇🥈🥉
- ✅ تصدير Excel/CSV
- ✅ لوحة إدارة محمية برقم سري (2026)

---

## 🔐 الرقم السري للإدارة

الافتراضي: **2026**

لتغييره: في Vercel → Environment Variables → `ADMIN_PIN`
