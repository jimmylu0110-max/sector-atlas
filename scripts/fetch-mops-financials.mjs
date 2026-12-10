// Official latest-quarter income statements (公開資訊觀測站 via TWSE / TPEx OpenAPI), all company types.
// Values are year-to-date (累計); the site converts to single quarters. Amounts in NT$ (OpenAPI is in thousands).
// Writes dist/client/data/mops/latest.json {updatedAt, rows:{"2881.TW":{"2026Q3":{rev,op,ni,eps,type}}}}
import fs from 'node:fs';
const file='dist/client/data/mops/latest.json';fs.mkdirSync('dist/client/data/mops',{recursive:true});
const store=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{rows:{}};
const types=['ci','basi','bd','fh','ins','mim'];
const sources=[...types.map(t=>['https://openapi.twse.com.tw/v1/opendata/t187ap06_L_'+t,'.TW',t]),...types.map(t=>['https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap06_O_'+t,'.TWO',t])];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function get(url){for(let a=0;a<3;a++){try{const r=await fetch(url,{headers:{'user-agent':'Mozilla/5.0 SectorAtlas/1.0',accept:'application/json'},signal:AbortSignal.timeout(60000)});if(r.ok)return await r.json();console.log('HTTP',r.status,url)}catch(e){console.log('ERR',e.message,url)}await sleep(5000*(a+1))}return null}
const num=v=>{const s=String(v??'').replace(/,/g,'').trim();if(!s||s==='-'||s==='--')return null;const n=Number(s);return Number.isFinite(n)?n:null};
const pick=(r,tests)=>{for(const t of tests){const k=Object.keys(r).find(k=>t.test(k));if(k){const v=num(r[k]);if(v!==null)return v}}return null};
let added=0,seen=0;
for(const [url,suffix,type] of sources){
 const data=await get(url);await sleep(1500);if(!Array.isArray(data)){console.log('skip',url);continue}
 for(const r of data){
  const code=String(r['公司代號']||r.SecuritiesCompanyCode||'').trim(),y=Number(r['年度']||r.Year),q=Number(r['季別']||r.Season);
  if(!/^\d{4}$/.test(code)||!(y>100)||!(q>=1&&q<=4))continue;
  const ni=pick(r,[/^淨利（淨?損）歸屬於母公司業主$/,/^淨利（損）歸屬於母公司業主$/,/歸屬於母公司業主/,/^本期淨利（淨損）$/,/^本期稅後淨利（淨損）$/]);
  const row={eps:pick(r,[/基本每股盈餘/]),ni:ni===null?null:ni*1000,type};
  if(type==='ci'||type==='mim'){const rev=pick(r,[/^營業收入$/,/^收益$/]),op=pick(r,[/^營業利益（損失）$/]);row.rev=rev===null?null:rev*1000;row.op=op===null?null:op*1000}
  {const pre=pick(r,[/^稅前淨利（淨損）$/,/繼續營業單位稅前淨利/,/稅前淨利/]),tax=pick(r,[/^所得稅費用（利益）$/,/所得稅費用/]);if(pre!==null)row.pre=pre*1000;if(tax!==null)row.tax=tax*1000}
  if(row.eps===null&&row.ni===null)continue;seen++;
  const sym=code+suffix,key=(y+1911)+'Q'+q;const prev=store.rows[sym]?.[key];
  // 保留細項抓取（fetch-mops-detail）寫入的資產負債、現金流欄位
  const merged={...(prev||{}),...row};if(!prev)merged.seen=new Date(Date.now()+8*3600e3).toISOString().slice(0,10);if(!prev||JSON.stringify(prev)!==JSON.stringify(merged)){(store.rows[sym]??={})[key]=merged;added++}
 }
 console.log(url.split('/').pop(),data.length);
}
if(added){store.updatedAt=new Date().toISOString();fs.writeFileSync(file,JSON.stringify(store))}
console.log('rows seen',seen,'new/changed',added,'companies',Object.keys(store.rows).length);
