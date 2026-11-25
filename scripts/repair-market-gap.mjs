import fs from 'node:fs';
import vm from 'node:vm';
const path='dist/client/market-universe.json';
const data=JSON.parse(fs.readFileSync(path));
const directory=JSON.parse(fs.readFileSync('dist/client/stock-directory.json')).rows;
const source=fs.readFileSync('scripts/refresh-market-universe.mjs','utf8');
const context=vm.createContext({allowed:new Map(directory.map(r=>[r.yahoo,r])),bars:{},number:v=>{const s=String(v??'').replace(/,/g,'').trim();return s&&s!=='--'&&Number.isFinite(Number(s))?Number(s):null}});
vm.runInContext(source.slice(source.indexOf('function accept('),source.indexOf('async function worker()')),context);
const failures=[];
const end=process.argv[2]||new Date(Date.now()+8*3600000).toISOString().slice(0,10),latest=Object.values(data.quotes).map(q=>q.date).filter(Boolean).sort().at(-1),jobs=[];
for(let t=Date.parse(latest+'T00:00:00Z')+86400000;t<=Date.parse(end+'T00:00:00Z');t+=86400000){const d=new Date(t);if(d.getUTCDay()!==0&&d.getUTCDay()!==6)for(const market of ['TWSE','TPEX'])jobs.push([d.toISOString().slice(0,10).replaceAll('-',''),market]);}
for(const date of process.argv.slice(3))if(/^\d{8}$/.test(date))for(const market of ['TWSE','TPEX'])if(!jobs.some(([d,m])=>d===date&&m===market))jobs.push([date,market]);
for(const f of data.repair?.failures||[])if(!['date mismatch','no market table'].includes(f.reason)&&!jobs.some(([d,m])=>d===f.date&&m===f.market))jobs.push([f.date,f.market]);
for(const [date,market]of jobs){
 const slash=date.slice(0,4)+'/'+date.slice(4,6)+'/'+date.slice(6);
 const endpoint=market==='TWSE'?'https://www.twse.com.tw/rwd/zh/afterTrading/MI_INDEX?date='+date+'&type=ALLBUT0999&response=json':'https://www.tpex.org.tw/www/zh-tw/afterTrading/dailyQuotes?date='+slash+'&type=AL&response=json';
 try{const response=await fetch(endpoint,{signal:AbortSignal.timeout(20000)});if(response.status===429){failures.push({date,market,reason:'rate limit'});break}if(!response.ok)throw Error('HTTP '+response.status);context.accept(await response.json(),date,market);console.log('Verified',market,date)}catch(e){failures.push({date,market,reason:e.message});console.log('Unavailable',market,date,e.message)}
}
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const pct=(a,b)=>Number.isFinite(a)&&b>0?(a/b-1)*100:null;
for(const [symbol,updates]of Object.entries(context.bars)){
 const prior=data.quotes[symbol]||{};
 const combined=new Map((prior.bars||[]).map(b=>[b.date,b]));
 for(const bar of updates.values())combined.set(bar.date,bar);
 const bars=[...combined.values()].sort((a,b)=>a.date.localeCompare(b.date)),last=bars.at(-1),previous=bars.slice(-21,-1).map(b=>b.v);
 data.quotes[symbol]={...prior,symbol,currency:'TWD',price:last.c,date:last.date,asOf:Date.parse(last.date+'T13:30:00+08:00')/1000,referencePrice:last.referencePrice,r1:pct(last.c,last.referencePrice),r5:pct(last.c,bars.at(-6)?.c),r20:pct(last.c,bars.at(-21)?.c),r60:pct(last.c,bars.at(-61)?.c),rvol:previous.length===20&&previous.every(Number.isFinite)&&mean(previous)>0?last.v/mean(previous):null,bars,series:bars.map(b=>b.c),adjusted:false,partial:false};
}
data.quoteCount=Object.keys(data.quotes).length;
data.completeTechnicalCount=Object.values(data.quotes).filter(q=>q.bars.length>=65&&Number.isFinite(q.rvol)).length;
data.repair={checkedAt:new Date().toISOString(),failures};
fs.writeFileSync(path,JSON.stringify(data));
console.log(JSON.stringify({quotes:data.quoteCount,technical:data.completeTechnicalCount,failures}));
