// Daily official market files for the site: quotes + institutional flows per trading day.
// Run from GitHub Actions (TWSE/TPEx answer there; they refuse Cloudflare Worker locations).
// Usage: node scripts/fetch-market-days.mjs [days=5] [--force]
// Writes dist/client/data/days/YYYY-MM-DD.json  {date,quotes:{sym:[o,h,l,c,v,turnover,ref]},flows:{code:[foreign,trust,dealer,market]}}
import fs from 'node:fs';import vm from 'node:vm';import path from 'node:path';
const days=Number(process.argv[2])||5,force=process.argv.includes('--force'),dir='dist/client/data/days';fs.mkdirSync(dir,{recursive:true});
const src=fs.readFileSync('dist/server/index.js','utf8');
const grab=name=>{const i=src.indexOf('function '+name+'(');if(i<0)throw Error('missing '+name);let d=0,j=src.indexOf('{',i);for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'&&--d===0)return src.slice(i,k+1)}};
const ctx=vm.createContext({});vm.runInContext(['const valid=v=>typeof v==="number"&&Number.isFinite(v);','const pct=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&b!==0?(a/b-1)*100:null;',...['normalizeDailyTrading','normalizeInstitutional','chipReportDate','flowNumber'].map(grab)].join('\n'),ctx);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function get(url){for(let a=0;a<3;a++){try{const r=await fetch(url,{headers:{'user-agent':'Mozilla/5.0 SectorAtlas/1.0',accept:'application/json'},signal:AbortSignal.timeout(30000)});if(r.ok)return await r.json();console.log('HTTP',r.status,url)}catch(e){console.log('ERR',e.message,url)}await sleep(8000*(a+1))}return null}
const now=new Date(Date.now()+8*3600e3),list=[];for(let t=now.getTime();list.length<days;t-=864e5){const d=new Date(t);if([0,6].includes(d.getUTCDay()))continue;list.push(d.toISOString().slice(0,10))}
let written=0;
for(const iso of list.reverse()){
 const file=path.join(dir,iso+'.json');if(!force&&fs.existsSync(file)){const old=JSON.parse(fs.readFileSync(file,'utf8'));if(old.complete)continue}
 const ymd=iso.replaceAll('-',''),slash=iso.replaceAll('-','/'),quotes={},flows={},markets={};
 const tw=await get(`https://www.twse.com.tw/rwd/zh/afterTrading/MI_INDEX?type=ALLBUT0999&response=json&date=${ymd}`);await sleep(3500);
 const tp=await get(`https://www.tpex.org.tw/www/zh-tw/afterTrading/dailyQuotes?type=AL&response=json&date=${encodeURIComponent(slash)}`);await sleep(3500);
 for(const [raw,ex] of [[tw,'TWSE'],[tp,'TPEx']]){try{const rows=ctx.normalizeDailyTrading(raw,ex);let n=0;for(const [s,r] of Object.entries(rows))if(r.date===iso){quotes[s]=[r.o,r.h,r.l,r.price,r.volume,r.turnover,r.referencePrice];n++}markets[ex]=n>0}catch{markets[ex]=false}}
 if(!markets.TWSE&&!markets.TPEx){console.log(iso,'closed / not published');continue}
 const ft=await get(`https://www.twse.com.tw/rwd/zh/fund/T86?date=${ymd}&selectType=ALLBUT0999&response=json`);await sleep(3500);
 const fp=await get(`https://www.tpex.org.tw/www/zh-tw/insti/dailyTrade?type=Daily&sect=EW&date=${encodeURIComponent(slash)}&response=json`);await sleep(3500);
 for(const [raw,m] of [[ft,'TWSE'],[fp,'TPEX']]){try{const x=ctx.normalizeInstitutional({...raw,date:ctx.chipReportDate(raw?.date)},ymd,m);let n=0;for(const [c,v] of Object.entries(x.details||{})){flows[c]=[v.foreign,v.trust,v.dealer,m];n++}markets['flows'+m]=n>0}catch{markets['flows'+m]=false}}
 const complete=!!(markets.TWSE&&markets.TPEx&&markets.flowsTWSE&&markets.flowsTPEX);
 fs.writeFileSync(file,JSON.stringify({date:iso,complete,markets,quotes,flows,fetchedAt:new Date().toISOString(),source:'TWSE MI_INDEX/T86 · TPEx dailyQuotes/三大法人'}));written++;
 console.log(iso,'quotes',Object.keys(quotes).length,'flows',Object.keys(flows).length,complete?'complete':'partial',JSON.stringify(markets));
}
// index of available days for the site
const files=fs.readdirSync(dir).filter(f=>/^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();fs.writeFileSync(path.join(dir,'index.json'),JSON.stringify({days:files.map(f=>f.slice(0,10)),updatedAt:new Date().toISOString()}));
console.log('written',written,'total days',files.length);
