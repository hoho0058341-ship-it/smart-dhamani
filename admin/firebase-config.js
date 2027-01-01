/* إعدادات لوحة الإدارة — نفس مشروع Firebase الحالي (smart-dhamani).
   قيم التعريف هذه علنية (معرّفات عميل ويب) وليست أسرار خادم؛
   الحماية الفعلية من قواعد Firestore وصلاحية الدور الإداري.
   ⚠️ apiKey: انسخه كما هو من Firebase Console ← إعدادات المشروع ← تطبيق الويب
   (نفس القيمة المستخدمة في تطبيق الأفراد والمنشآت) قبل أول تشغيل حي. */
window.SDM_ADMIN_FIREBASE_CONFIG = {
  apiKey: 'PASTE_WEB_API_KEY_FROM_FIREBASE_CONSOLE',
  authDomain: 'smart-dhamani.firebaseapp.com',
  projectId: 'smart-dhamani',
  storageBucket: 'smart-dhamani.firebasestorage.app',
  messagingSenderId: '46628146048',
  appId: '1:46628146048:web:7cc8a3a38fdd9472000f65',
  measurementId: 'G-EV7PF4R61W',
};

/* قائمة إقلاع (Bootstrap): معرّفات UID لحسابات إدارية معتمدة تُقبل حتى قبل
   نشر القواعد المقترحة وتعيين role:"admin" في مستند users/{uid}.
   اتركها فارغة إذا اعتمدت على الدور في المستند فقط. */
window.SDM_ADMIN_UID_ALLOWLIST = [
  /* 'uid-حساب-حسن-الإداري' */
];
