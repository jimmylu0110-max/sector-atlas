import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const code=fs.readFileSync('dist/client/research.js','utf8');
const context=vm.createContext({quotes:{},finite:Number.isFinite,avgLast:(a,n)=>a.length>=n?a.slice(-n).reduce((a,b)=>a+b,0)/n:null});
vm.runInContext(code.slice(code.indexOf('function mergeQuoteObservation('),code.indexOf('const technicalDetailCache=')),context);
const bar=(date,c)=>({date,o:c,h:c,l:c,c,v:100});
const merge=context.mergeQuoteObservation;
merge('TEST',{date:'2026-10-13',asOf:13,price:130,bars:[bar('2026-10-08',80),bar('2026-10-13',130)]});
let q=merge('TEST',{date:'2026-10-12',asOf:12,price:120,bars:[bar('2026-10-08',80),bar('2026-10-12',120)]});
assert.deepEqual(Array.from(q.bars,b=>b.date),['2026-10-08','2026-10-12','2026-10-13']);assert.equal(q.price,130);assert.equal(q.date,'2026-10-13');
q=merge('TEST',{date:'2026-10-13',asOf:14,price:131,bars:[bar('2026-10-07',70),bar('2026-10-08',80),bar('2026-10-13',131)]});
assert.equal(q.bars.find(b=>b.date==='2026-10-12').c,120,'equally long incoming history cannot erase a known day');assert.equal(q.price,131);
merge('TEST',{date:'2026-10-13',asOf:13,price:129,bars:[bar('2026-10-13',129)]});assert.equal(context.quotes.TEST.price,131);
// Real published snapshots: a newer live day must not block the October 12 backfill.
const full=JSON.parse(fs.readFileSync('dist/client/market-universe.json','utf8')).quotes;
let count=0;
for(const [symbol,history] of Object.entries(full)){
 const day=history.bars?.find(b=>b.date==='2026-10-12');if(!day)continue;
 merge(symbol,{...history,date:'2099-10-13',asOf:9999999999,bars:history.bars.filter(b=>b.date!=='2026-10-12').concat({...day,date:'2099-10-13'})});
 const result=merge(symbol,history);assert.equal(result.bars.find(b=>b.date==='2026-10-12').c,day.c);assert.equal(result.date,'2099-10-13');count++;
}
assert.equal(count,1951);
const market=fs.readFileSync('dist/client/market-universe.js','utf8');let panels=0;
Object.assign(context,{renderMomentumBoard(){},drawMap(){},renderPanel(){panels++},active:'semi',selectedCompany:'TEST'});
vm.runInContext(market.slice(market.indexOf('function mergeMarketUniverse('),market.indexOf('// A small real-data')),context);
context.mergeMarketUniverse({quotes:full});assert.equal(panels,1,'downloaded history refreshes the open chart too');
console.log(`PASS: October 12 restored from source data for ${count} stocks; newer quotes retained, no duplicate sessions, open chart synchronized`);
