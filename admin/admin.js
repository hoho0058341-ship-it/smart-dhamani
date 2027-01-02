/* لوحة حسن الحربي — إدارة ضماني الذكي
   مبنية على نموذج البيانات الحقيقي للمشروع (انظر DATA-MODEL.md):
   - المنشآت: users/{uid} حيث role == 'merchant' (merchantName, merchantCR, vatNumber, activity, phone, email)
   - ضمانات المنشأة الأصلية: users/{uid}/warranties/{id}
   - النقل: transferHistory[] داخل الضمان (لا يوجد حقل transferCount مخزّن — يُحسب)
   - الرقم التسلسلي: serialNumber · مرجع الفاتورة: invoice / invoiceFingerprint
   خصوصية الأفراد: قائمة بيضاء صارمة للحقول المعروضة — لا أسماء/جوالات/بريد أفراد أبداً. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function maskUid(uid) { uid = String(uid || ''); return uid ? '••' + uid.slice(-4) : '••'; }
  function maskSerial(s) { s = String(s || ''); if (!s) return '—'; return s.length <= 4 ? '••••' : '••••' + s.slice(-4); }
  function fmtDate(v) { if (!v) return '—'; var d = new Date(v); return isNaN(d) ? String(v) : d.toLocaleDateString('ar-SA'); }
  var ORDINALS = ['الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر'];
  function ordinal(n) { return (n >= 1 && n <= 10) ? ORDINALS[n - 1] : 'رقم ' + n; }
  /* يطابق ownerOrder.ts في التطبيق: النقل المكتمل فقط هو ما له transferredAt */
  function transferCountOf(w) {
    var h = (w && w.transferHistory) || [];
    return h.filter(function (e) { return e && typeof e.transferredAt === 'string' && e.transferredAt.length > 0; }).length;
  }
  function ownerOrderOf(w) { return 1 + transferCountOf(w); }

  /* ================= الحالة ================= */
  var state = {
    mode: 'live',            // 'live' | 'mock'
    role: null,              // 'admin' | 'reviewer' | 'investor_demo'
    uid: null,
    merchants: [],           // {uid, data}
    reports: [],             // adminReports + manualConfirmBlocks (مقنّعة عند العرض)
    audit: [],
    kpi: null,
    filter: 'active',
    expanded: {},            // uid -> {warranties:[...]}
    investor: false,
  };

  var cfg = window.SDM_ADMIN_FIREBASE_CONFIG || {};
  var cfgReady = cfg.apiKey && cfg.apiKey.indexOf('PASTE_') !== 0 && typeof firebase !== 'undefined';
  var auth = null, db = null;
  if (cfgReady) {
    try {
      if (!firebase.apps.length) firebase.initializeApp(cfg);
      auth = firebase.auth(); db = firebase.firestore();
    } catch (e) { cfgReady = false; }
  }
  if (!cfgReady || new URLSearchParams(location.search).get('mock') === '1') {
    state.mode = 'mock';
  }

  /* ================= بيانات وهمية للمعاينة ================= */
  var MOCK = {
    merchants: [
      { uid: 'mockUidMerchantA001', data: { role: 'merchant', merchantName: 'منشأة تجريبية للإلكترونيات', merchantCR: '1010999001', vatNumber: '300100200300003', activity: 'إلكترونيات وأجهزة منزلية', email: 'a@example.com', phone: '0500000001', createdAt: '2026-11-02T10:00:00Z', verified: true, verifiedAt: '2026-12-01T09:00:00Z' } },
      { uid: 'mockUidMerchantB002', data: { role: 'merchant', merchantName: 'متجر تجريبي للجوالات', merchantCR: '1010999002', vatNumber: '300100200300010', activity: 'جوالات واتصالات', email: 'b@example.com', phone: '0500000002', createdAt: '2026-12-10T10:00:00Z', proofRequested: true, proofRequestedAt: '2026-12-28T11:00:00Z' } },
      { uid: 'mockUidMerchantC003', data: { role: 'merchant', merchantName: 'محل تجريبي موقوف', merchantCR: '1010999003', vatNumber: '300100200300028', activity: 'أجهزة منزلية', email: 'c@example.com', phone: '0500000003', createdAt: '2026-10-05T10:00:00Z', suspended: true, suspendReason: 'اشتباه تزوير ضمانات أو فواتير', suspendedAt: '2026-12-20T08:30:00Z' } },
      { uid: 'mockUidMerchantD004', data: { role: 'merchant', merchantName: 'منشأة تجريبية جديدة', merchantCR: '1010999004', vatNumber: '', activity: 'ذهب ومجوهرات وساعات', email: 'd@example.com', phone: '0500000004', createdAt: '2026-12-30T10:00:00Z' } },
    ],
    warrantiesByMerchant: {
      mockUidMerchantA001: [
        { id: 'w1', product: 'لابتوب', invoice: 'DHM-2027-0004', serialNumber: 'SN-LAP-778899', transferHistory: [] },
        { id: 'w2', product: 'غسالة ملابس', invoice: 'DHM-2027-0005', serialNumber: 'SN-WSH-112233', transferHistory: [{ transferredAt: '2026-12-15T10:00:00Z' }] },
        { id: 'w3', product: 'شاشة تلفاز', invoice: 'DHM-2027-0005', serialNumber: 'SN-TV-445566', transferHistory: [{ transferredAt: '2026-12-18T10:00:00Z' }, { transferredAt: '2026-12-25T10:00:00Z' }] },
      ],
      mockUidMerchantB002: [
        { id: 'w4', product: 'جوال ذكي', invoice: 'DHM-2027-0100', serialNumber: 'SN-PHN-990011', transferHistory: [] },
      ],
      mockUidMerchantC003: [
        { id: 'w5', product: 'ثلاجة', invoice: 'DHM-2026-0777', serialNumber: 'SN-FRG-334455', transferHistory: [{ transferredAt: '2026-11-01T10:00:00Z' }] },
      ],
      mockUidMerchantD004: [],
    },
    reports: [
      { id: 'r1', source: 'adminReports', kind: 'duplicate_serial', serialNumber: 'SN-FRG-334455', invoiceRef: 'DHM-2026-0777', merchantCR: '1010999003', merchantName: 'محل تجريبي موقوف', status: 'open', createdAt: '2026-12-21T09:00:00Z', consumerRef: 'userMockXyZ1234' },
      { id: 'r2', source: 'adminReports', kind: 'duplicate_invoice', serialNumber: '', invoiceRef: 'DHM-2027-0005', merchantCR: '1010999001', merchantName: 'منشأة تجريبية للإلكترونيات', status: 'open', createdAt: '2026-12-29T09:00:00Z', consumerRef: 'userMockAbC9876' },
      { id: 'b1', source: 'manualConfirmBlocks', merchantName: 'متجر تجريبي للجوالات', blockKey: 'phone:0500000999', reason: 'محاولات تأكيد يدوي متكررة مرفوضة', createdAt: '2026-12-27T14:00:00Z', consumerUid: 'consumerMockQwEr555' },
    ],
    audit: [
      { id: 'a1', action: 'merchant_suspended', merchantCR: '1010999003', byRole: 'admin', at: '2026-12-20T08:30:00Z', details: 'اشتباه تزوير ضمانات أو فواتير' },
      { id: 'a2', action: 'merchant_verified', merchantCR: '1010999001', byRole: 'admin', at: '2026-12-01T09:00:00Z', details: '' },
    ],
    transfersTotal: 5,
  };

  /* ================= الدخول والصلاحيات ================= */
  function show(view) {
    ['authView', 'deniedView', 'panelView'].forEach(function (v) { $(v).classList.toggle('hidden', v !== view); });
    $('logoutBtn').classList.toggle('hidden', view !== 'panelView');
  }
  function deny() {
    state.role = null;
    if (state.mode === 'live' && auth && auth.currentUser) auth.signOut().catch(function () {});
    show('deniedView');
  }
  /* ملاحظة: لا توجد أي طرق بديلة للدخول (لا قائمة UID إقلاعية ولا claims
     وحدها) — بوابة adminGate أعلاه هي الطريق الوحيد في الوضع الحي. */
  function enterPanel(role, uid) {
    state.role = role; state.uid = uid;
    $('roleChip').textContent = 'الدور: ' + role;
    $('roleChip').classList.remove('hidden');
    show('panelView');
    applyRoleVisibility();
    loadAll();
  }
  function applyRoleVisibility() {
    // reviewer: مراجعة المنشآت فقط · investor_demo: مؤشرات مجمعة فقط · admin: الكل
    $('merchantsSection').classList.toggle('hidden', state.role === 'investor_demo');
    $('reportsSection').classList.toggle('hidden', state.role !== 'admin');
    $('auditSection').classList.toggle('hidden', state.role !== 'admin');
    $('kpiSection').classList.toggle('hidden', state.role === 'reviewer');
    var ro = state.role !== 'admin';
    document.querySelectorAll('.admin-action').forEach(function (b) { b.disabled = ro; });
  }

  /* ================= بوابة الإدارة المشتركة (تشديد 2027-01-02) =================
     الدخول للحيّ مقصور على حساب الإدارة المعتمد وحده بثلاثة عوامل مجتمعة:
     بريد رسمي مطابق + role:"admin" في مستنده + جواله المطابق بعد التطبيع.
     أي فشل = رفض فوري وتسجيل خروج دون تلميح أي عامل فشل. */
  function normalizePhoneSA(v) {
    var d = String(v == null ? '' : v).replace(/\D/g, '');
    if (!d) return '';
    if (d.indexOf('00966') === 0) d = d.slice(5);
    else if (d.indexOf('966') === 0) d = d.slice(3);
    if (d.charAt(0) === '0') d = d.slice(1);
    return d ? '+966' + d : '';
  }
  function adminGate(user, profile) {
    var a = window.SDM_ADMIN_ALLOWLIST;
    if (!a || !user || !profile) return false;
    if (a.uid && user.uid !== a.uid) return false;
    var em = String(user.email || '').trim().toLowerCase();
    if (!em || em !== String(a.email || '').trim().toLowerCase()) return false;
    if (profile.role !== 'admin') return false;
    var ph = normalizePhoneSA(profile.phone);
    if (!ph || ph !== normalizePhoneSA(a.phone)) return false;
    return true;
  }

  /* ================= التحميل ================= */
  function loadAll() {
    if (state.mode === 'mock') {
      state.merchants = MOCK.merchants.slice();
      state.reports = MOCK.reports.slice();
      state.audit = MOCK.audit.slice();
      state.expanded = {};
      Object.keys(MOCK.warrantiesByMerchant).forEach(function (k) {
        state.expanded[k] = { warranties: MOCK.warrantiesByMerchant[k] };
      });
      computeKpi(MOCK.transfersTotal);
      renderAll();
      return;
    }
    // حي: المنشآت من users حيث role == merchant
    db.collection('users').where('role', '==', 'merchant').get().then(function (snap) {
      state.merchants = snap.docs.map(function (d) { return { uid: d.id, data: d.data() }; });
      renderMerchants(); computeKpiLive();
    }).catch(function (e) { merchantMsg('تعذر تحميل المنشآت: ' + e.message, true); });
    db.collection('adminReports').orderBy('createdAt', 'desc').limit(100).get().then(function (snap) {
      state.reports = snap.docs.map(function (d) { var x = d.data(); x.id = d.id; x.source = 'adminReports'; return x; });
      return db.collection('manualConfirmBlocks').orderBy('createdAt', 'desc').limit(100).get();
    }).then(function (snap) {
      if (snap) snap.docs.forEach(function (d) { var x = d.data(); x.id = d.id; x.source = 'manualConfirmBlocks'; state.reports.push(x); });
      renderReports(); computeKpiLive();
    }).catch(function () { renderReports(); });
    db.collection('auditLog').orderBy('at', 'desc').limit(100).get().then(function (snap) {
      state.audit = snap.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; });
      renderAudit();
    }).catch(function () { renderAudit(); });
  }
  function merchantWarranties(uid) { return (state.expanded[uid] && state.expanded[uid].warranties) || null; }
  function issuedCount(m) { var w = merchantWarranties(m.uid); return w ? w.length : (m._issuedCount != null ? m._issuedCount : null); }
  function merchantTransfers(m) { var w = merchantWarranties(m.uid); if (!w) return null; return w.reduce(function (s, x) { return s + transferCountOf(x); }, 0); }
  function reportedCRs() { var s = {}; state.reports.forEach(function (r) { if (r.merchantCR) s[r.merchantCR] = true; }); return s; }

  function computeKpi(transfersTotal) {
    var totalW = 0, totalT = 0;
    state.merchants.forEach(function (m) { var c = issuedCount(m); if (c != null) totalW += c; var t = merchantTransfers(m); if (t != null) totalT += t; });
    var ver = state.merchants.filter(function (m) { return m.data.verified === true; }).length;
    var sus = state.merchants.filter(function (m) { return m.data.suspended === true; }).length;
    state.kpi = {
      totalWarranties: totalW,
      totalMerchants: state.merchants.length,
      verifiedMerchants: ver,
      suspendedMerchants: sus,
      totalTransfers: transfersTotal != null ? transfersTotal : totalT,
      reportsCount: state.reports.length,
      verifiedPct: state.merchants.length ? Math.round(ver / state.merchants.length * 100) : 0,
      transferPerWarranty: totalW ? Math.round((totalT / totalW) * 100) / 100 : 0,
    };
    renderKpi();
  }
  function computeKpiLive() {
    // أعداد دقيقة من الخادم حيث أمكن، مع إبقاء أعداد العينات للتحويلات
    var totalW = 0, pending = state.merchants.length, totalT = 0;
    if (!pending) { computeKpi(0); return; }
    state.merchants.forEach(function (m) {
      db.collection('users/' + m.uid + '/warranties').get().then(function (snap) {
        m._issuedCount = snap.size; totalW += snap.size;
        state.expanded[m.uid] = { warranties: snap.docs.slice(0, 200).map(function (d) { var x = d.data(); x.id = d.id; return x; }) };
        totalT += state.expanded[m.uid].warranties.reduce(function (s, x) { return s + transferCountOf(x); }, 0);
      }).catch(function () {}).then(function () { if (--pending === 0) { computeKpi(totalT); renderMerchants(); } });
    });
  }

  /* ================= العرض ================= */
  function renderAll() { renderKpi(); renderMerchants(); renderReports(); renderAudit(); }
  function renderKpi() {
    var k = state.kpi; if (!k) return;
    var cards = [
      ['إجمالي الضمانات الصادرة', k.totalWarranties, ''],
      ['إجمالي المنشآت', k.totalMerchants, ''],
      ['منشآت موثّقة', k.verifiedMerchants, k.verifiedPct + '% من المنشآت'],
      ['منشآت موقوفة', k.suspendedMerchants, ''],
      ['عمليات النقل المكتملة', k.totalTransfers, 'متوسط ' + k.transferPerWarranty + ' لكل ضمان'],
      ['بلاغات / تعارضات مفتوحة', k.reportsCount, ''],
    ];
    $('kpiGrid').innerHTML = cards.map(function (c) {
      return '<div class="kpi"><div class="num">' + c[1] + '</div><div class="lbl">' + c[0] + '</div>' +
        (c[2] ? '<div class="pct">' + c[2] + '</div>' : '') + '</div>';
    }).join('');
  }
  function alias(i) { return 'منشأة #' + (i + 1); }
  function verifyBadge(label, ok) {
    return '<span class="badge ' + (ok ? 'ok' : 'grey') + '">' + label + ': ' + (ok ? 'مؤكد' : 'غير مسجل') + '</span>';
  }
  function merchantCard(m, idx) {
    var d = m.data, rep = reportedCRs();
    var cnt = issuedCount(m), tr = merchantTransfers(m);
    var status = d.suspended === true ? '<span class="badge bad">موقوفة</span>'
      : d.verified === true ? '<span class="badge ok">موثّقة ✓</span>'
      : d.proofRequested === true ? '<span class="badge warn">بانتظار إثبات</span>'
      : '<span class="badge grey">قيد المراجعة</span>';
    var html = '<article class="merchant' + (d.suspended === true ? ' suspended' : '') + '" data-uid="' + esc(m.uid) + '">';
    html += '<div class="head"><div style="flex:1;min-width:180px">' +
      '<div class="name"><span class="biz-name">' + esc(d.merchantName || '—') + '</span><span class="inv-alias">' + alias(idx) + '</span></div>' +
      '<div class="meta">السجل التجاري: <span class="mono biz-cr">' + esc(d.merchantCR || '—') + '</span>' +
      ' <button class="btn small ghost biz-cr" data-copy="' + esc(d.merchantCR || '') + '">نسخ</button>' +
      (rep[d.merchantCR] ? ' · <span class="badge warn biz-ref">عليها بلاغ</span>' : '') + '</div>' +
      '<div class="meta">النشاط: ' + esc(d.activity || '—') + ' · منذ ' + fmtDate(d.createdAt) + '</div></div>' +
      '<div>' + status + '</div></div>';
    html += '<div class="actions" style="margin-top:8px">' +
      verifyBadge('البريد', d.emailVerified === true) + ' ' + verifyBadge('الجوال', d.phoneVerified === true) +
      '<span class="badge gold">ضمانات صادرة: ' + (cnt == null ? '…' : cnt) + '</span>' +
      '<span class="badge grey">مرات نقل ضماناتها: ' + (tr == null ? '…' : tr) + '</span></div>';
    if (d.suspended === true) {
      html += '<div class="warn-strip">⚠️ هذه المنشأة موقوفة منذ ' + fmtDate(d.suspendedAt) + ' — السبب: ' + esc(d.suspendReason || '—') +
        '. ضمانات عملائها السابقة تبقى مقروءة لأصحابها مع تحذير، ويُمنع إعادة تسجيلها بنفس السجل التجاري.</div>';
    }
    html += '<div class="actions">' +
      (d.verified === true ? '' : '<button class="btn small primary admin-action" data-act="verify" data-uid="' + esc(m.uid) + '">اعتماد (verified)</button>') +
      '<button class="btn small admin-action" data-act="proof" data-uid="' + esc(m.uid) + '">طلب إثبات</button>' +
      (d.suspended === true
        ? '<button class="btn small primary admin-action" data-act="unsuspend" data-uid="' + esc(m.uid) + '">إلغاء التعليق</button>'
        : '<button class="btn small danger admin-action" data-act="suspend" data-uid="' + esc(m.uid) + '">تعليق / حظر</button>') +
      '<button class="btn small" data-act="expand" data-uid="' + esc(m.uid) + '">معاينة الضمانات والنقل</button></div>';
    html += '<div class="detail hidden" id="detail-' + esc(m.uid) + '"></div>';
    html += '</article>';
    return html;
  }
  function filteredMerchants() {
    var rep = reportedCRs();
    var list = state.merchants.slice();
    if (state.filter === 'suspended') list = list.filter(function (m) { return m.data.suspended === true; });
    else if (state.filter === 'reported') list = list.filter(function (m) { return rep[m.data.merchantCR]; });
    else if (state.filter === 'active') list.sort(function (a, b) { return (issuedCount(b) || 0) - (issuedCount(a) || 0); });
    return list;
  }
  function renderMerchants() {
    var list = filteredMerchants();
    $('merchantList').innerHTML = list.length
      ? '<div class="merchants-grid">' + list.map(function (m, i) { return merchantCard(m, state.merchants.indexOf(m)); }).join('') + '</div>'
      : '<div class="empty">لا منشآت في هذا الفلتر.</div>';
    applyRoleVisibility();
  }
  function renderDetail(uid) {
    var box = $('detail-' + uid); if (!box) return;
    var w = merchantWarranties(uid);
    if (!w) { box.innerHTML = '<div class="empty">جارٍ التحميل…</div>'; loadMerchantDetail(uid); return; }
    if (!w.length) { box.innerHTML = '<div class="empty">لا ضمانات صادرة بعد من هذه المنشأة.</div>'; return; }
    // تجميع حسب الفاتورة — عرض مختصر قابل للتوسيع للفواتير متعددة المنتجات
    var byInvoice = {};
    w.forEach(function (x) { var k = x.invoice || x.invoiceNumber || 'بدون رقم فاتورة'; (byInvoice[k] = byInvoice[k] || []).push(x); });
    var html = '<p class="sub" style="margin-bottom:8px">معاينة مختصرة: شارة ترتيب المالك وعدد مرات النقل لكل منتج — دون أي بيانات للعملاء.</p>';
    Object.keys(byInvoice).forEach(function (inv) {
      var items = byInvoice[inv];
      html += '<details class="invoice"><summary>فاتورة <span class="mono">' + esc(inv) + '</span> · ' + items.length + ' منتج</summary><ul>' +
        items.map(function (x) {
          var tc = transferCountOf(x);
          return '<li>' + esc(x.product || x.productName || 'منتج') +
            ' — <span class="badge gold">المالك الحالي: ' + ordinal(ownerOrderOf(x)) + '</span>' +
            ' <span class="badge grey">نُقل ' + tc + (tc === 1 ? ' مرة' : ' مرة') + '</span>' +
            (x.serialNumber ? ' · تسلسلي <span class="mono">' + esc(maskSerial(x.serialNumber)) + '</span>' : '') + '</li>';
        }).join('') + '</ul></details>';
    });
    box.innerHTML = html;
  }
  function loadMerchantDetail(uid) {
    if (state.mode === 'mock') { renderDetail(uid); return; }
    db.collection('users/' + uid + '/warranties').limit(200).get().then(function (snap) {
      state.expanded[uid] = { warranties: snap.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; }) };
      renderDetail(uid); renderMerchants();
    }).catch(function (e) { var b = $('detail-' + uid); if (b) b.innerHTML = '<div class="empty">تعذر التحميل: ' + esc(e.message) + '</div>'; });
  }

  var KIND_LABELS = { duplicate_serial: 'تعارض رقم تسلسلي', duplicate_invoice: 'تعارض مرجع فاتورة', suspicious_invoice: 'فاتورة مشبوهة', repeated_fault: 'عطل متكرر', consumer_report: 'بلاغ عميل', manual_block: 'حظر تأكيد يدوي' };
  function renderReports() {
    if (!state.reports.length) { $('reportList').innerHTML = '<div class="empty">لا بلاغات أو تعارضات مسجلة حالياً.</div>'; return; }
    $('reportList').innerHTML = state.reports.map(function (r, i) {
      if (r.source === 'manualConfirmBlocks') {
        var kind = String(r.blockKey || '').split(':')[0] === 'vat' ? 'رقم ضريبي' : 'جوال';
        return '<div class="report conflict"><b>' + KIND_LABELS.manual_block + '</b> · منشأة: ' +
          '<span class="biz-name">' + esc(r.merchantName || '—') + '</span><span class="inv-alias">منشأة</span>' +
          '<div class="meta" style="color:var(--muted);font-size:13px">مفتاح الحظر: ' + kind + ' (مقنّع) · مستخدم مقنّع ' + esc(maskUid(r.consumerUid)) +
          ' · السبب: ' + esc(r.reason || '—') + ' · ' + fmtDate(r.createdAt) + '</div></div>';
      }
      return '<div class="report conflict"><b>' + esc(KIND_LABELS[r.kind] || 'بلاغ') + '</b>' +
        (r.merchantName ? ' · منشأة: <span class="biz-name">' + esc(r.merchantName) + '</span><span class="inv-alias">منشأة</span>' : '') +
        '<div style="color:var(--muted);font-size:13px">' +
        (r.serialNumber ? 'رقم تسلسلي <span class="mono">' + esc(maskSerial(r.serialNumber)) + '</span> · ' : '') +
        (r.invoiceRef || r.invoice ? 'مرجع فاتورة <span class="mono biz-ref">' + esc(r.invoiceRef || r.invoice) + '</span> · ' : '') +
        (r.merchantCR ? 'سجل تجاري <span class="mono biz-cr">' + esc(r.merchantCR) + '</span> · ' : '') +
        'مُبلِّغ مقنّع ' + esc(maskUid(r.consumerRef)) + ' · الحالة: ' + esc(r.status || 'open') + ' · ' + fmtDate(r.createdAt) + '</div></div>';
    }).join('');
  }
  var AUDIT_LABELS = { merchant_verified: 'اعتماد منشأة', merchant_suspended: 'تعليق منشأة', merchant_unsuspended: 'إلغاء تعليق منشأة', proof_requested: 'طلب إثبات من منشأة' };
  function renderAudit() {
    if (!state.audit.length) { $('auditList').innerHTML = '<div class="empty">لا إجراءات إدارية مسجلة بعد. تُسجَّل هنا تلقائياً إجراءات هذه اللوحة.</div>'; return; }
    $('auditList').innerHTML = state.audit.map(function (a) {
      return '<div class="audit-item"><b>' + esc(AUDIT_LABELS[a.action] || a.action) + '</b>' +
        (a.merchantCR ? '<span>سجل تجاري <span class="mono biz-cr">' + esc(a.merchantCR) + '</span></span>' : '') +
        (a.details ? '<span>' + esc(a.details) + '</span>' : '') +
        '<span>بواسطة: ' + esc(a.byRole || 'admin') + '</span><span class="when">' + fmtDate(a.at) + '</span></div>';
    }).join('');
  }

  /* ================= إجراءات الإدارة ================= */
  function merchantMsg(t, isErr) { var el = $('merchantMsg'); el.textContent = t; el.className = isErr ? 'err' : 'okmsg'; el.classList.remove('hidden'); }
  function auditWrite(entry) {
    entry.at = new Date().toISOString(); entry.byRole = state.role; entry.byUidMasked = maskUid(state.uid);
    if (state.mode === 'mock') { state.audit.unshift(Object.assign({ id: 'a' + Date.now() }, entry)); renderAudit(); return Promise.resolve(); }
    return db.collection('auditLog').add(entry).then(function () { state.audit.unshift(entry); renderAudit(); }).catch(function () {});
  }
  function adminUpdate(uid, fields) {
    if (state.mode === 'mock') {
      var m = state.merchants.find(function (x) { return x.uid === uid; });
      if (m) Object.assign(m.data, fields);
      return Promise.resolve();
    }
    return db.collection('users').doc(uid).set(fields, { merge: true }).then(function () {
      var m = state.merchants.find(function (x) { return x.uid === uid; });
      if (m) Object.assign(m.data, fields);
    });
  }
  var suspendTarget = null;
  function doAction(act, uid) {
    var m = state.merchants.find(function (x) { return x.uid === uid; }); if (!m) return;
    if (act === 'expand') { var b = $('detail-' + uid); if (b) { b.classList.toggle('hidden'); if (!b.classList.contains('hidden')) renderDetail(uid); } return; }
    if (state.role !== 'admin') { merchantMsg('هذا الإجراء للإداري (admin) فقط.', true); return; }
    if (act === 'verify') {
      adminUpdate(uid, { verified: true, verifiedAt: new Date().toISOString(), verifiedBy: maskUid(state.uid) })
        .then(function () { return auditWrite({ action: 'merchant_verified', merchantCR: m.data.merchantCR }); })
        .then(function () { merchantMsg('تم اعتماد المنشأة «' + (m.data.merchantName || '') + '» ✓'); renderMerchants(); computeKpi(state.kpi && state.kpi.totalTransfers); })
        .catch(function (e) { merchantMsg('تعذر الاعتماد: ' + e.message, true); });
    } else if (act === 'proof') {
      adminUpdate(uid, { proofRequested: true, proofRequestedAt: new Date().toISOString() })
        .then(function () { return auditWrite({ action: 'proof_requested', merchantCR: m.data.merchantCR }); })
        .then(function () { merchantMsg('تم تسجيل طلب الإثبات للمنشأة. (الإشعار الفعلي للمنشأة يتم عبر قنوات التطبيق الحالية)'); renderMerchants(); })
        .catch(function (e) { merchantMsg('تعذر طلب الإثبات: ' + e.message, true); });
    } else if (act === 'suspend') {
      suspendTarget = m; $('suspendWho').textContent = (m.data.merchantName || '') + ' — سجل تجاري ' + (m.data.merchantCR || '');
      $('suspendModal').classList.remove('hidden');
    } else if (act === 'unsuspend') {
      adminUpdate(uid, { suspended: false, suspendedAt: null, suspendReason: null, unsuspendedAt: new Date().toISOString() })
        .then(function () { if (state.mode !== 'mock' && m.data.merchantCR) return db.collection('suspendedCRs').doc(String(m.data.merchantCR)).delete().catch(function () {}); })
        .then(function () { return auditWrite({ action: 'merchant_unsuspended', merchantCR: m.data.merchantCR }); })
        .then(function () { merchantMsg('تم إلغاء تعليق المنشأة ✓'); renderMerchants(); computeKpi(state.kpi && state.kpi.totalTransfers); })
        .catch(function (e) { merchantMsg('تعذر إلغاء التعليق: ' + e.message, true); });
    }
  }
  $('suspendCancel').addEventListener('click', function () { $('suspendModal').classList.add('hidden'); suspendTarget = null; });
  $('suspendConfirm').addEventListener('click', function () {
    if (!suspendTarget) return;
    var m = suspendTarget, reason = $('suspendReason').value;
    var fields = { suspended: true, suspendReason: reason, suspendedAt: new Date().toISOString(), suspendedBy: maskUid(state.uid) };
    adminUpdate(m.uid, fields)
      .then(function () {
        if (state.mode !== 'mock' && m.data.merchantCR) {
          return db.collection('suspendedCRs').doc(String(m.data.merchantCR)).set({ merchantUid: m.uid, reason: reason, at: fields.suspendedAt }).catch(function () {});
        }
      })
      .then(function () { return auditWrite({ action: 'merchant_suspended', merchantCR: m.data.merchantCR, details: reason }); })
      .then(function () {
        $('suspendModal').classList.add('hidden'); suspendTarget = null;
        merchantMsg('تم تعليق المنشأة وحظر إعادة تسجيلها بنفس السجل التجاري. ضمانات عملائها السابقة تبقى مقروءة مع تحذير.');
        renderMerchants(); computeKpi(state.kpi && state.kpi.totalTransfers);
      })
      .catch(function (e) { merchantMsg('تعذر التعليق: ' + e.message, true); });
  });

  /* ================= التصدير (أرقام ونسب فقط) ================= */
  function exportSummary() {
    var k = state.kpi || {};
    var out = {
      generatedAt: new Date().toISOString(),
      panel: 'لوحة حسن الحربي — إدارة ضماني الذكي',
      totals: {
        totalWarranties: k.totalWarranties, totalMerchants: k.totalMerchants,
        verifiedMerchants: k.verifiedMerchants, suspendedMerchants: k.suspendedMerchants,
        totalTransfers: k.totalTransfers, openReports: k.reportsCount,
      },
      ratios: { verifiedPct: (k.verifiedPct || 0) + '%', transfersPerWarranty: k.transferPerWarranty || 0 },
    };
    if (!state.investor) {
      out.merchants = state.merchants.map(function (m) {
        return { tradeName: m.data.merchantName || '', crNumber: m.data.merchantCR || '',
          verified: m.data.verified === true, suspended: m.data.suspended === true,
          issuedWarranties: issuedCount(m), transfers: merchantTransfers(m) };
      });
    }
    return out;
  }
  function download(name, text, type) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  $('exportJsonBtn').addEventListener('click', function () {
    download('smart-dhamani-admin-summary.json', JSON.stringify(exportSummary(), null, 2), 'application/json');
  });
  $('exportCsvBtn').addEventListener('click', function () {
    var s = exportSummary(), lines = ['metric,value'];
    Object.keys(s.totals).forEach(function (k) { lines.push(k + ',' + s.totals[k]); });
    Object.keys(s.ratios).forEach(function (k) { lines.push(k + ',' + s.ratios[k]); });
    if (s.merchants) {
      lines.push(''); lines.push('tradeName,crNumber,verified,suspended,issuedWarranties,transfers');
      s.merchants.forEach(function (m) { lines.push([m.tradeName, m.crNumber, m.verified, m.suspended, m.issuedWarranties, m.transfers].join(',')); });
    }
    download('smart-dhamani-admin-summary.csv', '﻿' + lines.join('\n'), 'text/csv');
  });

  /* ================= أحداث عامة ================= */
  $('investorToggle').addEventListener('change', function (e) {
    state.investor = e.target.checked;
    document.body.classList.toggle('investor', state.investor);
  });
  $('merchantFilters').addEventListener('click', function (e) {
    var b = e.target.closest('[data-filter]'); if (!b) return;
    state.filter = b.getAttribute('data-filter');
    document.querySelectorAll('#merchantFilters .btn').forEach(function (x) { x.classList.toggle('active', x === b); });
    renderMerchants();
  });
  $('merchantList').addEventListener('click', function (e) {
    var cp = e.target.closest('[data-copy]');
    if (cp) { var t = cp.getAttribute('data-copy'); if (t && navigator.clipboard) navigator.clipboard.writeText(t); cp.textContent = 'تم النسخ ✓'; setTimeout(function () { cp.textContent = 'نسخ'; }, 1500); return; }
    var b = e.target.closest('[data-act]'); if (b) doAction(b.getAttribute('data-act'), b.getAttribute('data-uid'));
  });
  $('deniedBack').addEventListener('click', function () { show('authView'); });
  $('logoutBtn').addEventListener('click', function () {
    if (state.mode === 'live' && auth) auth.signOut();
    state.role = null; show('authView');
  });

  /* ================= بدء التشغيل ================= */
  if (state.mode === 'mock') {
    $('modeChip').classList.remove('hidden');
    $('mockNotice').classList.remove('hidden');
    $('mockEnter').classList.remove('hidden');
    $('loginForm').classList.add('hidden');
    $('mockEnterBtn').addEventListener('click', function () {
      var r = $('mockRole').value;
      if (r === 'none') { deny(); return; }
      enterPanel(r, 'mockAdminUid0001');
    });
  } else {
    $('loginForm').addEventListener('submit', function (e) {
      e.preventDefault(); $('authErr').classList.add('hidden');
      auth.signInWithEmailAndPassword($('liEmail').value.trim(), $('liPass').value)
        .catch(function (err) { var el = $('authErr'); el.textContent = 'تعذر الدخول: ' + err.message; el.classList.remove('hidden'); });
    });
    auth.onAuthStateChanged(function (user) {
      if (!user) { if (!state.role) show('authView'); return; }
      Promise.all([
        db.collection('users').doc(user.uid).get(),
        user.getIdTokenResult().catch(function () { return { claims: {} }; }),
      ]).then(function (res) {
        var profile = res[0].exists ? res[0].data() : null;
        if (!adminGate(user, profile)) { deny(); return; }
        enterPanel('admin', user.uid);
      }).catch(function () { deny(); });
    });
  }
})();
