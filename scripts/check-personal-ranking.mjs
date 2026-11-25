import vm from 'node:vm';import fs from 'node:fs';import assert from 'node:assert/strict';
const s=fs.readFileSync('dist/client/ranking-personal.js','utf8'),c={finite:Number.isFinite};vm.createContext(c);vm.runInContext(s.slice(s.indexOf('function personalScore'),s.indexOf('function savePersonalRanking')),c);
assert.equal(c.personalScore({a:80,b:20},{a:50,b:50}),50);
assert.equal(c.personalScore({a:80,b:null},{a:50,b:50}),null);
assert.equal(c.personalScore({a:80,b:null},{a:50,b:0}),80);
assert.equal(c.personalScore({a:80},{a:0}),null);
assert.equal(c.personalScore({a:80,b:20},{a:2,b:1}),60);
const p=fs.readFileSync('dist/client/chip-valuation-context.js','utf8');c.quoteFor=()=>({bars:[{date:'2026-01-01',c:100},{date:'2026-01-02',c:120}]});vm.runInContext('const dailyPeHistory=new Map([["TEST",{rows:[{date:"2026-01-01",value:10},{date:"2026-01-03",value:20}]}]]);'+p.slice(p.indexOf('function dailyPeSamples'),p.indexOf('function historicalValuationPercentile')),c);const rows=c.dailyPeSamples({yahoo:'TEST'});assert.equal(rows.length,1);assert.equal(rows[0].eps,10);assert.equal(rows[0].price,100);
console.log('Personal normalized weights, missing values, zero weights, and exact-date PE alignment passed.');
