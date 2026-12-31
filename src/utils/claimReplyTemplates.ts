/**
 * Ready-made claim texts (v104). Tapping a chip appends the text to what
 * the user already typed — it never clears the field, and the inserted
 * text stays fully editable before sending.
 */
export interface ReplyTemplate {
  labelAr: string;
  labelEn: string;
  textAr: string;
  textEn: string;
}

/** Append `addition` to `current` with a clean separator. */
export function appendTemplateText(current: string, addition: string): string {
  const base = current.trimEnd();
  if (!base) return addition;
  if (base.endsWith(addition)) return current;
  const sep = /[.!؟?،:؛]$/.test(base) ? ' ' : ' — ';
  return base + sep + addition;
}

/** Fault descriptions for the consumer claim form (وصف العطل أو المشكلة). */
export const CLAIM_ISSUE_TEMPLATES: ReplyTemplate[] = [
  {
    labelAr: 'لا يعمل نهائياً',
    labelEn: 'Not working at all',
    textAr: 'أطلب صيانة المنتج تحت الضمان: الجهاز لا يعمل نهائياً ولا يستجيب عند التشغيل. بدأت المشكلة بتاريخ [التاريخ]، وأرجو فحصه وإصلاحه أو استبداله وفق شروط الضمان.',
    textEn: 'I request warranty service: the device does not work at all and does not respond when switched on. The problem started on [date]. Please inspect and repair or replace it under the warranty terms.',
  },
  {
    labelAr: 'يتوقف / ينطفئ',
    labelEn: 'Stops / switches off',
    textAr: 'أطلب صيانة المنتج تحت الضمان: الجهاز يتوقف وينطفئ من تلقاء نفسه أثناء الاستخدام بعد [المدة] تقريباً. أرجو فحص سبب الانطفاء وإصلاحه.',
    textEn: 'I request warranty service: the device stops and switches off by itself during use after about [duration]. Please find the cause and repair it.',
  },
  {
    labelAr: 'صوت غير طبيعي',
    labelEn: 'Abnormal noise',
    textAr: 'أطلب فحص المنتج تحت الضمان: يصدر من الجهاز صوت غير طبيعي (طقطقة / اهتزاز / صرير) عند التشغيل لم يكن موجوداً من قبل. أرجو فحصه فنياً ومعالجة السبب.',
    textEn: 'I request a warranty inspection: the device makes an abnormal noise (clicking / vibration / squeaking) when running that was not there before. Please inspect it and fix the cause.',
  },
  {
    labelAr: 'حرارة زائدة',
    labelEn: 'Overheating',
    textAr: 'أطلب صيانة المنتج تحت الضمان: ترتفع حرارة الجهاز بشكل زائد أثناء الاستخدام العادي، وأخشى أن يتسبب ذلك في تلفه. أرجو فحصه وإصلاح سبب الحرارة.',
    textEn: 'I request warranty service: the device overheats during normal use and I am concerned it may be damaged. Please inspect it and fix the cause of the heat.',
  },
  {
    labelAr: 'ضعف بطارية / شحن',
    labelEn: 'Battery / charging',
    textAr: 'أطلب صيانة المنتج تحت الضمان: البطارية تفرغ بسرعة / الجهاز لا يشحن بشكل طبيعي رغم استخدام الشاحن الأصلي. أرجو فحص البطارية ومنفذ الشحن وإصلاح العطل أو استبدال البطارية.',
    textEn: 'I request warranty service: the battery drains quickly / the device does not charge normally even with the original charger. Please check the battery and charging port and repair or replace the battery.',
  },
  {
    labelAr: 'شاشة / عرض',
    labelEn: 'Screen / display',
    textAr: 'أطلب صيانة المنتج تحت الضمان: توجد مشكلة في الشاشة / العرض (خطوط / بقع / وميض / عدم استجابة للمس) دون أي سقوط أو كسر. أرجو فحص الشاشة وإصلاحها أو استبدالها.',
    textEn: 'I request warranty service: there is a screen/display problem (lines / spots / flickering / touch not responding) with no drop or breakage. Please inspect the screen and repair or replace it.',
  },
  {
    labelAr: 'تسريب',
    labelEn: 'Leakage',
    textAr: 'أطلب صيانة المنتج تحت الضمان: يوجد تسريب من الجهاز أثناء الاستخدام، وقد أوقفت تشغيله حفاظاً على سلامته. أرجو فحص مصدر التسريب وإصلاحه.',
    textEn: 'I request warranty service: the device is leaking during use and I have stopped using it for safety. Please find the source of the leak and repair it.',
  },
  {
    labelAr: 'كسر أو ضرر ظاهر',
    labelEn: 'Visible damage',
    textAr: 'أطلب فحص المنتج وتقييم حالته: يوجد كسر / ضرر ظاهر في [الجزء المتضرر]، وأرجو إفادتي هل يشمله الضمان، وإن لم يشمله فما تكلفة الإصلاح قبل البدء بأي عمل.',
    textEn: 'I request an inspection and assessment: there is visible breakage/damage to [damaged part]. Please advise whether the warranty covers it, and if not, the repair cost before starting any work.',
  },
  {
    labelAr: 'عطل متكرر بعد إصلاح',
    labelEn: 'Fault returned after repair',
    textAr: 'أطلب إعادة صيانة المنتج تحت الضمان: عاد نفس العطل السابق بعد إصلاحه بتاريخ [تاريخ الإصلاح السابق]، وأرجو معالجته نهائياً أو استبدال المنتج وفق شروط الضمان وحماية المستهلك.',
    textEn: 'I request warranty service again: the same previous fault has returned after it was repaired on [previous repair date]. Please fix it permanently or replace the product under the warranty and consumer-protection terms.',
  },
  {
    labelAr: 'فحص / صيانة دورية',
    labelEn: 'Periodic check',
    textAr: 'أطلب حجز فحص وصيانة دورية للمنتج المشمول بالضمان، وأرجو إفادتي بالموعد المناسب وما يلزم إحضاره مع الجهاز.',
    textEn: 'I would like to book a periodic inspection/service for the product under warranty. Please advise a suitable appointment and what I should bring with the device.',
  },
  {
    labelAr: 'طلب استبدال',
    labelEn: 'Request replacement',
    textAr: 'أطلب استبدال المنتج تحت الضمان بسبب عطل مصنعي: [وصف العطل]، والمنتج بحالته الأصلية دون سوء استخدام. أرجو فحصه واستبداله بمنتج مماثل وفق شروط الضمان.',
    textEn: 'I request replacement of the product under warranty due to a manufacturing fault: [fault description]. The product is in its original condition with no misuse. Please inspect it and replace it with an equivalent product under the warranty terms.',
  },
  {
    labelAr: 'طلب استرجاع',
    labelEn: 'Request refund',
    textAr: 'أطلب استرجاع قيمة المنتج وفق نظام حماية المستهلك بسبب [سبب الاسترجاع]، والمنتج بحالته الأصلية مع الفاتورة. أرجو إفادتي بإجراءات الاسترجاع والموعد.',
    textEn: 'I request a refund under consumer-protection rules because [refund reason]. The product is in its original condition with the invoice. Please advise the refund procedure and timing.',
  },
];

/** Short fault phrases for the maintenance-record fault field. */
export const SERVICE_FAULT_TEMPLATES: ReplyTemplate[] = [
  { labelAr: 'لا يعمل', labelEn: 'Not working', textAr: 'لا يعمل نهائياً', textEn: 'Not working at all' },
  { labelAr: 'ينطفئ فجأة', labelEn: 'Switches off', textAr: 'ينطفئ من تلقاء نفسه أثناء الاستخدام', textEn: 'Switches off by itself during use' },
  { labelAr: 'صوت غير طبيعي', labelEn: 'Abnormal noise', textAr: 'صوت غير طبيعي عند التشغيل', textEn: 'Abnormal noise when running' },
  { labelAr: 'حرارة زائدة', labelEn: 'Overheating', textAr: 'ارتفاع حرارة زائد أثناء الاستخدام', textEn: 'Overheating during use' },
  { labelAr: 'بطارية / شحن', labelEn: 'Battery / charging', textAr: 'ضعف بطارية / لا يشحن بشكل طبيعي', textEn: 'Weak battery / not charging normally' },
  { labelAr: 'شاشة / عرض', labelEn: 'Screen / display', textAr: 'مشكلة في الشاشة / العرض', textEn: 'Screen / display problem' },
  { labelAr: 'تسريب', labelEn: 'Leakage', textAr: 'تسريب أثناء الاستخدام', textEn: 'Leakage during use' },
  { labelAr: 'عطل متكرر', labelEn: 'Repeated fault', textAr: 'تكرار نفس العطل بعد إصلاح سابق', textEn: 'Same fault repeated after a previous repair' },
];
