import type { ExtractedWarrantyDraft } from './zatcaDecoder';
import { formatAmountEn } from './ocrFields';

export interface SmartWarrantyData {
  invoiceNo: string; productName: string; partNumber?: string; brand?: string;
  warrantyMonths?: number; warrantyDays?: number; terms?: string; total?: string;
  sellerName: string; vatNumber?: string; phone?: string; issuedAt: string;
  merchantCR?: string; city?: string; address?: string;
  serialNumber?: string; quantity?: number; taxAmount?: string;
  productCondition?: 'new' | 'used_under_warranty'; conditionNotes?: string;
  merchantDeclarationAccepted?: boolean; merchantDeclarationVersion?: string;
  merchantHasSerialNumber?: boolean; merchantDeclarationText?: string;
  merchantAcceptedAt?: string; merchantAcceptedByUid?: string;
  platformDisclaimerAccepted?: boolean;
}
/** Default warranty terms (consumer-protection wording), prefilled and editable. */
export const DEFAULT_WARRANTY_TERMS_AR='أي عطل خلال مدة الضمان يُصلح أو يُستبدل أو يُسترجع مجاناً وفق نظام حماية المستهلك.';
export const DEFAULT_WARRANTY_TERMS_EN='Any defect during the warranty period is repaired, replaced or refunded free of charge under consumer protection law.';
const s=(v:unknown,n:number)=>typeof v==='string'?v.trim().slice(0,n):'';
const num=(v:unknown)=>{const n=Number(v);return Number.isFinite(n)&&n>0?n:undefined;};
export function encodeSmartWarrantyQr(d:SmartWarrantyData):string{
  const o:Record<string,string|number>={};
  const put=(k:string,v:string|number|undefined)=>{if(v!==undefined&&v!=='')o[k]=v;};
  put('inv',s(d.invoiceNo,60)); put('p',s(d.productName,120)); put('pn',s(d.partNumber,60));
  put('b',s(d.brand,60)); put('m',num(d.warrantyMonths)); put('d',num(d.warrantyDays));
  put('t',s(d.terms,160)); put('tot',s(d.total,20)); put('s',s(d.sellerName,120));
  put('v',s(d.vatNumber,15)); put('ph',s(d.phone,20)); put('at',s(d.issuedAt,25));
  put('cr',s(d.merchantCR,20)); put('ci',s(d.city,60)); put('ad',s(d.address,120));
  put('sn',s(d.serialNumber,60)); put('q',num(d.quantity)); put('tax',s(d.taxAmount,20));
  return `SD1:${JSON.stringify(o)}`;
}
export function decodeSmartWarrantyQr(text:string):SmartWarrantyData|null{
  const t=text.trim(); if(!t.startsWith('SD1:'))return null;
  try{const o=JSON.parse(t.slice(4)); if(!o||typeof o!=='object')return null;
    const d:SmartWarrantyData={invoiceNo:s(o.inv,60),productName:s(o.p,120),partNumber:s(o.pn,60)||undefined,brand:s(o.b,60)||undefined,warrantyMonths:num(o.m),warrantyDays:num(o.d),terms:s(o.t,160)||undefined,total:s(o.tot,20)||undefined,sellerName:s(o.s,120),vatNumber:s(o.v,15)||undefined,phone:s(o.ph,20)||undefined,issuedAt:s(o.at,25),merchantCR:s(o.cr,20)||undefined,city:s(o.ci,60)||undefined,address:s(o.ad,120)||undefined,serialNumber:s(o.sn,60)||undefined,quantity:num(o.q),taxAmount:s(o.tax,20)||undefined,
      // Merchant declaration contract fields, literal names when present.
      productCondition:o.productCondition==='new'||o.productCondition==='used_under_warranty'?o.productCondition:undefined,
      conditionNotes:s(o.conditionNotes,1000)||undefined,
      merchantDeclarationAccepted:o.merchantDeclarationAccepted===true?true:undefined,
      merchantDeclarationVersion:s(o.merchantDeclarationVersion,20)||undefined,
      merchantHasSerialNumber:typeof o.merchantHasSerialNumber==='boolean'?o.merchantHasSerialNumber:undefined,
      merchantDeclarationText:s(o.merchantDeclarationText,4000)||undefined,
      merchantAcceptedAt:s(o.merchantAcceptedAt,64)||undefined,
      merchantAcceptedByUid:s(o.merchantAcceptedByUid,128)||undefined,
      platformDisclaimerAccepted:o.platformDisclaimerAccepted===true?true:undefined};
    return d.productName&&d.sellerName?d:null;
  }catch{return null;}
}
export function buildDraftFromSmartQr(d:SmartWarrantyData):ExtractedWarrantyDraft{
  const date=/^\d{4}-\d{2}-\d{2}/.exec(d.issuedAt)?.[0]||'';
  const time=/T(\d{2}:\d{2})/.exec(d.issuedAt)?.[1];
  return {store:d.sellerName,branch:'',product:d.productName,brand:d.brand||'',months:d.warrantyMonths?String(d.warrantyMonths):'',warrantyDays:d.warrantyDays,price:formatAmountEn(d.total),purchase:date,invoiceTime:time,invoice:d.invoiceNo,serialNumber:d.serialNumber||'',partNumber:d.partNumber||'',storePhone:d.phone||'',terms:d.terms||'',vatAmount:d.taxAmount,category:'أخرى',verifiedStore:false,source:'smart_qr',vatNumber:d.vatNumber,merchantCR:d.merchantCR,merchantCity:d.city,merchantAddress:d.address,verificationStatus:'verified',verificationIssues:[],
    productCondition:d.productCondition,conditionNotes:d.conditionNotes,
    merchantDeclarationAccepted:d.merchantDeclarationAccepted,
    merchantDeclarationVersion:d.merchantDeclarationVersion,
    merchantHasSerialNumber:d.merchantHasSerialNumber,
    merchantDeclarationText:d.merchantDeclarationText,
    merchantAcceptedAt:d.merchantAcceptedAt,
    merchantAcceptedByUid:d.merchantAcceptedByUid,
    platformDisclaimerAccepted:d.platformDisclaimerAccepted};
}
