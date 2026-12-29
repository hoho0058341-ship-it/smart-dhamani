import { useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { MessageCircle, MessageSquareText, Printer, QrCode, ScanLine, X } from 'lucide-react';
import { DEFAULT_WARRANTY_TERMS_AR, DEFAULT_WARRANTY_TERMS_EN, encodeSmartWarrantyQr } from '../utils/smartWarrantyQr';
import { buildIssuedAcceptUrl, buildSmsIssuedUrl, buildWhatsAppIssuedUrl } from '../utils/transferLink';
import { normalizeSaudiPhone } from '../utils/phoneAuth';
import { generateBackupClaimCode } from '../services/warrantyTransferService';
import { publishTransferCode } from '../services/cloudSync';
import { auth } from '../firebase';
import type { Warranty } from '../types/warranty';
import { QuickChips } from './QuickChips';
import { CustomerQRScannerModal } from './CustomerQRScannerModal';
import { applyOptionalDefaults, OPTIONAL_PLACEHOLDER_AR, OPTIONAL_PLACEHOLDER_EN } from '../utils/quickChips';

export function SmartWarrantyQrIssuer({sellerName,vatNumber,phone,merchantCR,city,address,isEn,onNotify}:{sellerName:string;vatNumber?:string;phone?:string;merchantCR?:string;city?:string;address?:string;isEn:boolean;onNotify:(m:string,t?:'success'|'error')=>void}){
 const [open,setOpen]=useState(false); const [show,setShow]=useState(false); const [qr,setQr]=useState('');
 const [customerPhone,setCustomerPhone]=useState(''); const [sharing,setSharing]=useState(false);
 // One published one-time link per issued barcode, reused by WhatsApp + SMS.
 const linkRef=useRef<string>('');
 const [f,setF]=useState({company:sellerName||'',vat:vatNumber||'',cr:merchantCR||'',contact:phone||'',city:city||'',address:address||'',invoiceNo:'',productName:'',partNumber:'',brand:'',months:'24',days:'',terms:isEn?DEFAULT_WARRANTY_TERMS_EN:DEFAULT_WARRANTY_TERMS_AR,total:'',tax:'',serial:'',quantity:'1'});
 const [serialScanOpen,setSerialScanOpen]=useState(false);
 const productRef=useRef<HTMLInputElement|null>(null);
 const brandRef=useRef<HTMLInputElement|null>(null);
 const eff=applyOptionalDefaults({product:f.productName,brand:f.brand,invoice:f.invoiceNo},isEn?'en':'ar').fields;
 const payload=useMemo(()=>encodeSmartWarrantyQr({invoiceNo:eff.invoice,productName:eff.product,partNumber:f.partNumber,brand:eff.brand,warrantyMonths:f.days?undefined:Number(f.months)||undefined,warrantyDays:f.days?Number(f.days):undefined,terms:f.terms,total:f.total,taxAmount:f.tax||undefined,serialNumber:f.serial,quantity:Number(f.quantity)||undefined,sellerName:f.company,vatNumber:f.vat,phone:f.contact,merchantCR:f.cr,city:f.city,address:f.address,issuedAt:new Date().toISOString()}),[f,eff]);
 const gen=async()=>{
  try{linkRef.current='';setQr(await QRCode.toDataURL(payload,{width:640,margin:2,errorCorrectionLevel:'M',color:{dark:'#0f5132',light:'#ffffff'}}));setShow(true);}catch{onNotify(isEn?'Could not generate QR':'تعذّر توليد الباركود','error');}};
 const printLabel=()=>{const w=window.open('','_blank');if(!w)return;w.document.write(`<html dir="rtl"><head><title>ضماني الذكي</title></head><body style="font-family:sans-serif;text-align:center;padding:24px"><h2 style="color:#0f5132">ضماني الذكي — باركود الضمان</h2><p>${f.company} · ${eff.product}</p><p>فاتورة ${eff.invoice}${f.partNumber?` · قطعة ${f.partNumber}`:''}</p><img src="${qr}" style="width:320px;height:320px"/><p>امسح الرمز بتطبيق ضماني الذكي لحفظ الضمان</p><script>window.onload=()=>window.print()<\/script></body></html>`);w.document.close();};
 // Publish the one-time 24h accept link first (same transfers/{code}
 // mechanism as store issuance); never share a link that would fail.
 const ensureLink=async():Promise<string>=>{
  if(linkRef.current)return linkRef.current;
  const uid=auth.currentUser?.uid;
  if(!uid)throw new Error('auth');
  const code=generateBackupClaimCode();
  const now=new Date(); const expiresAt=new Date(now.getTime()+24*60*60*1000).toISOString();
  const warranty:Warranty={id:`sd1-${now.getTime()}-${code.slice(-4).toLowerCase()}`,product:eff.product,brand:eff.brand,store:f.company.trim(),invoice:eff.invoice,partNumber:f.partNumber.trim()||undefined,serialNumber:f.serial.trim()||undefined,quantity:Number(f.quantity)||undefined,taxAmount:f.tax.trim()||undefined,storePhone:f.contact.trim()||undefined,merchantCR:f.cr.trim()||undefined,merchantCity:f.city.trim()||undefined,merchantAddress:f.address.trim()||undefined,warrantyTerms:f.terms.trim()||undefined,purchase:now.toISOString().slice(0,10),months:f.days?0:Number(f.months)||0,warrantyDays:f.days?Number(f.days):undefined,price:f.total.trim(),category:'أخرى',notes:'',issuedByMerchant:true,deliveryStatus:'pending_claim',claimCode:code,claimExpiresAt:expiresAt,consumerPhone:normalizeSaudiPhone(customerPhone)||undefined,consumerAcceptanceStatus:'pending_acceptance',vatNumber:f.vat.trim()||undefined,createdAt:now.toISOString()};
  await publishTransferCode(uid,{code,warrantyId:warranty.id,warrantySnapshot:warranty,fromOwner:f.company.trim(),originalInvoiceFingerprint:'',createdAt:now.toISOString(),expiresAt});
  linkRef.current=buildIssuedAcceptUrl(code);
  return linkRef.current;
 };
 const share=async(channel:'whatsapp'|'sms')=>{
  if(sharing)return;
  const normalized=normalizeSaudiPhone(customerPhone);
  if(!normalized){onNotify(isEn?'Enter a valid customer mobile (05xxxxxxxx)':'أدخل رقم جوال عميل صحيح (05xxxxxxxx)','error');return;}
  setSharing(true);
  try{
   const url=await ensureLink();
   const target=channel==='whatsapp'
     ? buildWhatsAppIssuedUrl(f.company,eff.product,url,isEn?'en':'ar',normalized)
     : buildSmsIssuedUrl(f.company,eff.product,url,normalized,isEn?'en':'ar');
   window.open(target,'_blank','noopener,noreferrer');
   onNotify(isEn?'One-time link (24h) ready to send':'رابط مرة واحدة (24 ساعة) جاهز للإرسال');
  }catch{
   onNotify(isEn?'Could not publish the temporary link. Sign in with the store account and retry.':'تعذّر نشر الرابط المؤقت. سجّل دخولك بحساب المتجر وحاول مرة أخرى.','error');
  }finally{setTimeout(()=>setSharing(false),1500);}
 };
 const inp="w-full rounded-xl border border-[#cce2d5] bg-white px-3 py-2.5 text-[13px] font-semibold text-[#0f2e20]";
 const fields:[keyof typeof f,string,string][]=[['company','اسم الشركة / المتجر','Company / store name'],['vat','الرقم الضريبي (15 رقماً)','VAT number (15 digits)'],['cr','السجل التجاري','Commercial registration'],['contact','رقم تواصل المنشأة','Business contact'],['city','المدينة','City'],['address','العنوان / الحي','Address / district'],['invoiceNo','رقم الفاتورة','Invoice No'],['productName','اسم المنتج / الصنف','Product'],['partNumber','رقم القطعة','Part Number'],['serial','الرقم التسلسلي / IMEI','Serial Number / IMEI'],['quantity','الكمية','Quantity'],['brand','العلامة التجارية','Brand'],['months','مدة الضمان بالأشهر','Warranty months'],['days','أو بالأيام (اختياري)','Or days'],['terms','شروط الضمان (تلقائي وقابل للتعديل)','Terms (auto, editable)'],['total','الإجمالي شامل الضريبة','Total incl. VAT'],['tax','قيمة الضريبة','VAT amount']];
 return <section className="dhamani-card border border-[#e3efe8] bg-white p-5">
  <button type="button" onClick={()=>setOpen(!open)} className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0f5132] px-3 text-[14px] font-extrabold text-white"><QrCode className="h-5 w-5"/>{isEn?'Issue Smart Warranty Barcode':'إصدار باركود ضمان'}</button>
  {open&&<div className="mt-4 space-y-3">
   <p className="text-[12px] text-[#5d786a]">{isEn?'All establishment and invoice fields are shown, prefilled from your business account, and sent complete to the customer. Review before issuing.':'كل خانات المنشأة والفاتورة ظاهرة ومعبأة من حساب منشأتك، وتُرسل كاملة للعميل. راجعها قبل الإصدار.'}</p>
   <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">{fields.map(([k,ar,en])=><div key={k}><label className="text-[12px] font-bold text-[#33523f]">{isEn?en:ar}{k==='serial'?<span className="mt-1 flex gap-2"><input className={inp+' min-w-0 flex-1'} value={f[k]} placeholder={isEn?OPTIONAL_PLACEHOLDER_EN:OPTIONAL_PLACEHOLDER_AR} onChange={e=>{setF({...f,[k]:e.target.value});}}/><button type="button" aria-label={isEn?'Scan serial barcode':'مسح باركود الرقم التسلسلي'} onClick={()=>setSerialScanOpen(true)} className="grid min-h-[44px] w-[48px] shrink-0 place-items-center rounded-xl border border-[#b7dcc6] bg-[#e8f5ee] text-[#0f5132]"><ScanLine className="h-5 w-5"/></button></span>:<input ref={k==='productName'?productRef:k==='brand'?brandRef:undefined} className={inp} value={f[k]} placeholder={['productName','brand','invoiceNo','partNumber','contact','months'].includes(k)?(isEn?OPTIONAL_PLACEHOLDER_EN:OPTIONAL_PLACEHOLDER_AR):undefined} onChange={e=>{setF({...f,[k]:e.target.value});}} inputMode={['months','days','total','tax','quantity'].includes(k)?'decimal':undefined}/>}</label>{k==='productName'&&<QuickChips storeName={f.company} field="product" value={f.productName} isEn={isEn} inputRef={productRef} onPick={v=>setF({...f,productName:v})}/>}{k==='brand'&&<QuickChips storeName={f.company} field="brand" value={f.brand} isEn={isEn} inputRef={brandRef} onPick={v=>setF({...f,brand:v})}/>}</div>)}</div>
   <div className="flex flex-wrap items-center gap-1.5"><span className="text-[12px] font-bold text-[#33523f]">{isEn?'Quick duration:':'مدة سريعة:'}</span>{[1,7,30].map(d=><button key={d} type="button" onClick={()=>{setF({...f,days:String(d),months:''});}} className={`min-h-[34px] rounded-lg px-3 text-[12px] font-bold ${f.days===String(d)?'bg-[#0f5132] text-white':'bg-[#edf6f0] text-[#33523f]'}`}>{isEn?(d===1?'1 day':`${d} days`):d===1?'يوم واحد':d===30?'30 يوماً':`${d} أيام`}</button>)}{[6,12,24].map(m=><button key={m} type="button" onClick={()=>{setF({...f,months:String(m),days:''});}} className={`min-h-[34px] rounded-lg px-3 text-[12px] font-bold ${!f.days&&f.months===String(m)?'bg-[#0f5132] text-white':'bg-[#edf6f0] text-[#33523f]'}`}>{isEn?`${m} months`:`${m} شهراً`}</button>)}</div>
   <button type="button" onClick={gen} className="min-h-[46px] w-full rounded-xl bg-[#198754] text-[13px] font-extrabold text-white">{isEn?'Show on screen for customer':'عرض على الشاشة للعميل'}</button>
  </div>}
  {show&&qr&&<div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/60 p-4" role="dialog" aria-modal="true"><div className="my-auto w-full max-w-sm rounded-3xl bg-white p-5 text-center">
   <button type="button" aria-label="close" onClick={()=>setShow(false)} className="float-start rounded-full bg-[#edf6f0] p-2"><X className="h-4 w-4"/></button>
   <h3 className="text-[17px] font-extrabold text-[#0f5132]">{isEn?'Smart Warranty Barcode':'باركود الضمان الذكي'}</h3>
   <p className="mt-1 text-[12.5px] text-[#5d786a]">{f.company} · {eff.product} · {eff.invoice}</p>
   <img src={qr} alt="SD1 QR" className="mx-auto mt-3 h-72 w-72 max-w-full"/>
   <p className="text-[12px] text-[#5d786a]">{isEn?'Customer scans with Smart Dhamani to save the warranty':'يمسح العميل بتطبيق ضماني الذكي لحفظ الضمان'}</p>
   <label className="mt-4 block text-start text-[12px] font-bold text-[#33523f]">{isEn?'Customer mobile for WhatsApp / SMS':'رقم جوال العميل لواتساب / رسالة نصية'}
    <input className={inp} value={customerPhone} onChange={e=>setCustomerPhone(e.target.value)} inputMode="tel" dir="ltr" placeholder="05xxxxxxxx"/>
   </label>
   <p className="mt-1.5 text-[11px] text-[#5d786a]">{isEn?'Both send the same one-time accept link, valid 24 hours.':'كلاهما يرسل نفس رابط القبول، صالح مرة واحدة لمدة 24 ساعة.'}</p>
   <div className="mt-3 grid grid-cols-2 gap-2">
    <button type="button" disabled={sharing} onClick={()=>void share('whatsapp')} className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-[#25D366] text-[13px] font-extrabold text-white disabled:opacity-60"><MessageCircle className="h-4 w-4"/>{isEn?'WhatsApp':'مشاركة واتساب'}</button>
    <button type="button" disabled={sharing} onClick={()=>void share('sms')} className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-[#198754] text-[13px] font-extrabold text-white disabled:opacity-60"><MessageSquareText className="h-4 w-4"/>{isEn?'SMS':'رسالة نصية'}</button>
   </div>
   <button type="button" onClick={printLabel} className="mt-3 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0f5132] text-[13px] font-extrabold text-white"><Printer className="h-4 w-4"/>{isEn?'Print / download label':'طباعة / تحميل الملصق'}</button>
   <a href={qr} download="smart-warranty-qr.png" className="mt-2 block text-[12px] font-bold text-[#198754]">{isEn?'Download PNG':'تحميل الصورة'}</a>
  </div></div>}
  <CustomerQRScannerModal isOpen={serialScanOpen} onDetected={()=>undefined} serialMode onRawValue={value=>{setF(prev=>({...prev,serial:value}));onNotify(isEn?'Serial number read successfully':'تمت قراءة الرقم التسلسلي بنجاح');}} onClose={()=>setSerialScanOpen(false)} title={isEn?'Scan serial / IMEI barcode':'مسح باركود الرقم التسلسلي / IMEI'} subtitle={isEn?'Point the camera at the device or box barcode (Code 128 / Code 39 / QR / EAN)':'وجّه الكاميرا لباركود الجهاز أو الكرتون (Code 128 / Code 39 / QR / EAN)'}/>
 </section>;
}
