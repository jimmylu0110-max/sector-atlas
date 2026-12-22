import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const c=vm.createContext({Date}),policy=fs.readFileSync('dist/client/score-policy.js','utf8').split('var industryEvidence=')[0];vm.runInContext(policy,c);
// 加權總分＝動能45＋基本35＋產業20；動能＝(技術50＋籌碼30＋延續20)×0.8＋大戶位階×0.2
const scores={basic:80,industry:75,chips:60,technical:70,continuity:50,holders:90,news:50},near=(a,b)=>Math.abs(a-b)<1e-9;
const mom=(70*34+60*20+50*14+90*17)/85;assert.ok(near(c.momentumComposite(scores),mom));assert.ok(near(c.weightedComposition(scores,'ok').total,.45*mom+.35*80+.2*75));assert.ok(near(c.momentumComposite({...scores,mainForce:40}),(70*34+60*20+50*14+90*17+40*15)/100),'main force 15%');
assert.ok(near(c.weightedComposition({...scores,holders:null},'ok').total,.45*((70*34+60*20+50*14)/68)+.35*80+.2*75),'without holder data its weight spreads to the rest');
assert.ok(near(c.momentumComposite({technical:70,chips:60,holders:90}),(70*34+60*20+90*17)/71),'missing continuity spreads its weight');
assert.ok(near(c.weightedComposition({...scores,news:null},'unavailable').total,c.weightedComposition(scores,'ok').total),'news no longer affects the total');
assert.equal(c.weightedComposition(scores,'ok').weights.news,0);
assert.equal(c.weightedComposition({...scores,industry:null},'ok').total,null,'missing industry evidence leaves the total empty');
assert.ok(Math.abs(c.momentumComposite({technical:70,chips:60})-(70*34+60*20)/54)<1e-9,'without continuity momentum uses technical and chips 34:20');assert.equal(c.weightedComposition({...scores,chips:null},'ok').total,null,'momentum needs technical and chips');
assert.ok(near(c.weightedComposition({basic:80,industry:75,momentum:60},'ok').total,.45*60+.35*80+.2*75),'a supplied momentum score is used as-is');
const evidence={items:Object.fromEntries([['demand',4],['outlook',4],['balance',3],['advantage',3],['exposure',3],['execution',3]].map(([key,value])=>[key,{value,date:'2026-01-01',expires:'2026-12-31',text:'公開依據',source:'https://example.com/issuer'}]))};
assert.equal(c.industryAssessment(evidence,Date.parse('2026-10-11')).score,100);
assert.equal(c.industryAssessment(evidence,Date.parse('2027-01-01')).score,null);
delete evidence.items.advantage;assert.equal(c.industryAssessment(evidence,Date.parse('2026-10-11')).score,null);
const server=fs.readFileSync('dist/server/index.js','utf8');assert.ok(server.includes(policy),'Browser and server must use identical policy');
console.log('Five weights, empty news vs failure, missing evidence, expiry and server/browser parity verified');

const now=Date.parse('2026-10-23'),features=(g,d)=>({months:[{date:'2026-09-30',value:g}],profits:[{date:'2026-06-30',value:d}]});
assert.equal(c.sectorCycleAssessment([features(20,5),features(20,5),features(20,5)],now).score,100);
assert.equal(c.sectorCycleAssessment([features(-20,-5),features(-20,-5),features(-20,-5)],now).score,0);
assert.equal(c.sectorCycleAssessment([features(20,5),features(20,5)],now).score,null);
assert.equal(c.sectorCycleAssessment([features(20,5),features(20,5),features(20,5),{},{},{}],now).score,null);
assert.equal(c.sectorCycleAssessment([features(20,5),features(20,5),features(20,5)],Date.parse('2027-10-23')).score,null);
const mixed=c.sectorFeatures({quarterly:{TotalRevenue:[{date:'2026-06-30',value:100,currency:'TWD'},{date:'2025-06-30',value:100,currency:'TWD'}],OperatingIncome:[{date:'2026-06-30',value:20,currency:'USD'},{date:'2025-06-30',value:10,currency:'TWD'}]}});
assert.equal(mixed.profits.length,0,'Currency mismatch must not produce profit growth');
console.log('Sector bounds, minimum sample, coverage, expiry and currency checks passed');
