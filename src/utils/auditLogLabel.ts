/**
 * Arabic labels for warranty audit-log actions (UI only: the stored
 * action codes never change, so old records keep rendering correctly).
 */
const AUDIT_LABELS_AR: Record<string, string> = {
  issued_link_accepted: 'تم قبول الضمان الصادر من التاجر',
  warranty_issued: 'تم إصدار الضمان من المنشأة',
  warranty_transferred: 'تم نقل الضمان لمشترٍ جديد',
  transfer_accepted: 'تم قبول نقل الضمان',
  transfer_claimed: 'تم قبول نقل الضمان',
  claim_created: 'تم رفع مطالبة صيانة',
  claim_updated: 'تم تحديث حالة المطالبة',
  notes_updated: 'تم تعديل الملاحظات',
  maintenance_added: 'تم إضافة سجل صيانة جديد',
  consumer_note_updated: 'تحديث الملاحظة الشخصية للمستهلك',
  hidden_from_consumer: 'إخفاء من واجهة المستهلك (السجل الأصلي محفوظ)',
  service_record_added: 'تم إضافة سجل صيانة جديد',
  service_record_deleted: 'حذف سجل صيانة',
  correct_resend: 'تم تصحيح الضمان وإعادة إرساله',
};

const AUDIT_LABELS_EN: Record<string, string> = {
  issued_link_accepted: 'Merchant-issued warranty accepted',
  warranty_issued: 'Warranty issued by the store',
  warranty_transferred: 'Warranty transferred to a new buyer',
  transfer_accepted: 'Warranty transfer accepted',
  transfer_claimed: 'Warranty transfer accepted',
  claim_created: 'Maintenance claim submitted',
  claim_updated: 'Claim status updated',
  notes_updated: 'Notes updated',
  maintenance_added: 'New maintenance record added',
  consumer_note_updated: 'Consumer personal note updated',
  hidden_from_consumer: 'Hidden from consumer view (original kept)',
  service_record_added: 'New maintenance record added',
  service_record_deleted: 'Maintenance record deleted',
  correct_resend: 'Warranty corrected and resent',
};

export function auditLogLabel(action: string | undefined | null, lang: 'ar' | 'en' = 'ar'): string {
  const key = String(action ?? '').trim();
  if (lang === 'en') return AUDIT_LABELS_EN[key] ?? 'Warranty record updated';
  return AUDIT_LABELS_AR[key] ?? 'تم تحديث سجل الضمان';
}
