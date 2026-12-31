/**
 * Legal declarations & platform disclaimer (منظومة الإقرارات القانونية).
 * Shared field contract with the merchant app — field names are literal:
 * merchant issuance carries productCondition/conditionNotes/
 * merchantDeclaration*; customer acceptance adds declaration*; a peer
 * transfer keeps the sender's consent in senderDeclaration* so neither
 * party's consent overwrites the other's.
 */
export const DECLARATION_VERSION = 'v1.0';

export type DeclarationType = 'merchant_to_customer' | 'peer_to_peer';
export type ProductCondition = 'new' | 'used_under_warranty';

export interface DeclarationSource {
  serialNumber?: string | null;
  invoice?: string | null;
}

const UNSPECIFIED = new Set(['غير محدد', 'Unspecified', 'غير مسجل', 'غير مسجّل', '-', '—']);

function clean(value?: string | null): string {
  const v = String(value ?? '').trim();
  return UNSPECIFIED.has(v) ? '' : v;
}

export function hasSerial(source: DeclarationSource): boolean {
  return clean(source.serialNumber).length > 0;
}

/** Dynamic matching clause, identical in texts (ب) and (ج). */
export function declarationMatchClause(source: DeclarationSource): string {
  const serial = clean(source.serialNumber);
  if (serial) {
    return `ومطابقة رقمه التسلسلي/IMEI (${serial}) لما هو مدوّن في هذه الفاتورة`;
  }
  const invoice = clean(source.invoice);
  if (invoice) {
    return `ومطابقة نوع المنتج ومواصفاته وكميته لما هو مدوّن في هذه الفاتورة رقم (${invoice})، مع الإقرار بأن المنتج لا يحمل رقماً تسلسلياً مسجلاً`;
  }
  return 'ومطابقة نوع المنتج ومواصفاته وكميته لما هو مدوّن في بيانات هذا الضمان، مع الإقرار بأن المنتج لا يحمل رقماً تسلسلياً مسجلاً';
}

/** Text (ب): customer accepts a merchant-issued warranty. */
export function buildCustomerDeclarationText(source: DeclarationSource): string {
  return `أقرّ أنا الطرف المستلم (العميل) بأنني استلمتُ المنتج الموضح بياناته أعلاه بحالة سليمة ومتفق عليها، وبعد معاينته ${declarationMatchClause(source)}، وأوافق على كافة شروط وأحكام الضمان الموضحة من المنشأة. كما تقرّ المنشأة المصدِرة بصحة جميع البيانات المسجلة وبالتزامها التام بأحكام الضمان والصيانة والاستبدال طوال المدة المحددة وفق أنظمة وزارة التجارة. يُعد هذا القبول الإلكتروني عبر منصة «ضماني الذكي» دليلاً رقمياً معتبراً على تمام التسليم واستحقاق الضمان من التاريخ والوقت الموثقين.\n\nإخلاء مسؤولية المنصة: تُخلي منصة «ضماني الذكي» ومالكها مسؤوليتهما التامة عن أي خلاف أو نزاع ينشأ بين المنشأة والعميل بشأن جودة المنتج، أو عيوب التصنيع، أو قيمة البيع، أو مدى شمول العطل للضمان، أو تأخر الصيانة؛ حيث يقتصر دور المنصة على التوثيق الرقمي وحفظ السجل الإلكتروني فقط دون أن تكون طرفاً في عقد البيع أو الضمان.`;
}

/** Text (ج): peer-to-peer warranty transfer (sender and recipient). */
export function buildPeerDeclarationText(source: DeclarationSource): string {
  return `أقرّ أنا الطرف الأول (البائع/الناقل) بموافقتي على نقل ملكية الضمان المتبقي للمنتج الموضح أعلاه إلى الطرف الثاني (المشتري/المستلم)، وأقرّ بصحة بيانات الفاتورة والمنتج، وبإخلاء مسؤوليتي عن أي استخدام أو مطالبات لاحقة بعد لحظة إتمام هذا التحويل. كما أقرّ أنا الطرف الثاني (المشتري) بمعاينة المنتج على الطبيعة ${declarationMatchClause(source)}، وقبولي استلام ما تبقى من مدة الضمان وفق الشروط الأصلية الصادرة من التاجر أو الوكيل المعتمد. يُعد هذا القبول الإلكتروني إثباتاً رقمياً معتبراً لواقعة النقل في تاريخه ووقته.\n\nإخلاء مسؤولية المنصة: لا تتحمل منصة «ضماني الذكي» أو مالكها أي مسؤولية قانونية أو مالية عن حالة الجهاز الفنية، أو صدق البائع والمشتري، أو إتمام سداد قيمة المبايعة، أو أي احتيال أو عيوب خفية في المنتج؛ ويقتصر دور المنصة على تسجيل واقعة نقل الضمان تقنياً فقط.`;
}

export interface CustomerDeclarationFields {
  declarationAccepted: true;
  declarationType: DeclarationType;
  declarationVersion: string;
  hasSerialNumber: boolean;
  declarationText: string;
  acceptedAt: string;
  acceptedByUid: string;
  acceptedByPhone?: string;
  platformDisclaimerAccepted: true;
}

/**
 * Consent fields saved on the warranty at acceptance. `text` is the exact
 * text shown to the user; when omitted it is regenerated deterministically
 * from the same serial/invoice. acceptedByPhone is omitted (never
 * invented) when no registered phone is known.
 */
export function buildCustomerDeclarationFields(params: {
  type: DeclarationType;
  source: DeclarationSource;
  text?: string;
  uid: string;
  phone?: string | null;
  nowIso: string;
}): CustomerDeclarationFields {
  const phone = clean(params.phone);
  return {
    declarationAccepted: true,
    declarationType: params.type,
    declarationVersion: DECLARATION_VERSION,
    hasSerialNumber: hasSerial(params.source),
    declarationText:
      params.text ||
      (params.type === 'peer_to_peer'
        ? buildPeerDeclarationText(params.source)
        : buildCustomerDeclarationText(params.source)),
    acceptedAt: params.nowIso,
    acceptedByUid: params.uid,
    ...(phone ? { acceptedByPhone: phone } : {}),
    platformDisclaimerAccepted: true,
  };
}

export interface SenderDeclarationFields {
  senderDeclarationAccepted: true;
  senderDeclarationType: 'peer_to_peer';
  senderDeclarationVersion: string;
  senderHasSerialNumber: boolean;
  senderDeclarationText: string;
  senderAcceptedAt: string;
  senderAcceptedByUid: string;
  platformDisclaimerAccepted: true;
}

export function buildSenderDeclarationFields(params: {
  source: DeclarationSource;
  text?: string;
  uid: string;
  nowIso: string;
}): SenderDeclarationFields {
  return {
    senderDeclarationAccepted: true,
    senderDeclarationType: 'peer_to_peer',
    senderDeclarationVersion: DECLARATION_VERSION,
    senderHasSerialNumber: hasSerial(params.source),
    senderDeclarationText: params.text || buildPeerDeclarationText(params.source),
    senderAcceptedAt: params.nowIso,
    senderAcceptedByUid: params.uid,
    platformDisclaimerAccepted: true,
  };
}

/** Every declaration contract field; used to keep them through shaping/merge. */
export const DECLARATION_FIELDS = [
  'productCondition', 'conditionNotes',
  'merchantDeclarationAccepted', 'merchantDeclarationVersion',
  'merchantHasSerialNumber', 'merchantDeclarationText',
  'merchantAcceptedAt', 'merchantAcceptedByUid',
  'declarationAccepted', 'declarationType', 'declarationVersion',
  'hasSerialNumber', 'declarationText', 'acceptedByUid', 'acceptedByPhone',
  'senderDeclarationAccepted', 'senderDeclarationType',
  'senderDeclarationVersion', 'senderHasSerialNumber',
  'senderDeclarationText', 'senderAcceptedAt', 'senderAcceptedByUid',
  'platformDisclaimerAccepted',
] as const;
