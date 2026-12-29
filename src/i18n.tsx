import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Globe } from 'lucide-react';
import type {
  ClaimStatusKey,
  ClaimTypeKey,
  InvoiceLifecycleStatus,
  MinistryViolationType,
  OfferTypeKey,
  ServiceRecordStatus,
  WarrantyCategory,
  WarrantyStatusInfo,
} from './types/warranty';
import { loadLanguagePreference, saveLanguagePreference } from './utils/storage';
import {
  coerceStoredDate,
  formatArabicDate,
  formatDurationArabic,
  formatDurationDaysArabic,
  formatRemainingText,
  formatSAR as formatSARAr,
} from './utils/warrantyLogic';

export type AppLanguage = 'ar' | 'en';

export const translations = {
  ar: {
    brandName: 'ضماني الذكي',
    brandAlt: 'Damani Smart',
    brandTagline: 'لوحة تحكم المستهلك',
    brandTaglineMerchant: 'بوابة المنشآت والشركات',
    switchLangShort: 'EN',
    switchLangFull: 'English',
    switchLangAria: 'التبديل إلى اللغة الإنجليزية',
    langArabic: 'العربية',
    langEnglish: 'English',

    // Nav
    nav: {
      dashboard: 'لوحة التحكم',
      warranties: 'ضماناتي',
      scan: 'مسح الفاتورة',
      add: 'إضافة ضمان',
      claims: 'المطالبات',
      offers: 'العروض',
      rights: 'اعرف حقك',
      promo: 'فيديو تعريفي',
      settings: 'الإعدادات',
      mainMenu: 'القائمة الرئيسية',
      logout: 'تسجيل الخروج',
      close: 'إغلاق',
      save: 'حفظ',
      cancel: 'إلغاء',
      confirm: 'تأكيد',
      delete: 'حذف',
      edit: 'تعديل',
      copy: 'نسخ',
      copied: 'تم النسخ',
      search: 'بحث',
      back: 'رجوع',
      more: 'المزيد',
    },

    // Header
    header: {
      notifications: 'التنبيهات',
      quickScan: 'مسح',
      addWarranty: 'إضافة ضمان',
      roleConsumer: 'حساب فرد',
      roleMerchant: 'بوابة منشأة',
      guestLabel: 'زائر',
      welcomeBack: 'أهلاً بك',
      subtitleDashboard: 'ملخص شامل لجميع ضماناتك وحالة الحماية والرقابة',
      subtitleWarranties: 'تصفح وإدارة جميع الضمانات النشطة والمنتهية والمنقولة',
      subtitleScan: 'فك تشفير ZATCA TLV الكامل وكشف الفواتير المكررة أو المشتبه بها',
      subtitleAdd: 'أدخل بيانات الضمان مع قفل الرقم التسلسلي وكشف التكرار تلقائياً',
      subtitleClaims: 'تتبع طلبات الصيانة والاستبدال والاسترجاع الموثقة',
      subtitleOffers: 'عروض الصيانة وتمديد الضمان المرسلة من المتاجر الموثقة',
      subtitleRights: 'دليل حقوق المستهلك السعودي ونظام الإبلاغ الموثق (1900)',
      subtitlePromo: 'عرض تعريفي شامل لمنصة ضماني الذكي للأفراد والمنشآت',
      subtitleSettings: 'إدارة الملف الشخصي، اللغة، التنبيهات، والنسخ الاحتياطي',
    },

    // Statuses
    warrantyStatus: {
      active: 'ساري',
      warning: 'ينتهي قريباً',
      expired: 'منتهي',
    },
    invoiceStatus: {
      valid: 'ساري',
      replaced: 'مستبدل',
      refunded: 'مسترجع',
    },
    verification: {
      verified: 'فاتورة موثقة',
      warning: 'تحذير: فاتورة غير مكتملة أو مشتبه بها',
      warningShort: 'فاتورة مشتبه بها',
      signaturePresent: 'التوقيع الرقمي متوفر',
      signatureMissing: 'موثّق عبر الرابط المعتمد',
      vatValid: 'الرقم الضريبي مطابق (15 رقماً)',
      vatInvalid: 'الرقم الضريبي ناقص أو غير مطابق',
      taxMatch: 'الضريبة متطابقة (15%)',
      taxMismatch: 'عدم تطابق في قيمة الضريبة',
      tlvTitle: 'نتائج فك تشفير باركود ZATCA (TLV)',
      sellerName: 'اسم البائع',
      vatNumber: 'الرقم الضريبي',
      dateTime: 'التاريخ والوقت',
      totalAmount: 'إجمالي الفاتورة',
      vatAmount: 'قيمة الضريبة',
      digitalSignature: 'التوقيع والتشفير الرقمي',
      decodedTags: 'الوسوم المقروءة',
      notProvided: 'غير متوفر',
    },
    antiFraud: {
      duplicateInvoiceAlert: 'تم رصد فاتورة مكررة مسجلة مسبقاً',
      duplicateInvoiceDesc: 'هذه الفاتورة مطابقة لفاتورة مسجلة مسبقاً (الرقم الضريبي + رقم الفاتورة + التاريخ):',
      duplicateSerialAlert: 'هذا الرقم التسلسلي مسجل مسبقاً في فاتورة/ضمان آخر',
      duplicateSerialDesc: 'لا يمكن تسجيل نفس الرقم التسلسلي/IMEI في أكثر من ضمان نشط واحد:',
      serialLockHint: 'موصى به: يمنع قفل الرقم التسلسلي تكرار تسجيل نفس الجهاز في ضمان آخر.',
      fingerprintLabel: 'بصمة الفاتورة الفريدة',
    },
    transfer: {
      button: 'نقل الضمان لمشترٍ جديد',
      claimButton: 'استلام ضمان منقول',
      modalTitle: 'نقل ملكية الضمان الرسمي',
      modalSubtitle: 'أنشئ رمز QR وكود نقل مؤقت للمشتري الجديد مع حفظ سجل الفاتورة الأصلي لمنع التلاعب.',
      codeLabel: 'كود النقل الفريد',
      expiresLabel: 'صالح لمدة 24 ساعة حتى',
      originalFp: 'بصمة الفاتورة الأصلية (محفوظة)',
      copyCode: 'نسخ كود النقل',
      codeCopied: 'تم نسخ كود النقل',
      generateNew: 'تحديث الكود',
      scanHint: 'اطلب من المشتري الجديد مسح هذا الرمز من شاشة «مسح الفاتورة» أو إدخال الكود عبر «استلام ضمان منقول».',
      badgeTransferred: 'منقول',
      badgePending: 'قيد النقل',
      historyTitle: 'سجل نقل الملكية',
      redeemTitle: 'استلام ضمان منقول',
      redeemSubtitle: 'أدخل كود النقل الذي شاركه البائع لإضافة الضمان إلى حسابك مع الاحتفاظ بسجل الفاتورة الأصلي.',
      redeemPlaceholder: 'مثال: DHM-XXXX أو DHM-ISS-2026-XXXX أو DHM-TR-2026-XXXX',
      redeemSubmit: 'تأكيد استلام الضمان',
      redeemErrorEmpty: 'يرجى إدخال كود نقل صحيح',
      redeemErrorNotFound: 'لم يتم العثور على كود النقل أو أنه منتهي الصلاحية أو مستخدم مسبقاً',
      redeemSuccess: 'تم نقل ملكية الضمان إلى حسابك بنجاح مع الاحتفاظ بسجل الفاتورة الأصلي',
      newOwnerPlaceholder: 'اسم المشتري الجديد (اختياري)',
      cannotTransferClosed: 'لا يمكن نقل ضمان تم استبداله أو استرجاعه',
      alreadyRecorded: 'الفاتورة الأصلية موثقة باسم البائع السابق:',
    },
    serviceHistory: {
      title: 'أرشيف الصيانة المعتمد',
      subtitle: 'سجل عمليات الإصلاح والاستبدال المرتبطة بهذا الضمان',
      empty: 'لا توجد سجلات صيانة مضافة لهذا الضمان بعد.',
      addBtn: 'إضافة سجل صيانة',
      dateLabel: 'تاريخ الصيانة',
      faultLabel: 'وصف العطل',
      faultPlaceholder: 'مثال: تسريب بخار من الصمام أو توقف الشحن',
      statusLabel: 'الحالة',
      saveRecord: 'حفظ السجل',
      statusInRepair: 'قيد الصيانة',
      statusRepaired: 'تم الإصلاح',
      statusReplaced: 'تم الاستبدال',
      repeatedAlertTitle: 'إشعار حق نظامي: عطل متكرر أكثر من مرتين',
      repeatedAlertDesc: 'تكرر العطل التالي ({fault}) عدد ({count}) مرات. وفق أنظمة وزارة التجارة، يحق لك نظاماً المطالبة باستبدال الجهاز أو استرداد كامل المبلغ.',
      requestReplacementBtn: 'تقديم مطالبة استبدال / استرداد',
      reportMinistryBtn: 'إبلاغ وزارة التجارة',
      deleteConfirm: 'حذف هذا السجل',
      validationFault: 'يرجى إدخال وصف العطل',
    },
    ministry: {
      button: 'إبلاغ وزارة التجارة',
      modalTitle: 'إبلاغ وزارة التجارة الموثق',
      modalSubtitle: 'نص بلاغ جاهز ومملوء تلقائياً ببيانات الفاتورة والمنشأة للنسخ أو الاتصال المباشر على 1900.',
      storeLabel: 'اسم المتجر / الوكيل',
      vatLabel: 'الرقم الضريبي',
      invoiceLabel: 'رقم الفاتورة',
      violationLabel: 'نوع المخالفة',
      notesLabel: 'تفاصيل إضافية (اختياري)',
      notesPlaceholder: 'اكتب أي تفاصيل إضافية توضح الواقعة...',
      previewLabel: 'نص البلاغ الجاهز للنسخ',
      copyReport: 'نسخ نص البلاغ',
      copiedReport: 'تم نسخ نص البلاغ بنجاح',
      call1900: 'اتصال مباشر على 1900',
      violations: {
        suspicious_invoice: 'فاتورة غير مكتملة أو مشتبه بها',
        duplicate_invoice: 'فاتورة مكررة مسجلة مسبقاً',
        repeated_fault: 'تكرار العطل أكثر من مرتين (استبدال/استرداد)',
        warranty_refusal: 'رفض أو تأخير تنفيذ الضمان',
        other: 'مخالفة تجارية أخرى',
      } as Record<MinistryViolationType, string>,
    },

    // Dashboard
    dashboard: {
      heroEyebrow: 'ملخص الحماية الرقمية',
      totalProtectedValue: 'إجمالي القيمة المحمية',
      activeCount: 'سارية',
      warningCount: 'تنتهي قريباً',
      expiredCount: 'منتهية',
      totalWarranties: 'إجمالي الضمانات',
      verifiedInvoices: 'فواتير موثقة',
      suspiciousAlerts: 'تنبيهات مشتبه بها',
      transferredCount: 'منقولة',
      upcomingTitle: 'ضمانات تنتهي قريباً',
      recentTitle: 'أحدث الضمانات',
      categoryTitle: 'توزيع الضمانات حسب التصنيف',
      viewAll: 'عرض الكل',
      quickActions: 'إجراءات سريعة',
      emptyWarranties: 'لا توجد ضمانات مضافة بعد',
      itemsUnit: 'ضمان',
      openClaims: 'مطالبات مفتوحة',
      returnWindowTitle: 'ضمن مهلة الاستبدال والاسترجاع (7 أيام)',
      daysLeft: 'متبقي',
    },

    // Scanner
    scanner: {
      title: 'الماسح الضوئي الذكي (ZATCA QR)',
      subtitle: 'افتح الكاميرا أو ارفع صورة فاتورة لفك تشفير حقول TLV الكاملة أو استلام رمز نقل ضمان.',
      startCamera: 'تشغيل الكاميرا',
      stopCamera: 'إيقاف الكاميرا',
      uploadImage: 'رفع صورة فاتورة',
      processing: 'جاري قراءة الرمز وتحليل الفاتورة...',
      cameraUnavailable: 'تعذر الوصول إلى الكاميرا. اسمح بإذن الكاميرا أو ارفع صورة الفاتورة من الاستوديو.',
      draftTitle: 'معاينة بيانات الضمان المستخرجة',
      confirmSave: 'اعتماد وحفظ الضمان',
      rescan: 'مسح فاتورة أخرى',
      transferDetectedTitle: 'تم اكتشاف رمز نقل ضمان رسمي!',
      transferDetectedDesc: 'يمكنك تأكيد استلام هذا الضمان وإضافته لحسابك مباشرة مع حفظ سجل الفاتورة الأصلي.',
      claimTransferNow: 'استلام الضمان الآن',
      productField: 'اسم المنتج',
      brandField: 'العلامة التجارية',
      storeField: 'اسم المتجر / البائع',
      invoiceField: 'رقم الفاتورة',
      vatField: 'الرقم الضريبي (15 رقماً)',
      serialField: 'الرقم التسلسلي / IMEI',
      priceField: 'السعر الإجمالي (ر.س)',
      purchaseField: 'تاريخ الشراء',
      monthsField: 'مدة الضمان (شهر)',
      categoryField: 'التصنيف',
      returnReminder: 'تفعيل تذكير مهلة الاستبدال والاسترجاع (7 أيام)',
    },

    // Form & Warranties
    warranties: {
      searchPlaceholder: 'ابحث باسم المنتج، المتجر، الفاتورة، أو الرقم التسلسلي...',
      allStatuses: 'جميع الحالات',
      allCategories: 'جميع التصنيفات',
      sortExpiry: 'الأقرب انتهاءً',
      sortPurchase: 'الأحدث شراءً',
      sortPrice: 'الأعلى قيمةً',
      sortName: 'الاسم (أ-ي)',
      gridView: 'بطاقات',
      tableView: 'جدول',
      exportCSV: 'تصدير CSV',
      noResults: 'لا توجد ضمانات مطابقة للبحث أو الفلترة.',
      addTitle: 'إضافة ضمان جديد',
      editTitle: 'تعديل بيانات الضمان',
      saveChanges: 'حفظ التعديلات',
      saveWarranty: 'حفظ الضمان',
      serialLabel: 'الرقم التسلسلي (Serial / IMEI)',
      vatLabel: 'الرقم الضريبي (15 رقماً)',
      branchLabel: 'الفرع',
      storePhoneLabel: 'هاتف المتجر أو الصيانة',
      notesLabel: 'ملاحظات إضافية',
      receiptLabel: 'إرفاق صورة أو ملف الفاتورة',
      uploadReceipt: 'اختر ملف الفاتورة',
      removeReceipt: 'إزالة المرفق',
      verifiedStoreBadge: 'بيانات من رمز QR',
      viewDetails: 'التفاصيل',
      printCard: 'طباعة البطاقة',
      createClaim: 'رفع مطالبة',
      callStore: 'اتصال بالمتجر',
      purchaseDate: 'تاريخ الشراء',
      expiryDate: 'تاريخ الانتهاء',
      duration: 'مدة الضمان',
      price: 'القيمة',
      invoiceNo: 'رقم الفاتورة',
      serialNo: 'الرقم التسلسلي',
      elapsed: 'المستهلك من المدة',
    },

    // Settings
    settings: {
      title: 'إعدادات الحساب والتطبيق',
      languageSection: 'لغة التطبيق والواجهة',
      languageSubtitle: 'بدّل فوراً بين العربية (RTL) والإنجليزية (LTR) مع حفظ تفضيلك تلقائياً.',
      profileSection: 'البيانات الشخصية',
      nameLabel: 'الاسم الكامل',
      emailLabel: 'البريد الإلكتروني',
      phoneLabel: 'رقم الجوال',
      cityLabel: 'المدينة',
      alertsSection: 'التنبيهات والاستبدال',
      thresholdLabel: 'التنبيه قبل انتهاء الضمان بـ (يوم)',
      enableAlerts: 'تفعيل تنبيهات انتهاء الضمان',
      backupSection: 'النسخ الاحتياطي والبيانات',
      exportBackup: 'تصدير نسخة احتياطية (JSON)',
      importBackup: 'استيراد نسخة احتياطية',
      resetData: 'إعادة ضبط البيانات',
      saveProfile: 'حفظ الإعدادات',
      savedSuccess: 'تم حفظ الإعدادات بنجاح',
    },

    // Auth Portal
    auth: {
      title: 'منصة ضماني الذكي',
      subtitle: 'إدارة ذكية وموثقة للضمانات والفواتير للأفراد والمنشآت التجارية',
      consumerTab: 'بوابة الأفراد (المستهلك)',
      merchantTab: 'بوابة الشركات والمنشآت',
      consumerTitle: 'دخول الأفراد',
      consumerDesc: 'احفظ ضماناتك، تحقق من باركود ZATCA، انقل الملكية، وارفع مطالباتك.',
      merchantTitle: 'دخول المنشآت والشركات',
      merchantDesc: 'أصدر ضمانات رقمية موثقة، أدر حالات الفواتير، وأرسل عروضك لعملائك.',
      loginMode: 'تسجيل الدخول',
      registerMode: 'إنشاء حساب',
      watchPromo: 'شاهد الفيديو التعريفي (01:32)',
      guestBrowse: 'تصفح كزائر',
      fullName: 'الاسم الكامل',
      companyName: 'اسم المنشأة / المتجر',
      crNumber: 'رقم السجل التجاري',
      branch: 'الفرع الرئيسي',
      city: 'المدينة',
      phone: 'رقم الجوال',
      email: 'البريد الإلكتروني',
      password: 'كلمة المرور',
      rememberMe: 'تذكرني على هذا الجهاز',
      submitLogin: 'دخول',
      submitRegister: 'إنشاء الحساب والدخول',
      securityNote: 'حسابك حقيقي وبياناتك محفوظة تحت حسابك أنت فقط.',
    },

    // Merchant Portal
    merchant: {
      verifiedBadge: 'متجر موثّق بضماني الذكي',
      portalTitle: 'بوابة المنشآت والشركات',
      securityStatsTitle: 'مؤشرات الرقابة ومكافحة التلاعب',
      verifiedInvoicesStat: 'الفواتير الموثقة',
      suspiciousAlertsStat: 'التنبيهات المكررة / المشبوهة',
      transferredWarrantiesStat: 'الضمانات المنقولة',
      issuedWarrantiesStat: 'إجمالي الضمانات الصادرة',
      activeCustomersStat: 'العملاء المسجلون',
      activeOffersStat: 'العروض النشطة',
      branchesStat: 'الفروع المعتمدة',
      lifecycleLabel: 'حالة الفاتورة والضمان',
      lifecycleHint: 'يمنع تحديث الحالة إلى «مستبدل» أو «مسترجع» تكرار المطالبة باسترجاع نفس الفاتورة مرتين.',
      alreadyClosedWarning: 'تنبيه: هذه الفاتورة مسجلة كـ «{status}» — لا يمكن تكرار الاسترجاع.',
      tabs: {
        overview: 'نظرة عامة',
        warranties: 'إصدار وإدارة الضمانات',
        offers: 'العروض والتسويق',
        customers: 'العملاء',
        branches: 'الفروع',
        settings: 'الإعدادات',
      },
      switchToConsumer: 'عرض واجهة المستهلك',
      logout: 'تسجيل الخروج',
      issueNew: 'إصدار ضمان رقمي جديد',
      exportCSV: 'تصدير السجل',
    },

    // Consumer Rights
    rights: {
      title: 'اعرف حقك كمستهلك',
      subtitle: 'ملخص حقوقك النظامية وفق لوائح وزارة التجارة السعودية مع إمكانية رفع بلاغ موثق مباشرة.',
      reportSectionTitle: 'تقديم بلاغ موثق لوزارة التجارة',
      reportSectionDesc: 'اختر إحدى فواتيرك المسجلة لملء نص البلاغ تلقائياً باسم المتجر والرقم الضريبي ورقم الفاتورة.',
      selectWarrantyLabel: 'اختر الضمان/الفاتورة (اختياري)',
      noWarrantySelected: 'بلاغ عام (بدون فاتورة محددة)',
      call1900Title: 'الخط الساخن لبلاغات المستهلك',
    },

    // Offers, Claims, Promo
    offers: {
      title: 'عروض المتاجر الموثقة',
      subtitle: 'استفد من عروض تمديد الضمان والصيانة والخصومات الحصرية.',
      copyCode: 'نسخ الكود',
      validUntil: 'صالح حتى',
      empty: 'لا توجد عروض نشطة حالياً.',
    },
    claims: {
      title: 'سجل المطالبات والشكاوى',
      subtitle: 'إدارة طلبات الصيانة والاستبدال والاسترجاع وتحديث حالاتها.',
      newClaim: 'إنشاء مطالبة جديدة',
      empty: 'لا توجد مطالبات مسجلة بعد.',
      refNo: 'الرقم المرجعي',
    },
    categories: {
      'إلكترونيات': 'إلكترونيات',
      'أجهزة منزلية': 'أجهزة منزلية',
      'أثاث': 'أثاث',
      'سيارات ومركبات': 'سيارات ومركبات',
      'أخرى': 'أخرى',
    } as Record<WarrantyCategory, string>,
    claimStatus: {
      under_review: 'قيد المراجعة',
      approved: 'مقبولة',
      completed: 'مكتملة',
      rejected: 'مرفوضة',
    } as Record<ClaimStatusKey, string>,
    claimType: {
      repair: 'صيانة وإصلاح',
      replacement: 'استبدال المنتج',
      refund: 'استرجاع المبلغ',
    } as Record<ClaimTypeKey, string>,
    offerType: {
      discount: 'خصم خاص',
      extended_warranty: 'تمديد ضمان',
      maintenance: 'صيانة مخفضة',
      bundle: 'باقة شاملة',
    } as Record<OfferTypeKey, string>,
  },

  en: {
    brandName: 'Damani Smart',
    brandAlt: 'ضماني الذكي',
    brandTagline: 'Consumer Dashboard',
    brandTaglineMerchant: 'Business & Merchant Portal',
    switchLangShort: 'عربي',
    switchLangFull: 'العربية',
    switchLangAria: 'Switch language to Arabic',
    langArabic: 'العربية',
    langEnglish: 'English',

    nav: {
      dashboard: 'Dashboard',
      warranties: 'My Warranties',
      scan: 'Scan Invoice',
      add: 'Add Warranty',
      claims: 'Claims',
      offers: 'Offers',
      rights: 'Know Your Rights',
      promo: 'Promo Video',
      settings: 'Settings',
      mainMenu: 'Main Menu',
      logout: 'Sign Out',
      close: 'Close',
      save: 'Save',
      cancel: 'Cancel',
      confirm: 'Confirm',
      delete: 'Delete',
      edit: 'Edit',
      copy: 'Copy',
      copied: 'Copied',
      search: 'Search',
      back: 'Back',
      more: 'More',
    },

    header: {
      notifications: 'Notifications',
      quickScan: 'Scan',
      addWarranty: 'Add Warranty',
      roleConsumer: 'Individual',
      roleMerchant: 'Business Portal',
      guestLabel: 'Guest',
      welcomeBack: 'Welcome back',
      subtitleDashboard: 'Complete overview of your protected warranties and verification alerts',
      subtitleWarranties: 'Browse and manage active, expired, replaced, and transferred warranties',
      subtitleScan: 'Full ZATCA TLV decoding with duplicate & suspicious invoice detection',
      subtitleAdd: 'Register a warranty with automatic Serial Lock & duplicate checks',
      subtitleClaims: 'Track documented repair, replacement, and refund claims',
      subtitleOffers: 'Maintenance & extended warranty offers from verified stores',
      subtitleRights: 'Saudi consumer rights guide & verified Ministry report generator (1900)',
      subtitlePromo: 'Overview video for both individuals and businesses',
      subtitleSettings: 'Manage profile, language, alerts, and local backup',
    },

    warrantyStatus: {
      active: 'Valid',
      warning: 'Expiring Soon',
      expired: 'Expired',
    },
    invoiceStatus: {
      valid: 'Valid',
      replaced: 'Replaced',
      refunded: 'Refunded',
    },
    verification: {
      verified: 'Verified Invoice',
      warning: 'Warning: Incomplete or Suspicious Invoice',
      warningShort: 'Suspicious Invoice',
      signaturePresent: 'Digital signature present',
      signatureMissing: 'Verified via approved link',
      vatValid: 'Valid 15-digit VAT number',
      vatInvalid: 'Missing or invalid VAT number',
      taxMatch: 'VAT matches 15% rate',
      taxMismatch: 'VAT amount mismatch',
      tlvTitle: 'ZATCA TLV Decode Breakdown',
      sellerName: 'Seller Name',
      vatNumber: 'VAT Number',
      dateTime: 'Date & Time',
      totalAmount: 'Invoice Total',
      vatAmount: 'VAT Amount',
      digitalSignature: 'Digital Signature',
      decodedTags: 'Decoded Tags',
      notProvided: 'Not provided',
    },
    antiFraud: {
      duplicateInvoiceAlert: 'Duplicate invoice detected — already registered',
      duplicateInvoiceDesc: 'This invoice matches an existing record (VAT + Invoice No. + Date):',
      duplicateSerialAlert: 'This serial number is already registered in another warranty',
      duplicateSerialDesc: 'The same Serial/IMEI cannot be locked to multiple active warranties:',
      serialLockHint: 'Recommended: Serial Lock prevents registering the same device twice.',
      fingerprintLabel: 'Unique Invoice Key',
    },
    transfer: {
      button: 'Transfer Warranty to New Buyer',
      claimButton: 'Claim Transferred Warranty',
      modalTitle: 'Official Warranty Transfer',
      modalSubtitle: 'Generate a temporary QR code and unique transfer code while preserving the original invoice history.',
      codeLabel: 'Unique Transfer Code',
      expiresLabel: 'Valid for 24h until',
      originalFp: 'Original Invoice Fingerprint (Preserved)',
      copyCode: 'Copy Transfer Code',
      codeCopied: 'Transfer code copied',
      generateNew: 'Regenerate Code',
      scanHint: 'Ask the buyer to scan this QR in "Scan Invoice" or enter the code via "Claim Transferred Warranty".',
      badgeTransferred: 'Transferred',
      badgePending: 'Pending Transfer',
      historyTitle: 'Ownership Transfer History',
      redeemTitle: 'Claim Transferred Warranty',
      redeemSubtitle: 'Enter the transfer code shared by the seller to add this warranty with its original invoice record intact.',
      redeemPlaceholder: 'e.g. DHM-XXXX, DHM-ISS-2026-XXXX or DHM-TR-2026-XXXX',
      redeemSubmit: 'Confirm Transfer',
      redeemErrorEmpty: 'Please enter a valid transfer code',
      redeemErrorNotFound: 'Transfer code not found, expired, or already claimed',
      redeemSuccess: 'Warranty ownership transferred successfully with original invoice history preserved',
      newOwnerPlaceholder: 'New buyer name (optional)',
      cannotTransferClosed: 'Cannot transfer a replaced or refunded warranty',
      alreadyRecorded: 'Original invoice verified from previous owner:',
    },
    serviceHistory: {
      title: 'Certified Service History',
      subtitle: 'Log repair and replacement events tied to this warranty',
      empty: 'No service records added for this warranty yet.',
      addBtn: 'Add Service Record',
      dateLabel: 'Service Date',
      faultLabel: 'Fault Description',
      faultPlaceholder: 'e.g. Steam valve leak or charging failure',
      statusLabel: 'Status',
      saveRecord: 'Save Record',
      statusInRepair: 'In Repair',
      statusRepaired: 'Repaired',
      statusReplaced: 'Replaced',
      repeatedAlertTitle: 'Statutory Right Notice: Fault Repeated > 2 Times',
      repeatedAlertDesc: 'The fault ({fault}) has been logged ({count}) times. Under Ministry of Commerce regulations, you may be entitled to a device replacement or full refund.',
      requestReplacementBtn: 'Request Replacement / Refund',
      reportMinistryBtn: 'Report to Ministry of Commerce',
      deleteConfirm: 'Delete this record',
      validationFault: 'Please enter a fault description',
    },
    ministry: {
      button: 'Report to Ministry of Commerce',
      modalTitle: 'Verified Ministry of Commerce Report',
      modalSubtitle: 'Pre-filled formal complaint ready to copy or call 1900 directly.',
      storeLabel: 'Store / Agent Name',
      vatLabel: 'VAT Number',
      invoiceLabel: 'Invoice Number',
      violationLabel: 'Violation Type',
      notesLabel: 'Additional Details (Optional)',
      notesPlaceholder: 'Describe any additional details...',
      previewLabel: 'Ready-to-Copy Report Text',
      copyReport: 'Copy Report Text',
      copiedReport: 'Report text copied successfully',
      call1900: 'Direct Call 1900',
      violations: {
        suspicious_invoice: 'Incomplete or suspicious invoice',
        duplicate_invoice: 'Duplicate invoice detected',
        repeated_fault: 'Fault repeated more than twice (replace/refund)',
        warranty_refusal: 'Refusal or delay in warranty service',
        other: 'Other commercial violation',
      } as Record<MinistryViolationType, string>,
    },

    dashboard: {
      heroEyebrow: 'Digital Protection Summary',
      totalProtectedValue: 'Total Protected Value',
      activeCount: 'Valid',
      warningCount: 'Expiring',
      expiredCount: 'Expired',
      totalWarranties: 'Total Warranties',
      verifiedInvoices: 'Verified Invoices',
      suspiciousAlerts: 'Suspicious Alerts',
      transferredCount: 'Transferred',
      upcomingTitle: 'Expiring Soon',
      recentTitle: 'Recent Warranties',
      categoryTitle: 'Warranties by Category',
      viewAll: 'View All',
      quickActions: 'Quick Actions',
      emptyWarranties: 'No warranties added yet',
      itemsUnit: 'items',
      openClaims: 'Open Claims',
      returnWindowTitle: 'Within 7-Day Exchange/Return Window',
      daysLeft: 'left',
    },

    scanner: {
      title: 'Smart Scanner (ZATCA QR)',
      subtitle: 'Use the camera or upload an invoice image for full TLV decoding or transfer QR scanning.',
      startCamera: 'Start Camera',
      stopCamera: 'Stop Camera',
      uploadImage: 'Upload Invoice Image',
      processing: 'Reading code and verifying invoice...',
      cameraUnavailable: 'Camera unavailable. Allow camera permission or upload the invoice image instead.',
      draftTitle: 'Extracted Warranty Preview',
      confirmSave: 'Confirm & Save Warranty',
      rescan: 'Scan Another',
      transferDetectedTitle: 'Official Warranty Transfer QR Detected!',
      transferDetectedDesc: 'Confirm claiming this warranty into your account while preserving the original invoice history.',
      claimTransferNow: 'Claim Warranty Now',
      productField: 'Product Name',
      brandField: 'Brand',
      storeField: 'Store / Seller',
      invoiceField: 'Invoice Number',
      vatField: 'VAT Number (15 digits)',
      serialField: 'Serial / IMEI',
      priceField: 'Total Price (SAR)',
      purchaseField: 'Purchase Date',
      monthsField: 'Warranty Duration (months)',
      categoryField: 'Category',
      returnReminder: 'Enable 7-day exchange/return reminder',
    },

    warranties: {
      searchPlaceholder: 'Search by product, store, invoice, or serial number...',
      allStatuses: 'All Statuses',
      allCategories: 'All Categories',
      sortExpiry: 'Expiring Soonest',
      sortPurchase: 'Newest Purchase',
      sortPrice: 'Highest Value',
      sortName: 'Name (A-Z)',
      gridView: 'Cards',
      tableView: 'Table',
      exportCSV: 'Export CSV',
      noResults: 'No warranties match your search or filter.',
      addTitle: 'Add New Warranty',
      editTitle: 'Edit Warranty',
      saveChanges: 'Save Changes',
      saveWarranty: 'Save Warranty',
      serialLabel: 'Serial Number (Serial / IMEI)',
      vatLabel: 'VAT Number (15 digits)',
      branchLabel: 'Branch',
      storePhoneLabel: 'Store / Service Phone',
      notesLabel: 'Additional Notes',
      receiptLabel: 'Attach Invoice Image or PDF',
      uploadReceipt: 'Choose File',
      removeReceipt: 'Remove',
      verifiedStoreBadge: 'Data from QR code',
      viewDetails: 'Details',
      printCard: 'Print Card',
      createClaim: 'File Claim',
      callStore: 'Call Store',
      purchaseDate: 'Purchase Date',
      expiryDate: 'Expiry Date',
      duration: 'Duration',
      price: 'Value',
      invoiceNo: 'Invoice No.',
      serialNo: 'Serial No.',
      elapsed: 'Elapsed',
    },

    settings: {
      title: 'Account & App Settings',
      languageSection: 'App Language & Direction',
      languageSubtitle: 'Switch instantly between Arabic (RTL) and English (LTR). Saved automatically.',
      profileSection: 'Personal Profile',
      nameLabel: 'Full Name',
      emailLabel: 'Email Address',
      phoneLabel: 'Phone Number',
      cityLabel: 'City',
      alertsSection: 'Alerts & Return Window',
      thresholdLabel: 'Warn before expiry (days)',
      enableAlerts: 'Enable warranty expiry alerts',
      backupSection: 'Backup & Data',
      exportBackup: 'Export Backup (JSON)',
      importBackup: 'Import Backup',
      resetData: 'Reset Data',
      saveProfile: 'Save Settings',
      savedSuccess: 'Settings saved successfully',
    },

    auth: {
      title: 'Damani Smart Platform',
      subtitle: 'Verified warranty & invoice management for individuals and businesses',
      consumerTab: 'Individuals (Consumer)',
      merchantTab: 'Companies & Businesses',
      consumerTitle: 'Consumer Login',
      consumerDesc: 'Save warranties, verify ZATCA QR codes, transfer ownership, and file claims.',
      merchantTitle: 'Business Portal Login',
      merchantDesc: 'Issue verified digital warranties, control invoice lifecycle, and send offers.',
      loginMode: 'Sign In',
      registerMode: 'Create Account',
      watchPromo: 'Watch Promo Video (01:32)',
      guestBrowse: 'Browse as Guest',
      fullName: 'Full Name',
      companyName: 'Store / Company Name',
      crNumber: 'CR Number',
      branch: 'Main Branch',
      city: 'City',
      phone: 'Mobile Number',
      email: 'Email Address',
      password: 'Password',
      rememberMe: 'Remember me on this device',
      submitLogin: 'Sign In',
      submitRegister: 'Create Account & Enter',
      securityNote: 'Your real account data is stored under your account only.',
    },

    merchant: {
      verifiedBadge: 'Verified by Damani Smart',
      portalTitle: 'Business & Merchant Portal',
      securityStatsTitle: 'Anti-Fraud & Verification Metrics',
      verifiedInvoicesStat: 'Verified Invoices',
      suspiciousAlertsStat: 'Duplicate / Suspicious Alerts',
      transferredWarrantiesStat: 'Transferred Warranties',
      issuedWarrantiesStat: 'Total Issued Warranties',
      activeCustomersStat: 'Registered Customers',
      activeOffersStat: 'Active Offers',
      branchesStat: 'Verified Branches',
      lifecycleLabel: 'Invoice & Warranty Status',
      lifecycleHint: 'Setting status to Replaced or Refunded locks the invoice to prevent double refund claims.',
      alreadyClosedWarning: 'Alert: This invoice is marked "{status}" — refund cannot be claimed twice.',
      tabs: {
        overview: 'Overview',
        warranties: 'Issue & Manage Warranties',
        offers: 'Offers & Marketing',
        customers: 'Customers',
        branches: 'Branches',
        settings: 'Settings',
      },
      switchToConsumer: 'Switch to Consumer View',
      logout: 'Sign Out',
      issueNew: 'Issue New Digital Warranty',
      exportCSV: 'Export Log',
    },

    rights: {
      title: 'Know Your Rights',
      subtitle: 'Summary of Saudi consumer protection rights with direct verified reporting.',
      reportSectionTitle: 'Submit a Verified Report to Ministry of Commerce',
      reportSectionDesc: 'Select a saved warranty to auto-fill store name, VAT number, and invoice number.',
      selectWarrantyLabel: 'Select Warranty / Invoice (Optional)',
      noWarrantySelected: 'General Report (no specific invoice)',
      call1900Title: 'Consumer Reports Hotline',
    },

    offers: {
      title: 'Verified Store Offers',
      subtitle: 'Exclusive extended warranty, maintenance, and discount offers.',
      copyCode: 'Copy Code',
      validUntil: 'Valid until',
      empty: 'No active offers right now.',
    },
    claims: {
      title: 'Claims & Complaints',
      subtitle: 'Manage repair, replacement, and refund requests.',
      newClaim: 'New Claim',
      empty: 'No claims registered yet.',
      refNo: 'Reference No.',
    },
    categories: {
      'إلكترونيات': 'Electronics',
      'أجهزة منزلية': 'Home Appliances',
      'أثاث': 'Furniture',
      'سيارات ومركبات': 'Automotive',
      'أخرى': 'Other',
    } as Record<WarrantyCategory, string>,
    claimStatus: {
      under_review: 'Under Review',
      approved: 'Approved',
      completed: 'Completed',
      rejected: 'Rejected',
    } as Record<ClaimStatusKey, string>,
    claimType: {
      repair: 'Repair & Maintenance',
      replacement: 'Replacement',
      refund: 'Refund',
    } as Record<ClaimTypeKey, string>,
    offerType: {
      discount: 'Special Discount',
      extended_warranty: 'Extended Warranty',
      maintenance: 'Discounted Service',
      bundle: 'Bundle Offer',
    } as Record<OfferTypeKey, string>,
  },
} as const;

export type TranslationBundle = (typeof translations)['ar'] | (typeof translations)['en'];

interface LanguageContextValue {
  lang: AppLanguage;
  isRTL: boolean;
  dir: 'rtl' | 'ltr';
  setLang: (lang: AppLanguage) => void;
  toggleLang: () => void;
  t: TranslationBundle;
  formatDate: (dateInput: unknown) => string;
  formatSAR: (amount: number | string) => string;
  formatDuration: (months: number) => string;
  formatWarrantyDuration: (w: { months: number; warrantyDays?: number }) => string;
  formatRemaining: (status: WarrantyStatusInfo) => string;
  formatCategory: (category: WarrantyCategory) => string;
  formatWarrantyStatus: (key: WarrantyStatusInfo['key']) => string;
  formatInvoiceStatus: (status?: InvoiceLifecycleStatus) => string;
  formatClaimStatus: (status: ClaimStatusKey) => string;
  formatClaimType: (type: ClaimTypeKey) => string;
  formatServiceStatus: (status: ServiceRecordStatus) => string;
  formatOfferType: (type: OfferTypeKey) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(() => loadLanguagePreference());

  useEffect(() => {
    const dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    document.title = lang === 'ar' ? 'ضماني الذكي | Smart Dhamani' : 'Damani Smart | ضماني الذكي';
    saveLanguagePreference(lang);
  }, [lang]);

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'ar' ? 'en' : 'ar'));
  }, []);

  const value = useMemo<LanguageContextValue>(() => {
    const t = translations[lang];
    const isRTL = lang === 'ar';
    const dir = isRTL ? 'rtl' : 'ltr';

    return {
      lang,
      isRTL,
      dir,
      setLang,
      toggleLang,
      t,
      formatDate: (dateInput) => {
        if (isRTL) return formatArabicDate(dateInput);
        const date = coerceStoredDate(dateInput);
        if (!date) return '—';
        return date.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          timeZone: 'UTC',
        });
      },
      formatSAR: (amount) => {
        if (isRTL) return formatSARAr(amount);
        const numeric = typeof amount === 'string' ? Number.parseFloat(amount) : amount;
        if (!Number.isFinite(numeric) || numeric <= 0) return '—';
        return `${numeric.toLocaleString('en-US', {
          minimumFractionDigits: numeric % 1 === 0 ? 0 : 2,
          maximumFractionDigits: 2,
        })} SAR`;
      },
      formatDuration: (months) => {
        if (isRTL) return formatDurationArabic(months);
        if (months === 1) return '1 month';
        if (months === 12) return '1 year (12 months)';
        if (months === 24) return '2 years (24 months)';
        if (months === 36) return '3 years (36 months)';
        return `${months} months`;
      },
      formatWarrantyDuration: (w) => {
        const days = typeof w?.warrantyDays === 'number' && w.warrantyDays > 0 ? Math.trunc(w.warrantyDays) : 0;
        if (days > 0) return isRTL ? formatDurationDaysArabic(days) : days === 1 ? '1 day' : `${days} days`;
        return isRTL ? formatDurationArabic(Number(w?.months) || 0) : (Number(w?.months) === 1 ? '1 month' : `${Number(w?.months) || 0} months`);
      },
      formatRemaining: (status) => {
        if (isRTL) return formatRemainingText(status);
        if (status.key === 'expired') {
          const ago = Math.abs(status.remainDays);
          if (ago === 0) return 'Expired today';
          if (ago === 1) return 'Expired 1 day ago';
          return `Expired ${ago} days ago`;
        }
        if (status.remainDays === 0) return 'Expires today';
        if (status.remainDays === 1) return '1 day remaining';
        return `${status.remainDays} days remaining`;
      },
      formatCategory: (category) => t.categories[category] ?? category,
      formatWarrantyStatus: (key) => t.warrantyStatus[key],
      formatInvoiceStatus: (status = 'valid') => t.invoiceStatus[status] ?? t.invoiceStatus.valid,
      formatClaimStatus: (status) => t.claimStatus[status],
      formatClaimType: (type) => t.claimType[type],
      formatServiceStatus: (status) => {
        if (status === 'in_repair') return t.serviceHistory.statusInRepair;
        if (status === 'replaced') return t.serviceHistory.statusReplaced;
        return t.serviceHistory.statusRepaired;
      },
      formatOfferType: (type) => t.offerType[type],
    };
  }, [lang, setLang, toggleLang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
}

export const LanguageToggleButton: React.FC<{
  variant?: 'header' | 'light' | 'pill';
  className?: string;
}> = ({ variant = 'header', className = '' }) => {
  const { t, toggleLang } = useLanguage();

  const styleClass =
    variant === 'header'
      ? 'border border-white/30 bg-white/12 text-white hover:bg-white/22'
      : variant === 'pill'
        ? 'border border-[#dcebe2] bg-[#f4f7f5] text-[#0f4c2c] hover:bg-[#e8f5ee]'
        : 'border border-[#dcebe2] bg-white text-[#0f4c2c] hover:bg-[#f4f7f5]';

  return (
    <button
      type="button"
      onClick={toggleLang}
      aria-label={t.switchLangAria}
      title={t.switchLangAria}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${styleClass} ${className}`}
    >
      <Globe className="h-3.5 w-3.5" />
      <span>{t.switchLangShort}</span>
    </button>
  );
};
