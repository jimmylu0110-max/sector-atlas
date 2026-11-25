import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const storage=new Map(),groups=[],headers=[];
const svg={querySelectorAll:()=>groups.slice(),insertAdjacentHTML(_,html){const group={html,remove(){groups.splice(groups.indexOf(group),1)}};groups.push(group)}};
const summary={querySelector:()=>null,insertAdjacentHTML(_,html){headers.push(html)}};
const stage={querySelector:()=>svg,querySelectorAll:()=>[]};
const chart={dataset:{tradeChart:'test'},querySelector:s=>s==='.chart-summary'?summary:stage};
const state={all:[{date:'2026-01-01'},{date:'2026-02-01'}],start:0,count:2,cursor:1};
const defs={'finance:revenue':{label:'季度營收',unit:'億'},'finance:eps':{label:'EPS',unit:'元'}};
const ctx={analysisOverlay:null,financeOverlayMetric:null,analysisHasOverlay(){},toggleAnalysisOverlay(){},chooseAnalysisOverlay(){},applyFinancialOverlay(){},analysisSave(){},changeAnalysisPlacement(){},refreshAnalysisWorkspace(){},analysisDrag:null,analysisPending:false,selectedCompany:null,
 localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},document:{addEventListener(){}},
 analysisDefinitions:()=>defs,analysisCompany:()=>null,$:s=>s==='.stock-terminal .trade-chart'?chart:null,tradeChartStore:new Map([['test',state]]),
 analysisModuleSeries:(co,id)=>co[id].map((value,index)=>({value,index,sourceDate:state.all[index].date})),analysisPath:points=>points.map(p=>p.value).join(','),overlayInlineLabels(){},financeCardData:()=>({basis:'已公布財報'}),decimal:v=>String(v),esc:v=>String(v),renderTradeChartWithBroker(){throw Error('Price scale unexpectedly changed')},renderPanel(){}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync('dist/client/multi-overlays.js','utf8'),ctx);
ctx.chooseAnalysisOverlay('finance:revenue');ctx.chooseAnalysisOverlay('finance:eps');ctx.chooseAnalysisOverlay('finance:eps');
assert.deepEqual(JSON.parse(storage.get('atlas-analysis-overlays-v2')),['finance:revenue','finance:eps']);
const co={'finance:revenue':[100,200],'finance:eps':[1,2]};ctx.applyFinancialOverlay(co);
assert.equal(groups.length,2);assert.equal((headers.at(-1).match(/data-remove-analysis-overlay=/g)||[]).length,2);
assert.ok(!headers.at(-1).includes('overlay-value-strip'));
assert.equal(state.overlayValues,undefined);
ctx.applyFinancialOverlay({'finance:revenue':[500,600],'finance:eps':[4,5]});
assert.equal(groups.length,2);assert.ok(groups[0].html.includes('500,600'));assert.ok(groups[1].html.includes('4,5'));
ctx.removeAnalysisOverlay('finance:revenue');ctx.applyFinancialOverlay(co);assert.equal(groups.length,1);assert.ok(ctx.analysisHasOverlay('finance:eps'));
ctx.toggleAnalysisOverlay('finance:eps');assert.equal(ctx.analysisHasOverlay('finance:eps'),false);
ctx.chooseAnalysisOverlay('finance:revenue');ctx.changeAnalysisPlacement('finance:revenue','hidden');assert.equal(ctx.analysisHasOverlay('finance:revenue'),false);
ctx.chooseAnalysisOverlay('finance:eps');const restored={...ctx,analysisOverlay:null};vm.createContext(restored);vm.runInContext(fs.readFileSync('dist/client/multi-overlays.js','utf8'),restored);assert.equal(restored.analysisHasOverlay('finance:eps'),true);
console.log('Multi-overlay addition, removal, independent curves, cross-symbol persistence and restoration passed.');
