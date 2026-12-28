import { useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Printer, QrCode, X } from 'lucide-react';
import { encodeSmartWarrantyQr } from '../utils/smartWarrantyQr';

export function SmartWarrantyQrIssuer({sellerName,vatNumber,phone,isEn,onNotify}:{sellerName:string;vatNumber?:string;phone?:string;isEn:boolean;onNotify:(m:string,t?:'success'|'error')=>void}){
 const [open,setOpen]=useState(false); const [show,setShow]=useState(false); const [qr,setQr]=useState('');
 const [f,setF]=useState({invoiceNo:'',productName:'',partNumber:'',brand:'',months:'24',days:'',terms:'',total:''});
 const payload=useMemo(()=>encodeSmartWarrantyQr({invoiceNo:f.invoiceNo,productName:f.productName,partNumber:f.partNumber,brand:f.brand,warrantyMonths:f.days?undefined:Number(f.months)||undefined,warrantyDays:f.days?Number(f.days):undefined,terms:f.terms,total:f.total,sellerName,vatNumber,phone,issuedAt:new Date().toISOString()}),[f,sellerName,vatNumber,phone]);
 const gen=async()=>{ if(!f.invoiceNo.trim()||!f.productName.trim()){onNotify(isEn?'Enter invoice number and product':'أدخل رقم الفاتورة واسم المنتج','error');return;}
  try{setQr(await QRCode.toDataURL(payload,{width:640,margin:2,errorCorrectionLevel:'M',color:{dark:'#0f5132',light:'#ffffff'}}));setShow(true);}catch{onNotify(isEn?'Could not generate QR':'تعذّر توليد الباركود','error');}};
 const printLabel=()=>{const w=window.open('','_blank');if(!w)return;w.document.write(`<html dir="rtl"><head><title>ضماني الذكي</title></head><body style="font-family:sans-serif;text-align:center;padding:24px"><h2 style="color:#0f5132">ضماني الذكي — باركود الضمان</h2><p>${sellerName} · ${f.productName}</p><p>فاتورة ${f.invoiceNo}${f.partNumber?` · قطعة ${f.partNumber}`:''}</p><img src="${qr}" style="width:320px;height:320px"/><p>امسح الرمز بتطبيق ضماني الذكي لحفظ الضمان</p><script>window.onload=()=>window.print()<\/script></body></html>`);w.document.close();};
 const inp="w-full rounded-xl border border-[#cce2d5] bg-white px-3 py-2.5 text-[13px] font-semibold text-[#0f2e20]";
 const fields:[keyof typeof f,string,string][]=[['invoiceNo','رقم الفاتورة','Invoice No'],['productName','اسم المنتج / الصنف','Product'],['partNumber','رقم القطعة (اختياري)','Part Number'],['brand','العلامة التجارية','Brand'],['months','مدة الضمان بالأشهر','Warranty months'],['days','أو بالأيام (اختياري)','Or days'],['terms','شروط الضمان باختصار','Terms'],['total','الإجمالي شامل الضريبة','Total incl. VAT']];
 return <section className="dhamani-card border border-[#e3efe8] bg-white p-5">
  <button type="button" onClick={()=>setOpen(!open)} className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0f5132] px-3 text-[14px] font-extrabold text-white"><QrCode className="h-5 w-5"/>{isEn?'Issue Smart Warranty Barcode':'إصدار باركود ضمان'}</button>
  {open&&<div className="mt-4 space-y-3">
   <p className="text-[12px] text-[#5d786a]">{sellerName}{vatNumber?` · VAT ${vatNumber}`:''}{phone?` · ${phone}`:''} — {isEn?'added automatically with issue time':'تُضاف تلقائياً مع وقت الإصدار'}</p>
   <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">{fields.map(([k,ar,en])=><label key={k} className="text-[12px] font-bold text-[#33523f]">{isEn?en:ar}<input className={inp} value={f[k]} onChange={e=>setF({...f,[k]:e.target.value})} inputMode={['months','days','total'].includes(k)?'decimal':undefined}/></label>)}</div>
   <button type="button" onClick={gen} className="min-h-[46px] w-full rounded-xl bg-[#198754] text-[13px] font-extrabold text-white">{isEn?'Show on screen for customer':'عرض على الشاشة للعميل'}</button>
  </div>}
  {show&&qr&&<div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" role="dialog" aria-modal="true"><div className="w-full max-w-sm rounded-3xl bg-white p-5 text-center">
   <button type="button" aria-label="close" onClick={()=>setShow(false)} className="float-start rounded-full bg-[#edf6f0] p-2"><X className="h-4 w-4"/></button>
   <h3 className="text-[17px] font-extrabold text-[#0f5132]">{isEn?'Smart Warranty Barcode':'باركود الضمان الذكي'}</h3>
   <p className="mt-1 text-[12.5px] text-[#5d786a]">{sellerName} · {f.productName} · {f.invoiceNo}</p>
   <img src={qr} alt="SD1 QR" className="mx-auto mt-3 h-72 w-72 max-w-full"/>
   <p className="text-[12px] text-[#5d786a]">{isEn?'Customer scans with Smart Dhamani to save the warranty':'يمسح العميل بتطبيق ضماني الذكي لحفظ الضمان'}</p>
   <button type="button" onClick={printLabel} className="mt-4 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0f5132] text-[13px] font-extrabold text-white"><Printer className="h-4 w-4"/>{isEn?'Print / download label':'طباعة / تحميل الملصق'}</button>
   <a href={qr} download="smart-warranty-qr.png" className="mt-2 block text-[12px] font-bold text-[#198754]">{isEn?'Download PNG':'تحميل الصورة'}</a>
  </div></div>}
 </section>;
}
