// 官方季報細項：資產負債與現金流（補 Yahoo 晚到的最新季）。
// ① 證交所／櫃買 OpenAPI t187ap07：歸屬母公司權益（整批）
// ② 公開資訊觀測站 t163sb20 彙總表：營業現金流（累計）、期末現金（整批）
// ③ 公開資訊觀測站個別公司 t164sb03／t164sb05：存貨、有息負債、資本支出（只抓「已申報但還沒抓過」的公司，每次限時）
// 寫回 dist/client/data/mops/latest.json 同一季的 row：eq, cash, ocf, capex（累計）, inv, debt。金額單位：元。
import fs from 'node:fs';import {execFileSync} from 'node:child_process';
const file='dist/client/data/mops/latest.json';
const store=JSON.parse(fs.readFileSync(file,'utf8'));
const sample=process.argv.includes('--sample'),budgetMin=Number(process.argv.find(a=>/^--minutes=/.test(a))?.split('=')[1]||40);
const t0=Date.now(),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const UA={'user-agent':'Mozilla/5.0 SectorAtlas/1.0'};
const num=v=>{const s=String(v??'').replace(/[,\s]/g,'').replace(/^\((.*)\)$/,'-$1');if(!s||s==='-'||s==='--')return null;const n=Number(s);return Number.isFinite(n)?n:null};
const clean=t=>String(t||'').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/[\s　]+/g,'').replace(/-/g,'－').trim();
async function getJson(url){for(let a=0;a<3;a++){try{const r=await fetch(url,{headers:{...UA,accept:'application/json'},signal:AbortSignal.timeout(60000)});if(r.ok)return await r.json();console.log('HTTP',r.status,url)}catch(e){console.log('ERR',e.message,url)}await sleep(4000*(a+1))}return null}
let lastMops=0;
async function mops(ep,body){
 for(let a=0;a<4;a++){const wait=1000-(Date.now()-lastMops);if(wait>0)await sleep(wait);lastMops=Date.now();
  try{const r=await fetch('https://mopsov.twse.com.tw/mops/web/ajax_'+ep,{method:'POST',headers:{...UA,'content-type':'application/x-www-form-urlencoded'},body,signal:AbortSignal.timeout(45000)});const h=await r.text();
   if(r.ok&&!/查詢過於頻繁|Overrun|請稍後再查詢|FOR SECURITY REASONS/i.test(h)){failStreak=0;return h}console.log('MOPS busy',ep,r.status);await sleep(30000*(a+1))}catch(e){console.log('MOPS err',ep,e.message,e.cause?.code||'');
   // 備援：改用系統 curl 連線（不同網路堆疊）
   try{const h=execFileSync('curl',['-s','-m','45','-A','Mozilla/5.0','-X','POST','https://mopsov.twse.com.tw/mops/web/ajax_'+ep,'--data',body],{encoding:'utf8',maxBuffer:64*1024*1024});if(h&&h.length>500&&!/查詢過於頻繁|Overrun|請稍後再查詢/.test(h))return h}catch{}
   await sleep(8000*(a+1))}}
 failStreak++;return null}
let failStreak=0;
const rowsOf=h=>[...h.matchAll(/<tr[\s\S]*?<\/tr>/gi)].map(m=>[...m[0].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map(c=>clean(c[1])));
// 最近一季：latest.json 裡出現最多公司的最新季
const count=new Map();for(const qs of Object.values(store.rows))for(const k of Object.keys(qs))count.set(k,(count.get(k)||0)+1);
const quarters=[...count].filter(([,n])=>n>=200).map(([k])=>k).sort().slice(-2);
console.log('quarters',quarters);
const setField=(sym,key,f,v)=>{if(v===null||v===undefined||!Number.isFinite(v))return false;const row=(store.rows[sym]??={})[key]??={};if(row[f]===v)return false;row[f]=v;return true};
let changed=0;
// ① 權益（OpenAPI 只提供最新一季）
for(const [base,suffix] of [['https://openapi.twse.com.tw/v1/opendata/t187ap07_L_','.TW'],['https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap07_O_','.TWO']])for(const t of ['ci','mim','basi','bd','fh','ins']){
 const d=await getJson(base+t);await sleep(1200);if(!Array.isArray(d))continue;
 for(const r of d){const code=String(r['公司代號']||r.SecuritiesCompanyCode||'').trim(),y=Number(r['年度']),q=Number(r['季別']);if(!/^\d{4}$/.test(code)||!(y>100)||!(q>=1&&q<=4))continue;
  const eq=num(r['歸屬於母公司業主之權益合計']??r['歸屬於母公司業主權益合計']);if(eq!==null&&setField(code+suffix,(y+1911)+'Q'+q,'eq',eq*1000))changed++}}
console.log('after equity',changed);
// ② 現金流彙總（營業現金流、期末現金）
for(const key of quarters){const y=Number(key.slice(0,4))-1911,s=String(Number(key.slice(5))).padStart(2,'0');
 for(const [typek,suffix] of [['sii','.TW'],['otc','.TWO']]){const h=await mops('t163sb20',`encodeURIComponent=1&step=1&firstin=1&off=1&isQuery=Y&TYPEK=${typek}&year=${y}&season=${s}`);if(!h)continue;
  let head=null;for(const c of rowsOf(h)){if(c.includes('公司代號')){head=c;continue}if(!head||!/^\d{4}$/.test(c[0]))continue;const at=l=>{const i=head.findIndex(x=>x.startsWith(l));return i<0?null:num(c[i])};
   const ocf=at('營業活動之淨現金流入'),cash=at('期末現金及約當現金餘額');if(ocf!==null&&setField(c[0]+suffix,key,'ocf',ocf*1000))changed++;if(cash!==null&&setField(c[0]+suffix,key,'cash',cash*1000))changed++}}}
console.log('after cashflow summary',changed);
// ③ 個別公司細項
const DEBT=['短期借款','應付短期票券','一年或一營業週期內到期長期負債','一年內到期長期負債','長期借款','應付公司債','租賃負債－流動','租賃負債－非流動'];
function firstValue(cells){for(const c of cells.slice(1)){const v=num(c);if(v!==null)return v}return null}
function parseBalance(h){const rows=rowsOf(h);let inv=null,debt=0,hits=0;const seen=new Set();for(const c of rows){const l=c[0];if(!l)continue;if(inv===null&&l==='存貨')inv=firstValue(c);const d=DEBT.find(x=>l===x);if(d&&!seen.has(d)){seen.add(d);const v=firstValue(c);if(v!==null){debt+=v;hits++}}}return {inv,debt:hits?debt:(rows.length>20?0:null)}}
function parseCash(h){const flat=h.replace(/<[^>]+>/g,'|').replace(/&nbsp;/g,' ').replace(/[\s\u3000]+/g,'');const m=flat.match(/取得不動產、廠房及設備[^|]*\|+(\(?-?[\d,]+\)?)/);if(m)return num(m[1]);return /營業活動之淨現金/.test(flat)?0:null}
const key=quarters.at(-1);
let todo=Object.entries(store.rows).filter(([sym,qs])=>qs[key]&&['ci','mim'].includes(qs[key].type)&&(qs[key].capex===undefined||qs[key].inv===undefined||qs[key].debt===undefined)).map(([sym])=>sym);
// 產業地圖上的公司優先
{let chainText='';try{chainText=fs.readFileSync('dist/client/chain-data.js','utf8')}catch{}const inChain=new Set(chainText.match(/\b\d{4}\b/g)||[]);todo.sort((a,b)=>(inChain.has(b.split('.')[0])?1:0)-(inChain.has(a.split('.')[0])?1:0))}
if(sample)todo=['2330.TW','1101.TW','3105.TWO','6488.TWO'].filter(s=>store.rows[s]?.[key]);
console.log('detail todo',todo.length,'for',key);
const y=Number(key.slice(0,4))-1911,s=String(Number(key.slice(5))).padStart(2,'0');let done=0;
for(const sym of todo){if(Date.now()-t0>budgetMin*60e3){console.log('time budget reached');break}if(failStreak>=6){console.log('MOPS 連續失敗，這次先停，下次排程再接著抓');break}
 const code=sym.split('.')[0],body=`encodeURIComponent=1&step=1&firstin=1&off=1&queryName=co_id&inpuType=co_id&TYPEK=all&isnew=false&co_id=${code}&year=${y}&season=${s}`;
 const b=await mops('t164sb03',body),c=await mops('t164sb05',body);if(!b&&!c)continue;
 const bal=b?parseBalance(b):{inv:null,debt:null},capex=c?parseCash(c):null;
 if(sample)console.log(sym,JSON.stringify({inv:bal.inv,debt:bal.debt,capex}));
 const row=store.rows[sym][key];
 // 抓不到的項目記 null（代表「已查過、官方表上沒有」），下次不再重抓
 if(b){row.inv=bal.inv===null?null:bal.inv*1000;row.debt=bal.debt===null?null:bal.debt*1000}if(c)row.capex=capex===null?null:capex*1000;changed++;done++}
console.log('detail done',done,'changed',changed);
if(changed&&!sample){store.updatedAt=new Date().toISOString();fs.writeFileSync(file,JSON.stringify(store))}
