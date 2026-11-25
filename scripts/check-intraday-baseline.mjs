import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=fs.readFileSync('dist/client/compact-charts.js','utf8');
const context=vm.createContext({finite:Number.isFinite,retainMinuteHistory:(_,r)=>r,intradayVolume:{},quoteFor:()=>({date:'2026-11-17'}),liveMetric:()=>({price:100}),decimal:String,esc:String,Date,Math});
vm.runInContext(source.slice(source.indexOf('function intradayPriceCell('),source.indexOf('const compactRankingCells=')),context);
for(const prices of [[101,103],[97,99],[99,103],[100,100]]){
 context.intradayVolume.TEST={previousClose:100,sessionDate:'2026-11-17',series:prices.map((price,i)=>({minute:i*20,price}))};
 const html=context.intradayPriceCell({yahoo:'TEST',name:'Test',market:'TW'});
 const baseline=html.match(/<line x1="0" x2="144" y1="([^"]+)"/);
 assert.ok(baseline&&Math.abs(Number(baseline[1])-20)<1e-8);
 assert.ok(!/NaN|Infinity/.test(html));
}
console.log('PASS: prior-close baseline is centered for rising, falling, mixed and flat sessions');
