import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('dist/server/index.js','utf8').split('export default')[0],ctx);
const tw=ctx.normalizeOfficialMargin(JSON.parse(fs.readFileSync('scripts/fixtures/margin/tw.json')),'TWSE'),otc=ctx.normalizeOfficialMargin(JSON.parse(fs.readFileSync('scripts/fixtures/margin/otc.json')),'TPEX');
assert.equal(Object.keys(tw).length,1);assert.equal(Object.keys(otc).length,1);assert.ok(otc['6488'][0].value>=0);
const fm=JSON.parse(fs.readFileSync('scripts/fixtures/margin/fm.json')).data.find(x=>x.date==='2026-10-13');assert.equal(tw['2330'][0].value,fm.MarginPurchaseTodayBalance);assert.equal(tw['2330'][0].date,fm.date);
assert.equal(Object.keys(ctx.normalizeOfficialMargin({tables:[]},'TWSE')).length,0);
const client=fs.readFileSync('dist/client/technical-workspace.js','utf8');vm.runInContext(client.slice(client.indexOf('function mergeMarginRows('),client.indexOf('function applyMarginBatch(')),ctx);
const rows=ctx.mergeMarginRows([{date:'2026-10-12',value:5},{date:'2026-10-13',value:2}],[{date:'2026-10-13',value:0},{date:'2026-10-14',value:null}]);assert.equal(rows.length,2);assert.equal(rows[1].value,0);
console.log('Official TWSE/TPEx field mapping, 2330 source parity, actual report date, deduplication, zero balances and null rejection passed.');
