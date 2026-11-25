import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const atlas=fs.readFileSync('dist/client/atlas.js','utf8'),workspace=fs.readFileSync('dist/client/analysis-workspace.js','utf8'),compact=fs.readFileSync('dist/client/compact-charts.js','utf8');
const co={yahoo:'TEST',name:'測試公司',market:'TW'},finance=[{date:'2025-03-31',value:100e8,currency:'TWD'},{date:'2025-06-30',value:120e8,currency:'TWD'},{date:'2025-09-30',value:130e8,currency:'TWD'},{date:'2025-12-31',value:160e8,currency:'TWD'}];
const bars=[{date:'2025-03-30',c:80},{date:'2025-03-31',c:90},{date:'2025-06-30',c:100},{date:'2025-09-30',c:110},{date:'2025-12-31',c:120}];
let overlayHTML='',legendHTML='';
const svg={querySelectorAll:()=>[{remove(){overlayHTML=''}}],insertAdjacentHTML:(_,s)=>overlayHTML+=s};
const stage={querySelectorAll:()=>[{remove(){legendHTML=''}}],insertAdjacentHTML:(_,s)=>legendHTML+=s};
const state={start:0,count:5,cursor:4,all:bars},chart={dataset:{tradeChart:'test'},querySelector:s=>s==='.market-chart'?svg:stage};
const ctx=vm.createContext({console,Map,Date,Math,Number,finite:Number.isFinite,co,
 fundamentals:{TEST:{trailing:{TotalRevenue:finance}}},quoteFor:()=>({bars,currency:'TWD'}),
 financeMetricDefs:{revenue:{label:'季度營收',unit:'億',color:'#f0aa3c'}},
 analysisDefinitions:()=>({'finance:revenue':{label:'營收',unit:'億',color:'#f0aa3c',carry:true}}),
 decimal:(n,d=1)=>Number.isFinite(n)?n.toFixed(d):'—',money:n=>String(n),esc:s=>String(s??''),
 document:{addEventListener(){}},uniqCompanies:()=>[co],rankingCells:()=>'<td>12</td><td class="breakout-cell none"><b>無</b></td><td>25<small>破60MA</small></td>',
 technicalDetail:()=>({weak:true}),rankingSortValue:()=>120,renderMomentumBoard(){},active:null,renderPanel(){},
 terminalExpanded:true,analysisOverlay:'finance:revenue',tradeChartStore:new Map([['test',state]]),
 $:s=>s==='.stock-terminal'?{querySelector:()=>chart}:null,
 intradayVolume:{},liveMetric:()=>({price:120,label:'收盤'}),analysisState:()=>state});
vm.runInContext(atlas.slice(atlas.indexOf('function quarterId('),atlas.indexOf('function financialMetricGrid(')),ctx);
vm.runInContext(workspace.slice(workspace.indexOf('function analysisSeries('),workspace.indexOf('function analysisModuleGraph(')),ctx);
vm.runInContext(workspace.slice(workspace.indexOf('applyFinancialOverlay=function'),workspace.indexOf('setFinanceOverlay=function')),ctx);
vm.runInContext(compact,ctx);
assert.equal(ctx.analysisSeries(co,'finance:revenue').length,4,'TTM fallback reaches overlay');
ctx.applyFinancialOverlay(co);assert.match(overlayHTML,/finance-price-overlay/);assert.ok(!/NaN|Infinity/.test(overlayHTML));assert.match(legendHTML,/獨立左軸/);
const fullPath=overlayHTML;state.start=2;state.count=3;state.cursor=2;ctx.applyFinancialOverlay(co);assert.notEqual(fullPath,overlayHTML,'Overlay follows candle window');assert.equal(state.overlayValues,undefined,'Price scale remains independent');
assert.equal(ctx.analysisPoints([{date:'2025-06-30',value:4}],bars,true)[0],null,'No backfill before fiscal period');
assert.equal(ctx.financeWindow(co,'revenue').count,4);vm.runInContext("financeWindows.set('TEST|revenue',{start:2,count:2})",ctx);assert.equal(ctx.financeWindow(co,'revenue').visible[0].date,'2025-09-30');
assert.match(ctx.financialCardChart(co,'revenue'),/data-open-finance-overlay/);assert.match(ctx.compactFinancePlot(co,'revenue'),/2\/4期/);
let cell=ctx.intradayPriceCell(co);assert.match(cell,/分時資料尚未取得/);assert.ok(!cell.includes('<svg'));
ctx.intradayVolume.TEST={status:'open',sessionDate:'2026-09-30',previousClose:100,series:[{minute:0,price:99},{minute:20,price:103}]};
cell=ctx.intradayPriceCell(co);assert.match(cell,/2026-09-30/);assert.match(cell,/intraday-spark/);assert.ok(!/NaN|Infinity/.test(cell));
assert.equal(ctx.rankingSortValue(co,'price'),103,'Sort uses displayed minute price');
const cells=ctx.rankingCells(co);assert.equal((cells.match(/破60MA/g)||[]).length,1);assert.match(cells,/<td class="breakout-cell[\s\S]*破60MA[\s\S]*<\/td>/);
console.log('Verified TTM overlay, independent price scale, zoom window alignment, compact controls, source-only intraday charts, and breakout-column warning.');
