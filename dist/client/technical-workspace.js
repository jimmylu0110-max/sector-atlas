/* Full-history indicators share the existing K-line viewport; no independent clocks. */
let terminalView='technical';try{terminalView=localStorage.getItem('atlas-terminal-view-v1')==='finance'?'finance':'technical'}catch{}
const marginHistory=new Map(),technicalHistoryCache=new Map();
const technicalDefaultLayout={'chips:over400':'left','chips:over1000':'left','chips:foreign':'right','chips:trust':'right','chips:margin':'right','chips:techscore':'left','chips:macd':'left','chips:kd':'left'};
let technicalLayout={...technicalDefaultLayout};try{const saved=JSON.parse(localStorage.getItem('atlas-technical-layout-v1')||'null');if(saved)for(const id of Object.keys(technicalLayout))if(['left','right','below','hidden'].includes(saved[id]))technicalLayout[id]=saved[id]}catch{}
Object.assign(chipModuleDefs,{
 margin:{label:'融資餘額',unit:'張',color:'#edaa45',carry:true},
 techscore:{label:'每日技術評分 · 盤後',unit:'分',color:'#38bdf8',carry:true},
 macd:{label:'MACD（12／26／9）',unit:'',color:'#edaa45',carry:true},
 kd:{label:'KD（9／3／3）',unit:'',color:'#38bdf8',carry:true}
});
function calculateTechnicalHistory(bars,includeScore=true){
 const out={techscore:[],macd:[],kd:[]};let e12=null,e26=null,dea=null,k=50,d=50;
 for(let i=0;i<bars.length;i++){
  const b=bars[i];if(![b.c,b.h,b.l].every(finite))continue;
  e12=e12===null?b.c:e12+(b.c-e12)*2/13;e26=e26===null?b.c:e26+(b.c-e26)*2/27;
  const dif=e12-e26;dea=dea===null?dif:dea+(dif-dea)*2/10;
  if(i>=33)out.macd.push({date:b.date,value:2*(dif-dea),dif,dea});
  if(i>=8){const window=bars.slice(i-8,i+1),hi=Math.max(...window.map(x=>x.h)),lo=Math.min(...window.map(x=>x.l));if(window.every(x=>finite(x.h)&&finite(x.l))){const rsv=hi===lo?50:(b.c-lo)/(hi-lo)*100;k=k*2/3+rsv/3;d=d*2/3+k/3;out.kd.push({date:b.date,value:k,d})}}
  if(includeScore&&i>=64){const prev=bars.slice(i-20,i).map(x=>x.v),base=avgLast(prev,20),score=technicalQuoteDetail({bars:bars.slice(0,i+1),price:b.c,rvol:base>0&&finite(b.v)?b.v/base:null}).score;if(finite(score))out.techscore.push({date:b.date,value:score})}
 }
 return out;
}
function technicalHistory(co){const bars=quoteFor(co)?.bars||[],old=technicalHistoryCache.get(co.yahoo),signature=bars.length+':'+bars.at(-1)?.date+':'+bars.at(-1)?.c+':'+bars.at(-1)?.v;if(old?.bars===bars&&old.signature===signature)return old.data;const data=calculateTechnicalHistory(bars);technicalHistoryCache.set(co.yahoo,{bars,signature,data});return data}
function loadMarginHistory(co){
 if(co.market!=='TW')return;
 const old=marginHistory.get(co.symbol),now=Date.now();
 if(old?.loading||now-(old?.checkedAt||0)<(old?.refreshFailed?30000:60000))return;
 marginHistory.set(co.symbol,{...old,rows:old?.rows||[],loading:true,checkedAt:now});
 fetch('/api/margin?symbol='+encodeURIComponent(co.symbol),{cache:'no-store',signal:AbortSignal.timeout(35000)}).then(async r=>{if(!r.ok)throw Error('unavailable');const data=await r.json();if(data.status==='unavailable')throw Error('unavailable');marginHistory.set(co.symbol,{...data,status:(data.rows?.length||marginHistory.get(co.symbol)?.rows?.length)?'ok':data.status,rows:mergeMarginRows(data.rows,marginHistory.get(co.symbol)?.rows),checkedAt:Date.now(),loading:false,refreshFailed:false});persistMarginRows(co.symbol);if(analysisCompany()?.symbol===co.symbol)queueMarginPaint()}).catch(()=>{marginHistory.set(co.symbol,{...marginHistory.get(co.symbol),status:marginHistory.get(co.symbol)?.rows?.length?'ok':'unavailable',checkedAt:Date.now(),loading:false,refreshFailed:true})});
}
setInterval(()=>{if(!document.hidden){const co=analysisCompany();if(co)loadMarginHistory(co)}},30000);

const technicalSeriesBase=analysisSeries;
analysisSeries=function(co,id){if(id==='chips:margin')return marginHistory.get(co.symbol)?.rows||[];if(['chips:techscore','chips:macd','chips:kd'].includes(id))return technicalHistory(co)[id.slice(6)];return technicalSeriesBase(co,id)};
const technicalModuleSeriesBase=analysisModuleSeries;
analysisModuleSeries=function(co,id,bars){
 if(id==='chips:margin'){const rows=analysisSeries(co,id);if(stockInterval==='day')return analysisPoints(rows,bars,false);const state=analysisState(),prior=state?.all[state.start-1]?.date||periodLowerBound(bars[0]?.date||'2000-01-01',stockInterval);return bars.map((b,index)=>{const lower=bars[index-1]?.date||prior,row=rows.findLast(r=>r.date>lower&&r.date<=b.date);return row?{...row,index,sourceDate:row.date,date:b.date}:null})}
 if(!['chips:techscore','chips:macd','chips:kd'].includes(id))return technicalModuleSeriesBase(co,id,bars);
 const rows=analysisSeries(co,id);let j=-1;return bars.map((b,index)=>{while(j+1<rows.length&&rows[j+1].date<=b.date)j++;return j<0?null:{...rows[j],sourceDate:rows[j].date,date:b.date,index}});
};
function technicalReadout(id,p){if(!p)return '—';if(id==='chips:macd')return `DIF ${decimal(p.dif,2)} · DEA ${decimal(p.dea,2)} · 柱 ${decimal(p.value,2)}`;if(id==='chips:kd')return `K ${decimal(p.value,1)} · D ${decimal(p.d,1)}`;return decimal(p.value,1)+'分'}
const technicalGraphBase=terminalChipGraph;
terminalChipGraph=function(co,id,bars,points){
 if(!['chips:techscore','chips:macd','chips:kd'].includes(id))return technicalGraphBase(co,id,bars,points);
 const known=points.filter(Boolean);if(!known.length)return '<div class="terminal-data-empty">此段歷史不足以計算指標</div>';
 const W=900,H=140,L=16,R=76,T=12,B=22,x=i=>L+(i+.5)*(W-L-R)/bars.length,isMacd=id==='chips:macd',vals=known.flatMap(p=>isMacd?[p.value,p.dif,p.dea]:[p.value,p.d??p.value]),lo=isMacd?Math.min(0,...vals):0,hi=isMacd?Math.max(0,...vals):100,pad=isMacd?(hi-lo||1)*.12:0,min=lo-pad,max=hi+pad,y=v=>T+(max-v)/(max-min)*(H-T-B),ticks=id==='chips:kd'?[20,50,80]:[min,(min+max)/2,max],path=key=>analysisPath(points.map(p=>p?{...p,value:p[key]}:null),x,y,false),cursor=Math.max(0,Math.min(bars.length-1,analysisState()?.cursor??bars.length-1));
 return `<svg class="synced-chip-chart terminal-chip-svg technical-indicator-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-label="${esc(chipModuleDefs[id.slice(6)].label)}，日期對齊K線">${ticks.map(v=>`<line class="chart-grid" x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}"/><text x="${W-R+5}" y="${y(v)+4}">${decimal(v,isMacd?2:0)}</text>`).join('')}${isMacd?known.map(p=>`<rect x="${x(p.index)-Math.max(1,(W-L-R)/bars.length*.3)}" width="${Math.max(1,(W-L-R)/bars.length*.6)}" y="${Math.min(y(0),y(p.value))}" height="${Math.max(1,Math.abs(y(p.value)-y(0)))}" fill="${p.value>=0?'var(--rise)':'var(--fall)'}" opacity=".65"/>`).join(''):''}<path d="${path(isMacd?'dif':'value')}" stroke="${isMacd?'#edaa45':'#38bdf8'}" stroke-width="2" fill="none"/>${id!=='chips:techscore'?`<path d="${path(isMacd?'dea':'d')}" stroke="#b394ef" stroke-width="2" fill="none"/>`:''}<line class="sync-crosshair" x1="${x(cursor)}" x2="${x(cursor)}" y1="${T}" y2="${H-B}"/><text x="${L}" y="${H-3}">${bars[0]?.date||''}</text><text text-anchor="end" x="${W-R}" y="${H-3}">${bars.at(-1)?.date||''}</text></svg>`;
};
const technicalCardBase=terminalModuleCard;
terminalModuleCard=function(co,id,place){let html=technicalCardBase(co,id,place);if(id==='chips:margin'&&!marginHistory.get(co.symbol)?.rows?.length&&!marginHistory.get(co.symbol)?.loading)html=html.replace('所選期間沒有已取得的觀測值。','尚無可用融資資料；不以 0 代替缺值。');const fit=$('.stock-terminal')?.technicalFit?.chips?.[id];if(terminalExpanded&&terminalView==='technical'&&fit&&fit.place===place)html=html.replace('data-analysis-module="'+id+'"','style="--technical-chip-height:'+fit.chartHeight+'px;--technical-module-height:'+fit.height+'px" data-analysis-module="'+id+'"');if(['chips:macd','chips:kd','chips:techscore'].includes(id)){const state=analysisState(),bars=state?.all.slice(state.start,state.start+state.count)||[],points=analysisModuleSeries(co,id,bars),p=points[state?.cursor??points.length-1];html=html.replace(/(<div class="terminal-module-values"><strong>)[\s\S]*?(<\/strong>)/,(_m,a,b)=>a+technicalReadout(id,p)+b)}return html};
const technicalInspectionBase=updateInspection;
updateInspection=function(g){technicalInspectionBase(g);const s=tradeChartStore.get(g.id),el=tradeChartElement(g.id),co=analysisCompany();if(!s||!el||!co)return;const bars=s.all.slice(s.start,s.start+s.count);for(const id of ['chips:macd','chips:kd','chips:techscore']){const node=el.closest('.stock-terminal')?.querySelector(`[data-analysis-module="${id}"] .terminal-module-values strong`);if(node)node.textContent=technicalReadout(id,(g.series?.[id]||analysisModuleSeries(co,id,bars))[s.cursor])}};
/* Keep controls in the compact header and fit the six primary plots to the viewport. */
function arrangeTerminalTopControls(terminal){
 const head=terminal.querySelector('.terminal-head'),toolbar=terminal.querySelector('.chart-local-controls');
 terminal.querySelectorAll('[data-terminal-workbench-toggle],.terminal-kline-label').forEach(n=>n.remove());
 const actions=terminal.querySelector('.trade-chart-actions');
 if(actions&&toolbar&&toolbar.parentElement!==actions)actions.prepend(toolbar);
 terminal.querySelectorAll('.chart-local-controls:empty').forEach(n=>n.remove());
}
const technicalControlsBase=arrangeTerminalChartControls;
arrangeTerminalChartControls=function(...args){technicalControlsBase(...args);const terminal=$('.stock-terminal');if(terminal)arrangeTerminalTopControls(terminal)};
const technicalDockBase=updateTerminalPriceDock;
updateTerminalPriceDock=function(terminal){
 if(terminalExpanded&&(terminalView==='technical'||terminalView==='finance')){
  const chart=terminal.querySelector('.research-chart'),price=terminal.querySelector('.broker-price-pane'),dock=terminal.querySelector('.terminal-price-dock');if(chart&&price&&chart.parentElement!==price)price.prepend(chart);if(dock)dock.hidden=true;return;
 }
 return technicalDockBase(terminal);
};
let technicalFitFrame=0,technicalFitTarget=null;
const technicalFitObserved=new WeakSet(),technicalFitObserver=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{for(const entry of entries)scheduleTechnicalFit(entry.target.closest('.stock-terminal'))}):null;
function scheduleTechnicalFit(terminal){
 if(!terminal||!terminal.isConnected)return;for(const node of terminal.querySelectorAll('.broker-charts-scroll,.broker-price-pane,.broker-finance-pane'))if(!technicalFitObserved.has(node)){technicalFitObserver?.observe(node);technicalFitObserved.add(node)}
 technicalFitTarget=terminal;if(technicalFitFrame)return;technicalFitFrame=requestAnimationFrame(()=>{technicalFitFrame=0;const target=technicalFitTarget;technicalFitTarget=null;if(target?.isConnected)fitTechnicalOverview(target)});
}
function setTechnicalSize(node,key,value){const next=Math.round(value*10)/10+'px';if(node.style.getPropertyValue?.(key)!==next)node.style.setProperty(key,next)}
function fitTechnicalOverview(terminal){
 if(!terminal.isConnected||!terminalExpanded||terminalView!=='technical')return;
 const scroll=terminal.querySelector('.broker-charts-scroll'),section=terminal.querySelector('.research-chart'),market=section?.querySelector('.market-chart'),volume=section?.querySelector('.volume-chart');if(!scroll||!section||!market||!volume||scroll.clientHeight<100)return;
 const height=Math.max(300,scroll.clientHeight-16),volumeHeight=Math.max(32,Math.min(62,height*.08));
 // Read all geometry before writing sizes; avoid ResizeObserver feedback from mixed reads/writes.
 const overhead=section.getBoundingClientRect().height-market.getBoundingClientRect().height-volume.getBoundingClientRect().height,priceHeight=Math.max(120,height*.59-overhead-volumeHeight),priceBlock=overhead+priceHeight+volumeHeight,plans=[];
 for(const host of terminal.querySelectorAll('.terminal-left-data,.terminal-right-data')){
  const primary=Array.from(host.children).filter(n=>['chips:over400','chips:over1000','chips:foreign','chips:trust','chips:margin',...(analysisCompany()?.market!=='TW'?['chips:macd','chips:kd']:[])].includes(n.dataset.analysisModule)),budget=host.matches('.terminal-left-data')?height-priceBlock-8:height-8;
  for(const module of primary){if(module.querySelector('.terminal-module-body')?.hidden)continue;const graph=module.querySelector('.terminal-chip-svg'),nonChart=graph?module.getBoundingClientRect().height-graph.getBoundingClientRect().height:52,chartHeight=Math.max(64,budget/Math.max(1,primary.length)-6-nonChart),moduleHeight=nonChart+chartHeight;plans.push({module,id:module.dataset.analysisModule,place:host.matches('.terminal-left-data')?'left':'right',height:moduleHeight,chartHeight})}
 }
 setTechnicalSize(section,'--technical-volume-height',volumeHeight);setTechnicalSize(section,'--technical-price-height',priceHeight);
 terminal.technicalFit={chips:Object.fromEntries(plans.map(p=>[p.id,{place:p.place,height:p.height,chartHeight:p.chartHeight}]))};
 for(const p of plans){setTechnicalSize(p.module,'--technical-module-height',p.height);setTechnicalSize(p.module,'--technical-chip-height',p.chartHeight)}
 if(typeof sizeMobilePlotText==='function')sizeMobilePlotText();
}

const technicalWorkspaceBase=refreshAnalysisWorkspace;
refreshAnalysisWorkspace=function(...args){
 if(!window.forceWorkspaceRefresh&&typeof mobileInteractionBusy==='function'&&mobileInteractionBusy()){queueMobileView('workspace',()=>refreshAnalysisWorkspace(...args));return}
 const terminal=$('.stock-terminal'),co=analysisCompany(),technical=terminalExpanded&&terminalView==='technical';if(!terminal||!co)return technicalWorkspaceBase(...args);
 if(terminal.dataset.terminalView!==terminalView){const library=terminal.querySelector('.terminal-library-host');if(library)delete library.dataset.open}terminal.dataset.terminalView=terminalView;if(terminalExpanded&&terminalView==='finance')terminalWorkbenchOpen=true;loadMarginHistory(co);
 const saved=analysisLayout;
 if(!terminalExpanded)analysisLayout={...analysisLayout,'chips:main':analysisLayout['chips:main']==='hidden'?'hidden':'below','chips:margin':analysisLayout['chips:margin']==='hidden'?'hidden':'below'};
 if(terminalExpanded&&terminalView==='finance')analysisLayout=Object.fromEntries(Object.keys(analysisDefinitions()).map(id=>[id,'hidden']));
 if(technical)analysisLayout={...Object.fromEntries(Object.keys(analysisDefinitions()).map(id=>[id,'hidden'])),...technicalLayout};
 if(co.market!=='TW'&&(!terminalExpanded||technical)){const base=analysisLayout;analysisLayout={...Object.fromEntries(Object.keys(analysisDefinitions()).map(id=>[id,base[id]&&base[id]!=='hidden'&&terminalModuleSupported(co,id)?base[id]:'hidden'])),'chips:macd':'left','chips:kd':'left'}}
 try{technicalWorkspaceBase(...args)}finally{analysisLayout=saved}
 let nav=terminal.querySelector('.terminal-view-switch');if(!nav){nav=document.createElement('nav');nav.className='terminal-view-switch';nav.setAttribute('aria-label','個股展開模式');nav.innerHTML='<button data-terminal-view="technical">技術籌碼</button><button data-terminal-view="finance">財務比較</button>';terminal.querySelector('.terminal-head')?.append(nav)}
 nav.hidden=!terminalExpanded;nav.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.terminalView===terminalView)));
 arrangeTerminalTopControls(terminal);scheduleTechnicalFit(terminal);
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-terminal-view]'),workbench=e.target.closest('[data-terminal-workbench-toggle]');if(!b&&!(workbench&&terminalExpanded&&terminalView==='technical'))return;terminalView=b?b.dataset.terminalView:'finance';try{localStorage.setItem('atlas-terminal-view-v1',terminalView)}catch{}refreshAnalysisWorkspace();applyTerminalSplit();const co=analysisCompany();if(co)applyFinancialOverlay(co)});
const technicalExpandBase=setTerminalExpanded;setTerminalExpanded=function(...args){technicalExpandBase(...args);refreshAnalysisWorkspace();applyTerminalSplit();const co=analysisCompany();if(co)applyFinancialOverlay(co)};
/* Move the existing plot instead of rebuilding both columns and their histories. */
function relocateTechnicalModule(terminal,id,place){
 if(!terminal?.isConnected)return false;
 const module=Array.from(terminal.querySelectorAll('[data-analysis-module]')).find(n=>n.dataset.analysisModule===id);
 if(!module)return false;
 if(place==='hidden'){module.remove();fitTechnicalOverview(terminal);return true}
 const host=terminal.querySelector(place==='right'?'.terminal-right-data':'.terminal-left-data');if(!host)return false;
 const ids=orderedTerminalModules([...Array.from(host.children).map(n=>n.dataset.analysisModule).filter(key=>key!==id),id]);
 const nextId=ids[ids.indexOf(id)+1],next=Array.from(host.children).find(n=>n.dataset.analysisModule===nextId);
 host.insertBefore(module,next||null);
 module.style.removeProperty('--technical-chip-height');module.style.removeProperty('--technical-module-height');
 const menu=module.querySelector('.terminal-module-menu');if(menu){menu.open=false;const action=menu.querySelector('[data-analysis-place]:not([data-analysis-place="hidden"])');if(action){action.dataset.analysisPlace=place==='right'?'left':'right';action.textContent=place==='right'?'移到左側':'移到右側'}}
 // Refit in the same event, so a moved chart never paints with the old column height.
 fitTechnicalOverview(terminal);scheduleTechnicalFit(terminal);return true;
}
const technicalPlacementBase=changeAnalysisPlacement;
changeAnalysisPlacement=function(id,place){if(terminalExpanded&&terminalView==='technical'&&id in technicalLayout){technicalLayout[id]=place;try{localStorage.setItem('atlas-technical-layout-v1',JSON.stringify(technicalLayout))}catch{}if(!relocateTechnicalModule($('.stock-terminal'),id,place))refreshAnalysisWorkspace();return}return technicalPlacementBase(id,place)};
function activateFinancialComparison(){terminalView='finance';try{localStorage.setItem('atlas-terminal-view-v1',terminalView)}catch{}setTerminalExpanded(true,false)}
if(selectedCompany){refreshAnalysisWorkspace();const co=analysisCompany();if(co)applyFinancialOverlay(co)}

function mergeMarginRows(oldRows,newRows){return [...new Map([...(oldRows||[]),...(newRows||[])].filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&Number.isFinite(r.value)).map(r=>[r.date,r])).values()].sort((a,b)=>a.date.localeCompare(b.date))}
function persistMarginRows(symbol){try{const rows=marginHistory.get(symbol)?.rows||[];localStorage.setItem('atlas-margin-history:'+symbol,JSON.stringify(rows.slice(-850)))}catch{}}
let marginPaintPending=false,marginPaintTimer;
function queueMarginPaint(){marginPaintPending=true;clearTimeout(marginPaintTimer);marginPaintTimer=setTimeout(flushMarginPaint,150)}
function flushMarginPaint(){
 if(!marginPaintPending)return;
 if(document.querySelector('.stock-terminal.inspection-active,.stock-terminal:hover .synced-chip-chart:hover')){marginPaintTimer=setTimeout(flushMarginPaint,500);return}
 marginPaintPending=false;
 if(typeof analysisCompany==='function'&&analysisCompany()){
  const host=document.querySelector('.stock-terminal'),positions=[...(host?.querySelectorAll('.terminal-left-data,.terminal-right-data,.terminal-below-data')||[])].map(n=>[n,n.scrollTop]);
  refreshAnalysisWorkspace();for(const [node,top]of positions)if(node.isConnected)node.scrollTop=top;
 }
}
function applyMarginBatch(data,seed=false){let changed=false;for(const [symbol,rows] of Object.entries(data.rows||{})){
 const old=marginHistory.get(symbol),merged=seed?mergeMarginRows(rows,old?.rows):mergeMarginRows(old?.rows,rows);
 if(JSON.stringify(merged)===JSON.stringify(old?.rows||[]))continue;
 marginHistory.set(symbol,{...old,rows:merged,status:merged.length?'ok':'no_data',source:data.source});persistMarginRows(symbol);
 if(typeof analysisCompany==='function'&&analysisCompany()?.symbol===symbol)changed=true;
 }if(changed)queueMarginPaint()}
try{for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key?.startsWith('atlas-margin-history:')){const symbol=key.split(':')[1],rows=mergeMarginRows([],JSON.parse(localStorage.getItem(key)));marginHistory.set(symbol,{rows,status:'ok'})}}}catch{}
let marginBulkBusy=false;
async function refreshAllMargin(){if(marginBulkBusy||document.hidden)return;marginBulkBusy=true;try{const r=await fetch('/api/margin-latest',{cache:'no-store',signal:AbortSignal.timeout(40000)});if(!r.ok)throw Error('margin');applyMarginBatch(await r.json())}catch{}finally{marginBulkBusy=false}}
fetch('/margin-history.json').then(r=>{if(!r.ok)throw Error('margin history');return r.json()}).then(async data=>{applyMarginBatch(data,true);await Promise.allSettled((data.parts||[]).map(async path=>{if(!/^\/margin-history-\d{4}\.json$/.test(path))return;for(let attempt=0;attempt<3;attempt++){try{const r=await fetch(path,{signal:AbortSignal.timeout(40000)});if(!r.ok)throw Error('history part');applyMarginBatch(await r.json(),true);return}catch{if(attempt<2)await new Promise(resolve=>setTimeout(resolve,3000*(attempt+1)))}}}))}).catch(()=>{}).finally(refreshAllMargin);
refreshAllMargin();
setInterval(refreshAllMargin,30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshAllMargin()});

window.addEventListener('online',()=>{refreshAllMargin();const co=analysisCompany();if(co){const old=marginHistory.get(co.symbol);if(old)old.checkedAt=0;loadMarginHistory(co)}});

/* 過往綜合評分（盤後）：來自每日收盤的技術、籌碼、延續性、大戶位階、主力買賣，與動能排行同權重 */
chipModuleDefs.combined={label:'過往綜合評分 · 盤後',unit:'分',color:'#e69a3e',carry:true};
const scoreHistoryCache=new Map();
function loadScoreHistory(co){
 if(co.market!=='TW')return;const old=scoreHistoryCache.get(co.yahoo);if(old?.loading||Date.now()-(old?.at||0)<600000)return;
 scoreHistoryCache.set(co.yahoo,{...old,rows:old?.rows||[],loading:true,at:Date.now()});
 fetch('/api/score-history?symbol='+encodeURIComponent(co.yahoo),{signal:AbortSignal.timeout(30000)}).then(r=>r.json()).then(d=>{scoreHistoryCache.set(co.yahoo,{rows:d.rows||[],at:Date.now(),loading:false});if(analysisCompany()?.yahoo===co.yahoo&&analysisLayout['chips:combined']&&analysisLayout['chips:combined']!=='hidden'){const b=document.querySelector('.stock-terminal .broker-chip-pane');if(b)b.cachedModuleMarkup=null;refreshAnalysisWorkspace()}}).catch(()=>scoreHistoryCache.set(co.yahoo,{rows:old?.rows||[],at:Date.now(),loading:false}));
}
const combinedSeriesBase=analysisSeries;
analysisSeries=function(co,id){if(id==='chips:combined'){loadScoreHistory(co);return scoreHistoryCache.get(co.yahoo)?.rows||[]}return combinedSeriesBase(co,id)};
const combinedModuleSeriesBase=analysisModuleSeries;
analysisModuleSeries=function(co,id,bars){if(id!=='chips:combined')return combinedModuleSeriesBase(co,id,bars);const rows=analysisSeries(co,id);let j=-1;return bars.map((b,index)=>{while(j+1<rows.length&&rows[j+1].date<=b.date)j++;return j<0||rows[j].date<(bars[index-1]?.date||'')?null:{...rows[j],sourceDate:rows[j].date,date:b.date,index}})};
const combinedSupportedBase=terminalModuleSupported;
terminalModuleSupported=function(co,id){return id==='chips:combined'?co.market==='TW':combinedSupportedBase(co,id)};
