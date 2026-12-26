'use strict';

// ضماني الذكي — Cloud Functions (الجيل الثاني، Node 22)
//
// الدوال:
//   1) onWarrantyCreated — عند إنشاء مستند في users/{uid}/warranties/{id}
//      ترسل إشعار FCM لكل أجهزة المستخدم (users/{uid}/fcmTokens)
//      وتحذف التوكنات الميتة.
//   2) ocrInvoice — دالة callable (تتطلب تسجيل دخول) تستقبل صورة فاتورة
//      base64 وتقرؤها بـ Google Cloud Vision OCR وتعيد النص وحقولاً مستخرجة.
//
// لا توجد أي مفاتيح في الكود: Admin SDK وVision يستخدمان بيانات اعتماد
// بيئة الدالة (حساب خدمة المشروع) تلقائياً. يلزم تفعيل Cloud Vision API
// وخطة Blaze — التفاصيل في docs/FIREBASE-SETUP-AR.md.

const { setGlobalOptions } = require('firebase-functions/v2');
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const logger = require('firebase-functions/logger');
const admin = require('firebase-admin');
const { extractInvoiceFields } = require('./lib/ocrExtract');

admin.initializeApp();

// المنطقة الافتراضية us-central1: يجب أن يطابقها العميل عند استدعاء
// ocrInvoice عبر getFunctions(app) بدون منطقة، أو getFunctions(app, 'us-central1').
// maxInstances سقف أمان للتكلفة.
setGlobalOptions({ region: 'us-central1', maxInstances: 10 });

const db = admin.firestore();

// أخطاء FCM التي تعني أن التوكن ميت ويجب حذفه.
const DEAD_TOKEN_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
]);

/**
 * إشعار عند إضافة ضمان/فاتورة جديدة.
 * شكل توكن متوقع في users/{uid}/fcmTokens/{docId}:
 *   { token: string, platform?: string, updatedAt?: ... }
 * أو مستند معرّفه هو التوكن نفسه.
 */
exports.onWarrantyCreated = onDocumentCreated(
  'users/{uid}/warranties/{warrantyId}',
  async (event) => {
    const { uid, warrantyId } = event.params;
    const warranty = (event.data && event.data.data()) || {};

    try {
      const snap = await db
        .collection('users')
        .doc(uid)
        .collection('fcmTokens')
        .limit(500)
        .get();

      if (snap.empty) {
        logger.info('onWarrantyCreated: لا توجد توكنات للمستخدم', { uid });
        return;
      }

      // خريطة: التوكن ← مرجع المستند (لحذف الميت منها)
      const tokenRefs = new Map();
      for (const doc of snap.docs) {
        const data = doc.data() || {};
        const token =
          typeof data.token === 'string' && data.token.length >= 10
            ? data.token
            : doc.id.includes(':')
              ? doc.id
              : null;
        if (token && !tokenRefs.has(token)) tokenRefs.set(token, doc.ref);
      }

      const tokens = [...tokenRefs.keys()];
      if (!tokens.length) {
        logger.info('onWarrantyCreated: لا توجد توكنات صالحة الشكل', { uid });
        return;
      }

      const product =
        typeof warranty.product === 'string' && warranty.product.trim()
          ? warranty.product.trim().slice(0, 80)
          : null;
      const store =
        typeof warranty.store === 'string' && warranty.store.trim()
          ? warranty.store.trim().slice(0, 80)
          : null;

      let body = 'تمت إضافة فاتورة جديدة إلى ضماناتك بنجاح.';
      if (product && store) body = `تمت إضافة «${product}» من ${store} إلى ضماناتك.`;
      else if (product) body = `تمت إضافة «${product}» إلى ضماناتك.`;

      const response = await admin.messaging().sendEachForMulticast({
        tokens,
        notification: {
          title: 'إضافة فاتورة جديدة مقبولة',
          body,
        },
        data: {
          type: 'warranty_created',
          warrantyId: String(warrantyId),
        },
        android: {
          priority: 'high',
          notification: { channelId: 'warranties' },
        },
        apns: {
          payload: { aps: { sound: 'default' } },
        },
        webpush: {
          notification: { icon: '/icon-192.png', dir: 'rtl', lang: 'ar' },
        },
      });

      // حذف التوكنات الميتة حتى لا نرسل لها مجدداً.
      const deletions = [];
      response.responses.forEach((res, i) => {
        if (!res.success && res.error && DEAD_TOKEN_CODES.has(res.error.code)) {
          const ref = tokenRefs.get(tokens[i]);
          if (ref) deletions.push(ref.delete());
        }
      });
      if (deletions.length) await Promise.allSettled(deletions);

      logger.info('onWarrantyCreated: تم الإرسال', {
        uid,
        warrantyId,
        successCount: response.successCount,
        failureCount: response.failureCount,
        deadTokensDeleted: deletions.length,
      });
    } catch (err) {
      // لا نرمي الخطأ: فشل الإشعار لا يجب أن يعيد تشغيل الدالة مراراً.
      logger.error('onWarrantyCreated: فشل إرسال الإشعار', {
        uid,
        warrantyId,
        error: err && err.message ? err.message : String(err),
      });
    }
  }
);

// ---------- OCR الفواتير ----------

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB بعد فك base64 — حد صارم
const MAX_BASE64_LENGTH = Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_TEXT_LENGTH = 20000;

// عميل Vision يُنشأ مرة واحدة ويُعاد استخدامه بين الاستدعاءات الدافئة.
// بيانات الاعتماد تأتي من بيئة الدالة تلقائياً — لا مفتاح في الكود.
let visionClient = null;
function getVisionClient() {
  if (!visionClient) {
    const vision = require('@google-cloud/vision');
    visionClient = new vision.ImageAnnotatorClient();
  }
  return visionClient;
}

/** فحص البايتات الأولى للتأكد أن المحتوى فعلاً من النوع المعلن. */
function matchesMagicBytes(buffer, mimeType) {
  if (buffer.length < 12) return false;
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 && // P
      buffer[2] === 0x4e && // N
      buffer[3] === 0x47 // G
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP'
    );
  }
  return false;
}

/**
 * ocrInvoice — callable تتطلب تسجيل دخول.
 * الإدخال:  { imageBase64: string, mimeType: 'image/jpeg'|'image/png'|'image/webp' }
 *           (يُقبل أيضاً data URL كامل في imageBase64)
 * الإخراج:  { text, truncated, fields: { totalAmount, vatNumber, date, currency } }
 */
exports.ocrInvoice = onCall(
  { memory: '512MiB', timeoutSeconds: 60, maxInstances: 5 },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError(
        'unauthenticated',
        'يجب تسجيل الدخول أولاً لقراءة الفاتورة.'
      );
    }

    const data = request.data || {};
    const mimeType = data.mimeType;
    let imageBase64 = data.imageBase64;

    if (typeof mimeType !== 'string' || !ALLOWED_MIME_TYPES.has(mimeType)) {
      throw new HttpsError(
        'invalid-argument',
        'نوع الصورة غير مدعوم. المسموح: JPEG أو PNG أو WebP.'
      );
    }
    if (typeof imageBase64 !== 'string' || imageBase64.length === 0) {
      throw new HttpsError('invalid-argument', 'لم تصل صورة الفاتورة.');
    }

    // قبول data URL: data:image/jpeg;base64,....
    const dataUrlMatch = imageBase64.match(/^data:[^;,]+;base64,(.*)$/s);
    if (dataUrlMatch) imageBase64 = dataUrlMatch[1];
    imageBase64 = imageBase64.replace(/\s/g, '');

    if (imageBase64.length > MAX_BASE64_LENGTH) {
      throw new HttpsError(
        'resource-exhausted',
        'الصورة كبيرة جداً. الحد الأقصى 10 ميجابايت.'
      );
    }
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(imageBase64)) {
      throw new HttpsError('invalid-argument', 'بيانات الصورة غير سليمة.');
    }

    const buffer = Buffer.from(imageBase64, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
      throw new HttpsError(
        'resource-exhausted',
        'الصورة كبيرة جداً. الحد الأقصى 10 ميجابايت.'
      );
    }
    if (!matchesMagicBytes(buffer, mimeType)) {
      throw new HttpsError(
        'invalid-argument',
        'محتوى الملف لا يطابق نوع الصورة المعلن.'
      );
    }

    let text = '';
    try {
      const [result] = await getVisionClient().documentTextDetection({
        image: { content: buffer },
      });
      if (result.error) {
        throw new Error(result.error.message || 'Vision API error');
      }
      text =
        (result.fullTextAnnotation && result.fullTextAnnotation.text) || '';
    } catch (err) {
      logger.error('ocrInvoice: فشل Vision OCR', {
        uid: request.auth.uid,
        error: err && err.message ? err.message : String(err),
      });
      throw new HttpsError(
        'unavailable',
        'تعذّرت قراءة الفاتورة الآن. حاول مرة أخرى بعد قليل.'
      );
    }

    if (!text.trim()) {
      throw new HttpsError(
        'not-found',
        'لم نجد نصاً واضحاً في الصورة. جرّب صورة أوضح وإضاءة أفضل.'
      );
    }

    return {
      text: text.slice(0, MAX_TEXT_LENGTH),
      truncated: text.length > MAX_TEXT_LENGTH,
      fields: extractInvoiceFields(text),
    };
  }
);
