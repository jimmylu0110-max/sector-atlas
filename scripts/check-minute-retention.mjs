import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const source=fs.readFileSync('dist/client/compact-charts.js','utf8');const ctx=vm.createContext({finite:Number.isFinite,Map});vm.runInContext(source.slice(source.indexOf('const retainedMinuteRows'),source.indexOf('function intradayPriceCell')),ctx);
const merge=ctx.retainMinuteHistory;
merge('2330.TW',{sessionDate:'2026-10-23',asOf:10,price:100,series:[{minute:0,price:100},{minute:2,price:102}]});
let row=merge('2330.TW',{sessionDate:'2026-10-23',asOf:9,price:99,series:[{minute:1,price:101}]});assert.equal(row.series.length,3);assert.equal(row.price,100);assert.equal(row.series[1].minute,1);
row=merge('2330.TW',{sessionDate:'2026-10-23',asOf:11,price:103,series:[]});assert.equal(row.series.length,3);
row=merge('2330.TW',{sessionDate:'2026-10-26',asOf:20,price:104,series:[{minute:0,price:104}]});assert.equal(row.series.length,1);
assert.equal(merge('2330.TW',{sessionDate:'2026-10-23',series:[]}).sessionDate,'2026-10-26');
console.log('PASS: partial minute responses preserve history, corrections merge by minute, older prices cannot regress, sessions stay separate');
