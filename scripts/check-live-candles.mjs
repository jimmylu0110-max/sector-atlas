import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const c=vm.createContext({quotes:{},finite:Number.isFinite,avgLast:(a,n)=>a.length>=n?a.slice(-n).reduce((s,v)=>s+v,0)/n:null});const s=fs.readFileSync('dist/client/research.js','utf8');vm.runInContext(s.slice(s.indexOf('function mergeQuoteObservation('),s.indexOf('const technicalDetailCache=')),c);
c.mergeQuoteObservation('X',{date:'2026-10-14',asOf:1,price:100,bars:[{date:'2026-10-14',o:99,h:101,l:98,c:100,v:1000}]});
c.mergeIntradayCandle('X',{sessionDate:'2026-10-15',asOf:2,price:103,sessionOpen:101,sessionHigh:104,sessionLow:100,currentVolume:1200,status:'open'});assert.equal(c.quotes.X.bars.length,2);assert.equal(c.quotes.X.bars[1].o,101);assert.equal(c.quotes.X.partial,true);
c.mergeIntradayCandle('X',{sessionDate:'2026-10-15',asOf:3,price:105,sessionHigh:106,sessionLow:100,currentVolume:1500,status:'open'});assert.equal(c.quotes.X.bars.length,2);assert.equal(c.quotes.X.bars[1].o,101);assert.equal(c.quotes.X.price,105);
c.mergeIntradayCandle('X',{sessionDate:'2026-10-15',asOf:2,price:102});assert.equal(c.quotes.X.price,105);
c.mergeQuoteObservation('X',{date:'2026-10-14',asOf:1,price:100,bars:[{date:'2026-10-13',c:98}]});assert.equal(c.quotes.X.bars.length,3);assert.equal(c.quotes.X.price,105);
c.mergeIntradayCandle('Y',{sessionDate:'2026-10-15',asOf:2,price:10,status:'open'});assert.equal(c.quotes.Y.bars[0].o,null);assert.equal(c.quotes.Y.bars[0].v,null);
console.log('Live OHLC, same-day replacement, stale rejection, historical preservation, unknown fields verified.');
