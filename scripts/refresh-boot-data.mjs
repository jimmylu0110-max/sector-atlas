// 每日收盤後更新「開站底稿」：讓網頁一打開就是最新收盤的正確排行，不必先顯示舊資料、也不必再下載大量補資料。
// ① market-universe.json：用 data/days/日期.json（官方收盤檔）把每檔日 K 接到最新交易日（保留最近 102 根）
// ② 之後由工作流程接著跑 build-ranking-seed.mjs、build-weighted-seed.mjs 重算開站排行
import fs from 'node:fs';
const file='dist/client/market-universe.json',daysDir='dist/client/data/days',KEEP=102;
const data=JSON.parse(fs.readFileSync(file,'utf8'));
const days=fs.readdirSync(daysDir).filter(f=>/^\d{4}-\d{2}-\d{2}\.json$/.test(f)).map(f=>f.slice(0,10)).sort();
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length,pct=(a,b)=>b>0?(a/b-1)*100:null;
const lastOf=q=>q.bars?.at(-1)?.date||'';
const minLast=Object.values(data.quotes).map(lastOf).filter(Boolean).sort()[0]||'0000';
let appended=0,touched=new Set();
for(const d of days){if(d<=minLast)continue;const day=JSON.parse(fs.readFileSync(`${daysDir}/${d}.json`,'utf8'));if(!day.quotes||!(day.markets?.TWSE&&day.markets?.TPEx))continue;
 for(const [sym,r] of Object.entries(day.quotes||{})){const q=data.quotes[sym];if(!q?.bars||!Array.isArray(r))continue;if(lastOf(q)>=d)continue;const [o,h,l,c,v,,ref]=r;if(![o,h,l,c].every(Number.isFinite)||c<=0)continue;
  q.bars.push({date:d,o,h,l,c,v:Number.isFinite(v)?v:0,referencePrice:Number.isFinite(ref)?ref:null,adj:null});appended++;touched.add(sym)}}
for(const sym of touched){const q=data.quotes[sym];q.bars.sort((a,b)=>a.date.localeCompare(b.date));if(q.bars.length>KEEP)q.bars=q.bars.slice(-KEEP);const rows=q.bars,last=rows.at(-1),previous=rows.slice(-21,-1).map(b=>b.v);
 Object.assign(q,{price:last.c,date:last.date,asOf:Math.floor(Date.parse(last.date+'T13:30:00+08:00')/1000),referencePrice:last.referencePrice,r1:pct(last.c,last.referencePrice),r5:pct(last.c,rows.at(-6)?.c),r20:pct(last.c,rows.at(-21)?.c),r60:pct(last.c,rows.at(-61)?.c),rvol:previous.length===20&&mean(previous)>0?last.v/mean(previous):null,series:rows.map(b=>b.c),partial:false})}
const latest=Object.values(data.quotes).map(lastOf).sort().at(-1);
data.fetchedAt=new Date().toISOString();data.dates=[...new Set([...(data.dates||[]),...days.filter(d=>d>minLast).map(d=>d.replaceAll('-',''))])].sort().slice(-KEEP);
data.quoteCount=Object.keys(data.quotes).length;data.completeTechnicalCount=Object.values(data.quotes).filter(q=>(q.bars||[]).length>=65).length;
data.bootRefresh={at:data.fetchedAt,latest,appended,symbols:touched.size};
fs.writeFileSync(file,JSON.stringify(data));
console.log('market-universe extended: bars appended',appended,'symbols',touched.size,'latest',latest);
