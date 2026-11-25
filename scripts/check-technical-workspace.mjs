import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const research=fs.readFileSync('dist/client/research.js','utf8'),code=fs.readFileSync('dist/client/technical-workspace.js','utf8');
const ctx=vm.createContext({fetch:()=>new Promise(()=>{}),setInterval(){},finite:Number.isFinite,avgLast:(a,n)=>a.length>=n&&a.slice(-n).every(Number.isFinite)?a.slice(-n).reduce((s,v)=>s+v,0)/n:null,localStorage:{getItem:()=>null},chipModuleDefs:{},analysisSeries(){},analysisModuleSeries(){},terminalChipGraph(){},terminalModuleCard(){},updateInspection(){},refreshAnalysisWorkspace(){},setTerminalExpanded(){},document:{addEventListener(){}},selectedCompany:null,changeAnalysisPlacement(){},arrangeTerminalChartControls(){},updateTerminalPriceDock(){}});
vm.runInContext(research.slice(research.indexOf('function technicalQuoteDetail('),research.indexOf('function quality(')),ctx);vm.runInContext(code,ctx);
const bars=Array.from({length:160},(_,i)=>({date:new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10),c:100+i,h:102+i,l:98+i,v:1000+i})),full=ctx.calculateTechnicalHistory(bars),prefix=ctx.calculateTechnicalHistory(bars.slice(0,100));
for(const key of ['macd','kd','techscore'])assert.deepEqual(JSON.parse(JSON.stringify(full[key].filter(r=>r.date<=bars[99].date))),JSON.parse(JSON.stringify(prefix[key])),'No future data in '+key);
assert.equal(full.kd[0].date,bars[8].date);assert.equal(full.macd[0].date,bars[33].date);assert.equal(full.techscore[0].date,bars[64].date);
assert.ok(full.kd.every(p=>p.value>=0&&p.value<=100&&p.d>=0&&p.d<=100));
const base=bars.slice(-21,-1).reduce((s,b)=>s+b.v,0)/20;assert.equal(full.techscore.at(-1).value,ctx.technicalQuoteDetail({bars,price:bars.at(-1).c,rvol:bars.at(-1).v/base}).score,'Same formula as rankings');
const flat=ctx.calculateTechnicalHistory(bars.map(b=>({...b,c:100,h:100,l:100})));assert.ok(flat.macd.every(p=>p.value===0&&p.dif===0&&p.dea===0));assert.ok(flat.kd.every(p=>p.value===50&&p.d===50));
const server=vm.createContext({});vm.runInContext(fs.readFileSync('dist/server/index.js','utf8').split('export default')[0],server);const rows=server.normalizeMargin('6257',[{stock_id:'6257',date:'2026-09-01',MarginPurchaseTodayBalance:11987},{stock_id:'2330',date:'2026-09-01',MarginPurchaseTodayBalance:100},{stock_id:'6257',date:'2026-09-02',MarginPurchaseTodayBalance:null}]);assert.equal(rows.length,1);assert.equal(rows[0].value,11987);
console.log('MACD/KD warm-up, bounded KD, no look-ahead, ranking score parity, real margin units and symbol filtering passed.');
/* A 600px plot viewport fits price/volume + both holder charts and all three right charts. */
const market={height:220,getBoundingClientRect(){return {height:this.height}}},volume={height:44,getBoundingClientRect(){return {height:this.height}}};
const section={querySelector:s=>s==='.market-chart'?market:volume,getBoundingClientRect:()=>({height:market.height+volume.height+42}),style:{setProperty:(k,v)=>{if(k==='--technical-price-height')market.height=parseFloat(v);if(k==='--technical-volume-height')volume.height=parseFloat(v)}}};
function moduleFor(id){const graph={height:75,getBoundingClientRect(){return {height:this.height}}};return {dataset:{analysisModule:id},graph,querySelector:()=>graph,getBoundingClientRect:()=>({height:graph.height+42}),style:{setProperty:(_k,v)=>graph.height=parseFloat(v)}}}
const left={children:['over400','over1000'].map(x=>moduleFor('chips:'+x)),matches:()=>true},right={children:['foreign','trust','margin'].map(x=>moduleFor('chips:'+x)),matches:()=>false};
const terminal={isConnected:true,querySelector:s=>s==='.broker-charts-scroll'?{clientHeight:600}:section,querySelectorAll:()=>[left,right]};ctx.terminalExpanded=true;ctx.fitTechnicalOverview(terminal);
assert.ok(section.getBoundingClientRect().height+left.children.reduce((s,m)=>s+m.getBoundingClientRect().height+6,0)<=600);
assert.ok(right.children.reduce((s,m)=>s+m.getBoundingClientRect().height+6,0)<=600);
assert.ok(market.height>=120&&volume.height>=32);console.log('Primary six plots fit one viewport without dropping charts.');
/* Moving a plot must retain its SVG/cursor and refit to the destination immediately. */
const foreign=right.children[0],svgIdentity=foreign.graph;let frameRequests=0;
ctx.requestAnimationFrame=()=>{frameRequests++;return 1};
ctx.orderedTerminalModules=ids=>['chips:over400','chips:foreign','chips:over1000'].filter(id=>ids.includes(id));
for(const m of [...left.children,...right.children,foreign]){
 m.style.removeProperty=()=>{};
 const graph=m.graph;m.querySelector=s=>s==='.terminal-chip-svg'?graph:null;
}
left.insertBefore=(node,next)=>{right.children=right.children.filter(m=>m!==node);left.children=left.children.filter(m=>m!==node);const i=left.children.indexOf(next);left.children.splice(i<0?left.children.length:i,0,node)};
const placementTerminal={...terminal,querySelector:s=>s==='.terminal-left-data'?left:s==='.terminal-right-data'?right:terminal.querySelector(s),querySelectorAll:s=>s==='[data-analysis-module]'?[...left.children,...right.children]:s.includes('.broker-charts-scroll')?[]:[left,right]};
assert.equal(ctx.relocateTechnicalModule(placementTerminal,'chips:foreign','left'),true);
assert.equal(left.children[1],foreign,'Reuse the actual module at the saved order');
assert.equal(foreign.graph,svgIdentity,'Keep the plot and inspection state rather than reconstructing it');
assert.equal(placementTerminal.technicalFit.chips['chips:foreign'].place,'left');
assert.ok(left.children.every(m=>m.graph.height>=64),'Three left charts must not shrink to tiny strips');
assert.equal(frameRequests,1,'Coalesce the post-layout fit into one frame');
assert.ok(code.includes('fit.place===place'),'Never restore another column’s cached height');
for(const file of ['dist/client/terminal-workspace.js','dist/client/technical-workspace.js'])assert.ok(fs.readFileSync(file,'utf8').includes('preserveAspectRatio="none"'),'Fill the chart width without letterboxing');
console.log('Cross-column move preserves plot identity/order, immediately refits, keeps readable chart heights and fills the destination width.');

assert.ok(fs.readFileSync('dist/client/mobile-stability.js','utf8').includes("if(!mobile&&!svg.matches('.terminal-chip-svg'))"),'Desktop resizing must preserve full-width chip plots and readable unscaled labels');

const collapsed=left.children[0],regularQuery=collapsed.querySelector;collapsed.querySelector=s=>s==='.terminal-module-body'?{hidden:true}:regularQuery(s);const priorHeight=collapsed.graph.height;ctx.fitTechnicalOverview(placementTerminal);ctx.fitTechnicalOverview(placementTerminal);assert.equal(collapsed.graph.height,priorHeight,'Collapsed modules cannot grow on repeated resize fits');
