import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const atlas=fs.readFileSync('dist/client/atlas.js','utf8'),research=fs.readFileSync('dist/client/research.js','utf8');
const snapshot=JSON.parse(fs.readFileSync('dist/client/snapshot.json','utf8'));
const ctx=vm.createContext({fundamentals:snapshot.fundamentals,finite:Number.isFinite});
vm.runInContext(atlas.slice(atlas.indexOf('function quarterId('),atlas.indexOf('function financialMetricGrid(')),ctx);
for(const symbol of ['2330.TW','3324.TWO','3017.TW','3653.TW','NVDA']){
 for(const key of ['revenue','grossMargin','operatingMargin','netMargin','capex','eps']){
  const result=ctx.financeCardData({yahoo:symbol},key);
  assert.ok(result.rows.length>0,symbol+' '+key);
  assert.equal(result.basis,'TTM');
  assert.ok(result.rows.every(r=>Number.isFinite(r.value)));
 }
 assert.equal(ctx.financeCardData({yahoo:symbol},'roic').rows.length,0,'No invented ROIC');
}
vm.runInContext(research.slice(research.indexOf('function mergeFinancialPayload('),research.indexOf('let financialRequestsRunning=')),ctx);
const point={date:'2026-06-30',value:4,currency:'TWD'},old={quarterly:{DilutedEPS:[point]}};
assert.equal(ctx.mergeFinancialPayload(old,{quarterly:{DilutedEPS:[]}}).quarterly.DilutedEPS.length,1);
assert.equal(ctx.mergeFinancialPayload(old,{quarterly:{DilutedEPS:[{...point,value:5}]}}).quarterly.DilutedEPS[0].value,5);
ctx.fundamentals.TEST={quarterly:{TotalRevenue:[{...point,value:400}]},trailing:{TotalRevenue:[{...point,value:1600}]}};
assert.equal(ctx.financeCardData({yahoo:'TEST'},'revenue').basis,'季度');
assert.equal(ctx.financeCardData({yahoo:'TEST'},'revenue').rows[0].value,400/1e8);
assert.ok(atlas.includes('detail.hidden=!selected'));
console.log('Verified six restored metrics on five stocks, TTM/quarter separation, missing ROIC and history-preserving merges.');
