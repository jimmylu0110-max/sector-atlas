// Restore source observations omitted by the earlier snapshot normalizer.
import {readFileSync,writeFileSync} from 'node:fs';
const raw=JSON.parse(readFileSync('snapshot-raw.json','utf8'));
const file='dist/client/snapshot.json',snapshot=JSON.parse(readFileSync(file,'utf8'));
let observations=0;
for(const [symbol,source] of Object.entries(raw.fundamentals||{})){
 const target=snapshot.fundamentals[symbol];if(!target)continue;
 for(const row of source.timeseries?.result||[])for(const [name,items] of Object.entries(row)){
  const match=name.match(/^(quarterly|trailing)(.+)$/);if(!match||!Array.isArray(items))continue;
  const [,group,field]=match;target[group]??={};
  const points=new Map((target[group][field]||[]).map(r=>[r.date+'|'+r.currency,r]));
  for(const r of items){if(!r.asOfDate||!Number.isFinite(r.reportedValue?.raw))continue;points.set(r.asOfDate+'|'+r.currencyCode,{date:r.asOfDate,value:r.reportedValue.raw,currency:r.currencyCode||null});observations++}
  target[group][field]=[...points.values()].sort((a,b)=>a.date.localeCompare(b.date));
 }
}
writeFileSync(file,JSON.stringify(snapshot));
console.log('Recovered',observations,'source financial observations; capture date',raw.fetchedAt);
