import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const read=f=>fs.readFileSync('dist/client/'+f,'utf8');
const market=JSON.parse(read('market-universe.json')),history=JSON.parse(read('institutional-history.json')),continuity=JSON.parse(read('continuity-backtest.json'));
const {snapshots,...continuitySummary}=continuity;
const context=vm.createContext({localStorage:{getItem:()=>null,setItem(){}},document:{querySelector:()=>null,querySelectorAll:()=>[]},quotes:market.quotes,quoteFor:co=>market.quotes[co.yahoo]||null,continuitySortValue:co=>continuity.rows[co.yahoo]?.score??null});
for(const file of ['universe.js','chain-data.js','company.js'])vm.runInContext(read(file),context);
vm.runInContext(read('research.js').split('function quality(')[0],context);
vm.runInContext(read('atlas.js').split('const oldDrawMap')[0],context);
context.historyDays=history.days;
vm.runInContext('Object.assign(flowDays,historyDays)',context);
const comparator=read('atlas.js').match(/function momentumScoreSort\(a,b\)\{[^\n]+/)[0];
vm.runInContext(comparator,context);
const rows=vm.runInContext('uniqCompanies().map(co=>{const tech=technical(co),chips=chipScore(co),continuity=continuitySortValue(co);return {co,tech,chips,continuity,combined:finite(tech)&&finite(chips)&&finite(continuity)?tech*.5+chips*.3+continuity*.2:null}}).sort(momentumScoreSort)',context);
const chosen=rows.filter(r=>Number.isFinite(r.combined)).slice(0,40);
const symbols=new Set(chosen.map(r=>r.co.yahoo)),codes=new Set(chosen.map(r=>r.co.symbol));
const quotes=Object.fromEntries([...symbols].map(s=>[s,{...market.quotes[s],bars:market.quotes[s].bars.slice(-65)}]));
const days=Object.fromEntries(Object.keys(history.days).sort().slice(-5).map(date=>{const d=history.days[date];return [date,{...d,rows:Object.fromEntries(Object.entries(d.rows||{}).filter(([s])=>codes.has(s))),details:Object.fromEntries(Object.entries(d.details||{}).filter(([s])=>codes.has(s)))}]}));
const seed={scope:market.scope,quoteCount:market.quoteCount,completeTechnicalCount:market.completeTechnicalCount,fetchedAt:market.fetchedAt,sourceDates:[...new Set(chosen.map(r=>market.quotes[r.co.yahoo].date))].sort(),rankedSymbols:chosen.map(r=>r.co.yahoo),quotes,days};
if(process.argv.includes('--check')){
 const saved=JSON.parse(read('ranking-seed.json'));assert.deepEqual(saved,JSON.parse(JSON.stringify(seed)),'Fast ranking snapshot matches full source ranking');
 for(const row of chosen){market.quotes[row.co.yahoo]=saved.quotes[row.co.yahoo];context.checkedCompany=row.co;assert.equal(vm.runInContext('technical(checkedCompany)',context),row.tech,'65-session seed preserves the exact technical score')}
 const order=vm.createContext({finite:Number.isFinite,technicalDetail:co=>({weak:co.weak})});vm.runInContext(comparator,order);assert.ok(order.momentumScoreSort({co:{yahoo:'missing',weak:false},combined:null,tech:100},{co:{yahoo:'complete',weak:true},combined:20,tech:25})>0,'Incomplete scores follow complete scores');
 const html=read('index.html'),embedded=JSON.parse(html.match(/<script id="rankingBootstrap" type="application\/json">([\s\S]*?)<\/script>/)[1]);assert.deepEqual(embedded,saved,'Initial page contains the same verified observations');assert.equal((html.match(/data-momentum-stock=/g)||[]).length,20,'Initial HTML exposes twenty actual ranked stocks');assert.ok(html.indexOf('id="momentumBoard"')<html.indexOf('class="group-strip"'),'Ranking comes first');
 console.log('Initial twenty rows, score agreement and missing-data sorting verified.');
}else{
 fs.writeFileSync('dist/client/ranking-seed.json',JSON.stringify(seed));
 const escape=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),fmt=v=>Number.isFinite(v)?v.toFixed(1):'—';
 const body=chosen.slice(0,20).map((r,i)=>{const q=quotes[r.co.yahoo];return `<tr data-momentum-stock="${r.co.yahoo}"><td><span class="momentum-rank">${i+1}</span><button class="momentum-stock-link" data-company="${r.co.yahoo}">${escape(r.co.name)} <small>${r.co.symbol}</small></button></td><td>${fmt(q.price)}</td><td>${fmt(q.r1)}%</td><td>${fmt(q.rvol)}</td><td>${fmt(r.tech)}</td><td>${fmt(r.chips)}</td><td>${fmt(r.combined)}</td></tr>`}).join('');
 const mount=`<!-- ranking-first:start --><section id="momentumBoard" class="momentum-board" aria-label="動能強勢股即時排行"><div class="momentum-head"><div><h2>動能強勢股</h2></div><span class="momentum-updated">收盤快取 ${seed.sourceDates.join('～')} · 正在同步行情</span></div><div class="momentum-table-wrap"><table class="momentum-table"><thead><tr><th>排行／個股</th><th>股價</th><th>漲跌幅</th><th>量比</th><th>技術分</th><th>籌碼分</th><th>綜合分</th></tr></thead><tbody>${body}</tbody></table></div></section><script id="rankingBootstrap" type="application/json">${JSON.stringify(seed).replaceAll('<','\\u003c')}</script><!-- ranking-first:end -->`;
 let html=read('index.html').replace(/(<script type="application\/json" id="continuityBootstrap">)[\s\S]*?(<\/script>)/,(_,a,b)=>a+JSON.stringify(continuitySummary)+b).replace(/<!-- ranking-first:start -->[\s\S]*?<!-- ranking-first:end -->/,'');
 html=html.replace('      <section class="group-strip"',mount+'\n      <section class="group-strip"');
 html=html.replace(/((?:src|href)=")([^"?]+\.(?:js|css))(?:\?[^"]*)?(")/g,(_,a,file,b)=>a+file+'?v='+createHash('sha256').update(read(file)).digest('hex').slice(0,12)+b);
 fs.writeFileSync('dist/client/index.html',html);
}
console.log('Source-backed ranking seed:',chosen.length,'stocks,',fs.statSync('dist/client/ranking-seed.json').size,'bytes');
