# نموذج البيانات — ما هو حقيقي وما هو مفترض

فُحص كود المشروعين فعلياً (مستودع الأفراد `smart-dhamani/smart-dhamani` عند v122
ومستودع المنشآت `smart-dhamani/smart-dhamani-merchant` عند v38) قبل بناء اللوحة.
اللوحة مبنية على الحقول الحقيقية كما هي، دون تغيير أي اسم حقل قائم.

## حقول حقيقية مستخدمة كما هي

| مفهوم طلب حسن | الحقل/المسار الحقيقي في المشروع | المصدر |
|---|---|---|
| مستند المنشأة | `users/{uid}` حيث `role == 'merchant'` (لا توجد مجموعة establishments منفصلة) | تسجيل المنشآت في تطبيق المنشآت |
| الاسم التجاري | `merchantName` (ويُنسخ أيضاً في `name`) | users doc |
| رقم السجل التجاري | **`merchantCR`** (لا يوجد حقل باسم crNumber في أي مكان بالمشروعين) | users doc + نسخة على الضمان |
| الرقم الضريبي | `vatNumber` | users doc |
| نشاط المنشأة | `activity` | users doc |
| جوال/بريد المنشأة | `phone` / `phoneNormalized` / `contactPhone` / `email` (بيانات المنشأة التجارية — لا تُعرض في اللوحة إلا حالة التأكيد) | users doc |
| ضمانات المنشأة الصادرة | `users/{uid}/warranties/{warrantyId}` (الأصول الصادرة من المنشأة) | تطبيق المنشآت |
| الرقم التسلسلي | **`serialNumber`** (لا يوجد serialOrImei) | Warranty |
| مرجع الفاتورة | **`invoice`** ونسخته المعيارية `invoiceNumber` وبصمته `invoiceFingerprint` (لا يوجد invoiceRef) | Warranty |
| عدد مرات النقل | **لا يوجد حقل transferCount مخزّن** — يُحسب من `transferHistory[]` (المدخلات ذات `transferredAt`)، وترتيب المالك = 1 + العدد، مطابقاً لمنطق `ownerOrder.ts` في التطبيق | Warranty |
| عمليات النقل المسجلة | مجموعة `transfers/{code}` + `users/{uid}/transfers/{code}` | cloudSync |
| حظر التأكيد اليدوي (إشارة احتيال حقيقية) | `manualConfirmBlocks/{blockId}` بحقول `merchantUid, merchantName, consumerUid, blockKey ('vat:…'|'phone:…'), reason, createdAt` | firestore.rules الحالية |
| سجل تدقيق الضمان | `auditLog` **مصفوفة داخل مستند الضمان نفسه** (`WarrantyAuditEntry {action, at, details}`) — لا توجد مجموعة auditLog علوية حالياً | types/warranty.ts |

## حقول/مجموعات جديدة تفترضها اللوحة (غير موجودة بعد — موثقة بصراحة)

| العنصر | الحالة |
|---|---|
| `verified`, `verifiedAt`, `verifiedBy` على مستند المنشأة | **جديدة** — تكتبها أزرار اللوحة فقط عند الاعتماد |
| `proofRequested`, `proofRequestedAt` | **جديدة** — يكتبها زر «طلب إثبات» |
| `suspended`, `suspendReason`, `suspendedAt`, `suspendedBy`, `unsuspendedAt` | **جديدة** — بأسماء طلب حسن حرفياً، يكتبها زرّا التعليق/إلغاء التعليق |
| مجموعة `suspendedCRs/{merchantCR}` | **جديدة** — سجل حظر إعادة التسجيل بنفس السجل التجاري (قواعدها في firestore.rules.proposed) |
| مجموعة `auditLog/{id}` العلوية | **جديدة** — سجل إجراءات اللوحة الإدارية فقط (منفصلة عن auditLog داخل الضمان) |
| مجموعة `adminReports/{id}` | **جديدة** — لا توجد مجموعة بلاغات سحابية اليوم: تنبيهات الأمان الحالية (`SecurityAlertEvent`: duplicate_invoice / duplicate_serial / suspicious_invoice / repeated_fault) **محلية على جهاز المستهلك فقط** (localStorage) ولا تصل أي خادم. قسم «الأفراد — بلاغات وتعارضات» في اللوحة يقرأ `adminReports` (حين تُنشأ تدفقات بلاغ مستقبلية أو إدخال إداري) + `manualConfirmBlocks` الحقيقية القائمة |
| `role: 'admin' / 'reviewer' / 'investor_demo'` على users doc | **قيم دور جديدة** — التطبيقات الحالية تستخدم 'consumer'/'merchant' فقط ولا تتأثر بالقيم الجديدة |
| `emailVerified` / `phoneVerified` على مستند المنشأة | **غير موجودة** في مستندات المنشآت الحالية (حالة تأكيد Firebase Auth لحسابات أخرى غير قابلة للقراءة من العميل) — اللوحة تبحث عنهما وتعرض «غير مسجل» بصدق حين غيابهما |
| `adminStats/{doc}` | مستقبلية اختيارية لمؤشرات investor_demo (القواعد المقترحة تشملها؛ اللوحة لا تعتمد عليها حالياً) |

## ما لا تفعله اللوحة أبداً

- لا تقرأ ولا تعرض اسم/جوال/بريد/عنوان أي فرد، ولا تتصفح ضمانات الأفراد العامة؛
  قراءات الضمانات مقتصرة على أصول المنشأة نفسها (`users/{merchantUid}/warranties`)
  وبقائمة حقول بيضاء (منتج/فاتورة/تسلسلي مقنّع/سجل النقل) — حقول مثل
  `consumerPhone` و`transferredToName` و`transferredToPhone` موجودة في البيانات
  لكنها **محظورة العرض** في كود اللوحة ولا تُقرأ للواجهة ولا للتصدير.
- لا تعدّل أي ملف في واجهة الأفراد أو المنشآت، ولا accept.html ولا الماسح.
