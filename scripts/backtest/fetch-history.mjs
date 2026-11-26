// Download official daily quotes and institutional flows for a date range.
// Usage: node scripts/backtest/fetch-history.mjs 2025-09-01 2026-11-26 out-dir
// Reuses the Worker's own parsers so the backtest sees the same fields the site does.
import fs from 'node:fs';import vm from 'node:vm';import path from 'node:path';
const [from,to,out='bt-data']=process.argv.slice(2);fs.mkdirSync(out,{recursive:true});
const src=fs.readFileSync('dist/server/index.js','utf8');
const grab=name=>{const i=src.indexOf('function '+name+'(');if(i<0)throw Error('missing '+name);let d=0,j=src.indexOf('{',i);for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'&&--d===0)return src.slice(i,k+1)}};
const ctx=vm.createContext({});vm.runInContext(['const valid=v=>typeof v==="number"&&Number.isFinite(v);','const pct=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&b!==0?(a/b-1)*100:null;',...['normalizeDailyTrading','normalizeInstitutional','chipReportDate','flowNumber'].map(grab)].join('\n'),ctx);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function get(url){for(let a=0;a<4;a++){try{const r=await fetch(url,{headers:{'user-agent':'Mozilla/5.0 SectorAtlas-backtest/1.0',accept:'application/json'},signal:AbortSignal.timeout(30000)});if(r.ok)return await r.json();console.log('HTTP',r.status,url)}catch(e){console.log('ERR',e.message,url)}await sleep(10000*(a+1))}return null}
const prices={},flows={},log=[];
for(let t=Date.parse(from+'T00:00:00Z');t<=Date.parse(to+'T00:00:00Z');t+=864e5){
 const d=new Date(t);if([0,6].includes(d.getUTCDay()))continue;const iso=d.toISOString().slice(0,10),ymd=iso.replaceAll('-',''),slash=iso.replaceAll('-','/');
 const day={},flow={};let ok=0;
 const tw=await get(`https://www.twse.com.tw/rwd/zh/afterTrading/MI_INDEX?type=ALLBUT0999&response=json&date=${ymd}`);await sleep(3500);
 const tp=await get(`https://www.tpex.org.tw/www/zh-tw/afterTrading/dailyQuotes?type=AL&response=json&date=${encodeURIComponent(slash)}`);await sleep(3500);
 for(const [raw,ex] of [[tw,'TWSE'],[tp,'TPEx']]){try{const rows=ctx.normalizeDailyTrading(raw,ex);for(const [s,r] of Object.entries(rows))if(r.date===iso){day[s]=[r.o,r.h,r.l,r.price,r.volume,r.turnover,r.referencePrice];ok++}}catch(e){}}
 if(!ok){log.push(iso+' closed');console.log(iso,'closed/no data');continue}
 const ft=await get(`https://www.twse.com.tw/rwd/zh/fund/T86?date=${ymd}&selectType=ALLBUT0999&response=json`);await sleep(3500);
 const fp=await get(`https://www.tpex.org.tw/www/zh-tw/insti/dailyTrade?type=Daily&sect=EW&date=${encodeURIComponent(slash)}&response=json`);await sleep(3500);
 let nf=0;for(const [raw,m] of [[ft,'TWSE'],[fp,'TPEX']]){try{const x=ctx.normalizeInstitutional({...raw,date:ctx.chipReportDate(raw?.date)},ymd,m);for(const [c,v] of Object.entries(x.details||{})){flow[c]=[v.foreign,v.trust,v.dealer];nf++}}catch(e){log.push(iso+' flow '+m+' '+e.message)}}
 prices[iso]=day;flows[iso]=flow;console.log(iso,'quotes',ok,'flows',nf);
}
fs.writeFileSync(path.join(out,'prices.json'),JSON.stringify(prices));fs.writeFileSync(path.join(out,'flows.json'),JSON.stringify(flows));fs.writeFileSync(path.join(out,'log.txt'),log.join('\n'));
console.log('days',Object.keys(prices).length);
