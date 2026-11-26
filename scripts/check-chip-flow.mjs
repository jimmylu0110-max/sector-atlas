import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const c=vm.createContext({});vm.runInContext(fs.readFileSync('dist/client/score-policy.js','utf8').split('var industryEvidence=')[0],c);
// Token buying on a heavily traded stock: 1,000 shares/day vs 5,000,000 average volume.
const token=c.chipFlowPart([1000,1000,1000,1000,1000],5e6);assert.ok(token.parts.strength<0.1,'token buying earns ~0 strength');assert.equal(Math.round(token.score),55);
// Net buying 10% of five-day volume earns full strength.
assert.equal(c.chipFlowPart([1e5,1e5,1e5,1e5,1e5],1e6).score,100);
// Selling earns nothing; missing days are not zero.
assert.equal(c.chipFlowPart([-5,-5,-5,-5,-5],1e6).score,0);assert.equal(c.chipFlowPart([1,2,null,4,5],1e6),null);
// Without volume, strength is capped at half.
assert.equal(c.chipFlowPart([1,1,1,1,1],null).score,77.5);
assert.equal(c.chipAverageVolume(Array.from({length:25},(_,i)=>({v:i<5?999:100}))),100);
const server=fs.readFileSync('dist/server/index.js','utf8');for(const f of ['continuityChipScore','tierFlowAssess'])assert.ok(new RegExp('function '+f+'\\([^)]*\\)\\{[\\s\\S]{0,400}chipFlowPart').test(server),f+' uses the shared core');
console.log('Unified chip flow core: volume-relative strength, no token full marks, shared by ranking and tiers');
