import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const report=fs.readFileSync('dist/client/company-report.js','utf8'),atlas=fs.readFileSync('dist/client/atlas.js','utf8');
const ctx=vm.createContext({finite:Number.isFinite,quality:c=>c.basic,chipScore:c=>c.chips,technical:c=>c.tech,companyNewsAssessment:c=>({score:c.news,status:c.newsStatus||'ok'}),companyIndustryDetail:c=>({score:c.industry}),rankingScores:c=>({combined:c.momentum})});
vm.runInContext(fs.readFileSync('dist/client/score-policy.js','utf8').split('var industryEvidence=')[0],ctx);
vm.runInContext(report.slice(report.indexOf('function companyReportScores'),report.indexOf('function companyScoreAudit')),ctx);
const full={yahoo:'A',name:'A',basic:80,industry:75,chips:60,tech:70,news:50,momentum:60},missing={...full,yahoo:'B',name:'B',basic:null};
assert.ok(Math.abs(ctx.companyReportScores(full).total-70)<1e-9,'動能60×45%＋基本80×35%＋產業75×20%＝70');assert.equal(ctx.companyReportScores(missing).total,null);assert.equal(ctx.companyReportScores(missing).coverage,65);
ctx.rankingSortStates=new Map([['test',{key:'weightedTotal',dir:'desc'}]]);ctx.rankingSortValue=c=>ctx.companyReportScores(c).total;
vm.runInContext(atlas.slice(atlas.indexOf('function sortRankingRows'),atlas.indexOf('function rankingCells')),ctx);
for(const dir of ['asc','desc']){ctx.rankingSortStates.set('test',{key:'weightedTotal',dir});assert.equal(ctx.sortRankingRows([{co:missing},{co:full}],'test',()=>0).at(-1).co.yahoo,'B')}
const calls=[],pending=[];
const market=fs.readFileSync('dist/client/market-universe.js','utf8');
const click=vm.createContext({Date,Set,Map,encodeURIComponent,AbortSignal,companyForSymbol:()=>full,loadCompanyNews:()=>calls.push('news'),ensureCompanyFinancialData:()=>calls.push('finance'),fetch:url=>{calls.push(url);return new Promise(r=>pending.push(r))},intradayVolume:{A:{sessionDate:'2026-10-05',asOf:200,price:100}},quotes:{},selectedCompany:'A',momentumSourceSymbol:'A',active:null,renderMomentumBoard:()=>calls.push('render'),chain:[]});
vm.runInContext('const companyQuotePending=new Set(),companyQuoteFetched=new Map();'+market.slice(market.indexOf('const selectedMinutePending'),market.indexOf("document.addEventListener('click'")),click);
click.warmCompanyQuote('A');assert.deepEqual(calls.slice(0,2),['news','finance']);assert.ok(calls.some(x=>String(x).startsWith('/api/intraday')));assert.ok(calls.some(x=>String(x).startsWith('/api/quotes')));
click.warmCompanyQuote('A');assert.equal(pending.length,2,'Repeat clicks deduplicate quote requests without serializing research');
pending[0]({ok:true,json:async()=>({rows:{A:{sessionDate:'2026-10-05',asOf:100,price:80}}})});await new Promise(setImmediate);assert.equal(click.intradayVolume.A.price,100,'Older clicked response cannot replace fresh minute observation');
console.log('Weighted totals, missing-data ordering, parallel click loading, deduplication and stale response safeguards passed');
const weighted=fs.readFileSync('dist/client/weighted-ranking.js','utf8');
const sample=Array.from({length:75},(_,i)=>({yahoo:String(1000+i)+'.TW',market:'TW'}));
function scopeFor(rows){const c=vm.createContext({uniqCompanies:()=>rows,sharedWeightedSnapshot:{rows:sample},quoteFor:()=>({price:100})});vm.runInContext(weighted.slice(weighted.indexOf('function weightedSourceUniverse'),weighted.indexOf('function weightedSyncStatus')),c);return Array.from(c.weightedSourceUniverse(),co=>co.yahoo)}
assert.deepEqual(scopeFor(sample),scopeFor([...sample].reverse()),'Device load order cannot change weighted source scope');
assert.equal(scopeFor(sample).length,75,'Stocks outside the first 40 are included');
const tied={...full,yahoo:'0001.TW',name:'Z'},tied2={...full,yahoo:'0002.TW',name:'A'};
for(const rows of [[tied,tied2],[tied2,tied]])assert.equal(ctx.sortRankingRows(rows.map(co=>({co})),'test',()=>0)[0].co.yahoo,'0001.TW','Score ties use stock code, not locale-dependent company names');
