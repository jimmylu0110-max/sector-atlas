/* The add-data menu stays open while live quotes redraw the module list every few seconds. */
var terminalAddDataOpen=false;document.addEventListener('toggle',e=>{if(e.target?.classList?.contains('terminal-add-data'))terminalAddDataOpen=e.target.open},true);
/* One financial library, one instance of each chip chart, and two analysis columns. */
const terminalChipDefaults={'chips:over400':'left','chips:over1000':'left','chips:main':'right','chips:trust':'right','chips:foreign':'right'};
chipModuleDefs.main={label:'主力買賣超（前15大券商）',unit:'張',color:'#fb923c'};
let terminalWorkbenchOpen=false,terminalFinancePreview=null;
const financialDragGroups={profits:{label:'毛利＋淨利',ids:['finance:grossProfit','finance:netIncome']},earnings:{label:'營收＋EPS',ids:['finance:revenue','finance:eps']}};
function analysisDragMembers(id){return id?.startsWith('group:')?financialDragGroups[id.slice(6)]?.ids||[]:[id]}
function analysisDragLabel(id){return id?.startsWith('group:')?financialDragGroups[id.slice(6)]?.label||'財務組合':analysisDefinitions()[id]?.label||'指標'}
function financialGroupTray(co){return `<div class="financial-group-tray">${Object.entries(financialDragGroups).map(([key,group])=>`<div class="workbench-finance-group" data-analysis-drag="group:${key}"><button data-finance-group="${key}"><b>${group.label}</b><span>${group.ids.map(id=>{const def=analysisDefinitions()[id],last=financeCardData(co,id.slice(8)).rows.at(-1);return `${def.label.replace('季度','')} ${last?decimal(last.value,2)+def.unit:'—'}`}).join(' · ')}</span><small>${group.ids.every(id=>analysisHasOverlay(id))?'取消兩項疊加':'疊加兩項指標'}</small></button></div>`).join('')}</div>`;}

let terminalPricePinned=true;
let terminalModuleOrder=[],terminalCollapsedModules=new Set();
try{const saved=JSON.parse(localStorage.getItem('atlas-module-arrangement-v1')||'null');if(saved){terminalModuleOrder=Array.isArray(saved.order)?saved.order:[];terminalCollapsedModules=new Set(Array.isArray(saved.collapsed)?saved.collapsed:[])}}catch{}
function saveModuleArrangement(){try{localStorage.setItem('atlas-module-arrangement-v1',JSON.stringify({order:terminalModuleOrder,collapsed:[...terminalCollapsedModules]}))}catch{}}
var terminalVisibleOrderIds=null,terminalRenderedCards=[];
function orderedTerminalModules(ids){for(const id of ids)if(!terminalModuleOrder.includes(id))terminalModuleOrder.push(id);const out=ids.slice().sort((a,b)=>terminalModuleOrder.indexOf(a)-terminalModuleOrder.indexOf(b));terminalVisibleOrderIds=out;return out}
function moveTerminalModule(id,place,targetId=null,after=false){
 if(!analysisDefinitions()[id]||!['left','right','below','hidden'].includes(place))return;
 if(targetId===id)return;
 terminalModuleOrder=terminalModuleOrder.filter(key=>key!==id);
 const index=targetId?terminalModuleOrder.indexOf(targetId):-1;
 if(index>=0)terminalModuleOrder.splice(index+(after?1:0),0,id);else terminalModuleOrder.push(id);
 saveModuleArrangement();changeAnalysisPlacement(id,place);
}
analysisActions=function(id,place){if(!terminalExpanded)return '';return `<details class="terminal-module-menu"><summary aria-label="調整指標位置">調整</summary><div><button data-analysis-id="${id}" data-analysis-place="${place==='left'?'right':'left'}">移到${place==='left'?'右':'左'}側</button><button data-analysis-id="${id}" data-analysis-place="hidden">隱藏</button></div></details>`};
function terminalModuleTitle(id,label){return `<b data-module-collapse="${id}" role="button" tabindex="0" aria-expanded="${!terminalCollapsedModules.has(id)}" title="點按收合；按住拖曳換位">${label} <small>${terminalCollapsedModules.has(id)?'▸':'▾'}</small></b>`;}
function setTerminalWorkbench(open){
 terminalWorkbenchOpen=!!open;
 const terminal=$('.stock-terminal'),workbench=terminal?.querySelector('.terminal-workbench');
 if(workbench)workbench.hidden=!terminalWorkbenchOpen;
 terminal?.querySelector('[data-terminal-workbench-toggle]')?.setAttribute('aria-expanded',String(terminalWorkbenchOpen));
 const host=terminal?.querySelector('.terminal-library-host');if(host)delete host.dataset.open;
 refreshAnalysisWorkspace();
}
try{terminalPricePinned=localStorage.getItem('atlas-price-pinned-v1')!=='false'}catch{}
try{const saved=JSON.parse(localStorage.getItem('atlas-analysis-layout-v3')||'null');analysisLayout=saved&&typeof saved==='object'?saved:{...Object.fromEntries(Object.keys(financeMetricDefs).map(k=>['finance:'+k,'hidden'])),...terminalChipDefaults}}catch{analysisLayout={...terminalChipDefaults}}
const terminalAnalysisSave=analysisSave;
// 主力區塊以前只有說明文字、預設隱藏；有了歷史圖後，對每位使用者重新打開一次。
try{if(!localStorage.getItem('atlas-mainforce-shown-v1')){if(analysisLayout['chips:main']==='hidden')analysisLayout['chips:main']='below';localStorage.setItem('atlas-mainforce-shown-v1','1');try{localStorage.setItem('atlas-analysis-layout-v3',JSON.stringify(analysisLayout))}catch{}}}catch{}
analysisSave=function(){terminalAnalysisSave();try{localStorage.setItem('atlas-analysis-layout-v3',JSON.stringify(analysisLayout))}catch{}};
const terminalAnalysisSeries=analysisSeries;
// 主力：個股頁讀伺服器存好的每日歷史（近 60 個交易日起，逐日累積）。
const mainForceFull=new Map();
function mainForceSeries(co){
 const row=mainForceRows.get(co.yahoo),hist=[...(row?.history||[])];if(finite(row?.value)&&row.date&&!hist.some(h=>h.date===row.date))hist.push({date:row.date,value:row.value});
 const at=mainForceFull.get(co.yahoo);
 if(co.market==='TW'&&(!at||Date.now()-at>300000)){mainForceFull.set(co.yahoo,Date.now());fetch('/api/main-force?symbol='+encodeURIComponent(co.yahoo),{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(d?.symbol!==co.yahoo||!d.history?.length)return;const prev=mainForceRows.get(co.yahoo),hist=d.history.filter(h=>finite(h.value)).slice(0,-1).map(h=>({date:h.date,value:h.value})),last=d.history.at(-1);mainForceRows.set(co.yahoo,{...(prev||{}),...d,value:last.value,buy:last.buy,sell:last.sell,date:last.date,history:hist});if(typeof refreshAnalysisWorkspace==='function')refreshAnalysisWorkspace()}).catch(()=>{})}
 return hist.filter(h=>finite(h.value)).sort((a,b)=>a.date.localeCompare(b.date));
}
analysisSeries=function(co,id){if(id==='chips:main')return co.market==='TW'?mainForceSeries(co):[];return terminalAnalysisSeries(co,id)};

function comparisonActiveOverlays(){
 const ids=[...analysisOverlays],defs=analysisDefinitions();
 return `<div class="comparison-active-overlays">${ids.length?ids.map(id=>`<button type="button" data-remove-analysis-overlay="${esc(id)}" aria-label="移除${esc(defs[id]?.label||id)}疊加"><i style="background:${multiOverlayColor(id)}"></i>${esc((defs[id]?.label||id).replace('季度',''))} <span aria-hidden="true">×</span></button>`).join('')+'<button type="button" data-analysis-overlay-clear>全部移除</button>':'<small>尚未疊加</small>'}</div>`;
}
function financialComparisonLibrary(co){
 const defs=analysisDefinitions(),mode=typeof overlayDisplayMode==='string'?overlayDisplayMode:'value';
 return `<section class="terminal-workbench comparison-library"><div class="overlay-mode-row"><b>指標比較</b><div>${[['value','值'],['period','期增率'],['year','年增率']].map(([id,label])=>`<button data-overlay-display-mode="${id}" aria-pressed="${mode===id}">${label}</button>`).join('')}</div></div>${comparisonActiveOverlays()}${financialGroupTray(co)}<div class="comparison-indicator-grid">${Object.entries(defs).filter(([id])=>analysisSeries(co,id).some(r=>finite(r.value))).map(([id,def])=>{const rows=analysisSeries(co,id),last=rows.at(-1),shown=analysisHasOverlay(id);return `<div class="workbench-metric ${shown?'is-overlay-active':''}" data-analysis-drag="${id}"><button data-analysis-overlay="${id}" aria-pressed="${shown}" ${last?'':'disabled'}><span>${def.label.replace('季度','')}</span><b>${last?decimal(last.value,2)+def.unit:'—'}</b><small>${last?.date||'未取得'} · ${shown?'取消疊加':'疊加'}</small></button></div>`}).join('')}</div></section>`;
}
function terminalFinanceLibrary(co){
 if($('.stock-terminal')?.dataset.terminalView==='finance'&&terminalExpanded)return financialComparisonLibrary(co);
 const mode=typeof overlayDisplayMode==='string'?overlayDisplayMode:'value',active=Object.keys(financeMetricDefs).filter(key=>analysisHasOverlay('finance:'+key));
 return `<section class="terminal-workbench" ${terminalWorkbenchOpen?'':'hidden'}><div class="workbench-heading"><b>財務與籌碼工作區</b><button data-terminal-workbench-close>收合</button></div><p class="data-note">點「疊加」加入K線；已加入的指標可點按收回。</p><div class="overlay-mode-row"><b>疊加顯示</b><div role="group" aria-label="財務疊加顯示方式">${[['value','值'],['period','期增率'],['year','年增率']].map(([id,label])=>`<button data-overlay-display-mode="${id}" aria-pressed="${mode===id}">${label}</button>`).join('')}</div></div><div class="workbench-active-overlays"><b>已加入K線</b><div>${active.length?active.map(key=>`<button data-overlay-recall="finance:${key}" style="--overlay-color:${multiOverlayColor?.('finance:'+key)||financeMetricDefs[key].color}"><i></i>${financeMetricDefs[key].label.replace('季度','')}</button>`).join(''):'<small>尚未加入；點下方財務卡即可加入。</small>'}</div></div><h4>財務指標</h4>${financialGroupTray(co)}<div class="terminal-finance-tray">${Object.entries(financeMetricDefs).map(([key,def])=>{const data=financeCardData(co,key),last=data.rows.at(-1),shown=analysisHasOverlay('finance:'+key);return `<div class="workbench-metric ${shown?'is-overlay-active':''}" data-analysis-drag="finance:${key}" data-terminal-finance-preview="${key}"><button data-terminal-finance-preview="${key}" aria-pressed="${shown}" title="${last?.date||'來源未提供'} · ${data.basis}"><span>${def.label.replace('季度','')}</span><b>${last?decimal(last.value,2)+def.unit:'—'}</b><small>${shown?'取消疊加':data.basis+' · 疊加'}</small></button></div>`}).join('')}</div>${terminalFinancePreview?`<div class="workbench-finance-preview"><div class="finance-chart-title"><b>${financeMetricDefs[terminalFinancePreview].label.replace('季度','')}</b><button data-analysis-overlay="finance:${terminalFinancePreview}" aria-pressed="${analysisHasOverlay('finance:'+terminalFinancePreview)}">${analysisHasOverlay('finance:'+terminalFinancePreview)?'取消疊加':'疊加K線'}</button></div><button class="finance-preview-close" data-terminal-preview-close>收合財務趨勢</button>${financeMiniChart(co,terminalFinancePreview)}</div>`:''}<h4>籌碼指標</h4><div class="terminal-chip-tray">${Object.entries(chipModuleDefs).filter(([key])=>terminalModuleSupported(co,'chips:'+key)).map(([key,def])=>`<div data-analysis-drag="chips:${key}"><button data-analysis-id="chips:${key}" data-analysis-place="${terminalChipDefaults['chips:'+key]||'left'}">${def.label}<small>${analysisLayout['chips:'+key]==='hidden'?'加入':'已顯示'} · 整卡可拖</small></button></div>`).join('')}</div><button data-terminal-chip-reset>恢復400張／千張／主力／投信／外資配置</button><p class="data-note">400張已包含千張，不可相加。分點需要實際券商資料，不能拿量價推估代替。</p></section>`;
}
function terminalModuleSupported(co,id){return co.market==='TW'||!['over400','over1000','change400','change1000','trust','foreign','institutions','main','margin'].includes(id.replace(/^chips:/,''))}
function terminalModuleCard(co,id,place){
 if(!terminalModuleSupported(co,id))return '';
 const def=analysisDefinitions()[id];if(!def)return '';
 const state=analysisState(),bars=state?.all.slice(state.start,state.start+state.count)||[],points=bars.length?analysisModuleSeries(co,id,bars):[],cursor=def.type==='finance'?financeCardData(co,id.slice(8)).rows.at(-1):points[Math.max(0,Math.min(points.length-1,state?.cursor??points.length-1))],rows=analysisSeries(co,id),last=rows.at(-1);
 const cumulative=points.slice(0,(state?.cursor??points.length-1)+1).filter(Boolean).reduce((n,p)=>n+p.value,0),isFlow=id==='chips:trust'||id==='chips:foreign'||id==='chips:institutions'||id==='chips:main';
 const isHolder=['chips:over400','chips:over1000'].includes(id),isMargin=id==='chips:margin';
 const coverage=['chips:foreign','chips:trust'].includes(id)&&typeof extendedFlowCoverageNote==='function'?extendedFlowCoverageNote(co,id.split(':')[1]):isHolder&&co.market==='TW'?ownershipCoverageNote(co):'';
 const note=isHolder?(id==='chips:over400'?'<small class="terminal-module-note" title="包含1,000張以上持股">含千張</small>':'')+coverage:isMargin?'':isFlow?'<small class="terminal-module-note" title="柱＝日買賣超（張）；線＝已取得資料累計（獨立刻度；缺值不補零）">柱：買賣超｜線：累計</small>'+coverage:'';
 return `<section class="terminal-data-module" data-analysis-module="${id}" data-analysis-drag="${id}"><div class="terminal-module-heading">${terminalModuleTitle(id,def.label.replace('季度',''))}${analysisActions(id,place)}</div><div class="terminal-module-body" ${terminalCollapsedModules.has(id)?'hidden':''}><div class="terminal-module-values${isHolder||isFlow||isMargin?' has-chip-summary':''}"><strong>${cursor?decimal(cursor.value,2)+def.unit:'—'}</strong><small class="terminal-module-date">${(def.type==='finance'?cursor?.date:cursor?.sourceDate)||bars[Math.max(0,Math.min(points.length-1,state?.cursor??points.length-1))]?.date||last?.date||'資料未取得'}${!cursor&&bars.length?' · 尚無資料':''}${isFlow?' · 已取得資料累計 '+decimal(cumulative,1)+'張':''}</small>${note?`<span class="terminal-chip-summary">${note}</span>`:''}</div>${def.type==='finance'?financeMiniChart(co,id.slice(8)):terminalChipGraph(co,id,bars,points)}</div></section>`;
}
function terminalChipGraph(co,id,bars,points){
 const known=points.filter(Boolean),def=analysisDefinitions()[id],isHolder=['chips:over400','chips:over1000'].includes(id),holderHistory=isHolder?analysisSeries(co,id).filter(p=>finite(p.value)).slice().sort((a,b)=>a.date.localeCompare(b.date)):[];
 if(!known.length)return `<div class="terminal-data-empty">${co.market!=='TW'?'海外市場不適用台灣集保／法人日報口徑。':'所選期間沒有已取得的觀測值。'}</div>`;
 const W=900,H=112,L=16,R=76,T=10,B=22,x=i=>L+(i+.5)*(W-L-R)/bars.length,values=known.map(p=>p.value),lo=def.carry?Math.min(...values):Math.min(0,...values),hi=Math.max(...values,def.carry?-Infinity:0),pad=(hi-lo||Math.abs(hi)*.05||1)*.12,min=id==='chips:margin'?0:lo-pad,max=hi+pad,y=v=>T+(max-v)/(max-min)*(H-T-B),bw=Math.max(1,Math.min(18,(W-L-R)/bars.length*.7)),state=analysisState(),cursor=Math.max(0,Math.min(bars.length-1,state?.cursor??bars.length-1));
 let sum=0;const cumulative=points.map(p=>p?{...p,value:sum+=p.value}:null),cumValues=cumulative.filter(Boolean).map(p=>p.value),cmin=Math.min(0,...cumValues),cmax=Math.max(0,...cumValues),cy=v=>T+(cmax-v)/(cmax-cmin||1)*(H-T-B);
 return `<svg class="synced-chip-chart terminal-chip-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-label="${esc(def.label)}，日期對齊K線">${[min,(min+max)/2,max].map(v=>`<line class="chart-grid" x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}"/><text x="${W-R+5}" y="${y(v)+4}">${decimal(v,1)}</text>`).join('')}${known.filter(p=>isHolder?p.index===0||p.sourceDate!==points[p.index-1]?.sourceDate:id==='chips:margin'||!def.carry||p.index===0||p.value!==points[p.index-1]?.value).map(p=>{const prev=points[p.index-1],rise=def.carry?(prev?p.value>=prev.value:true):p.value>=0,prior=isHolder?holderHistory.findLast(r=>r.date<(p.sourceDate||p.date)):null,delta=prior?p.value-prior.value:null,color=isHolder?(delta===null||Math.abs(delta)<1e-8?'#94a3ad':delta>0?'var(--rise)':'var(--fall)'):(rise?'var(--rise)':'var(--fall)');return `<rect x="${x(p.index)-bw/2}" width="${bw}" y="${Math.min(y(p.value),y(def.carry?min:0))}" height="${Math.max(1,Math.abs(y(p.value)-y(def.carry?min:0)))}" fill="${color}" opacity=".65"/>`}).join('')}<path d="${analysisPath(def.carry?points:cumulative,x,def.carry?y:cy,!!def.carry)}" fill="none" stroke="${def.color}" stroke-width="2"/><line class="sync-crosshair" x1="${x(cursor)}" x2="${x(cursor)}" y1="${T}" y2="${H-B}"/><text x="${L}" y="${H-3}">${bars[0]?.date||''}</text><text x="${W-R}" text-anchor="end" y="${H-3}">${bars.at(-1)?.date||''}</text></svg>`;
}

function updateTerminalPriceDock(terminal){
 const price=terminal.querySelector('.broker-price-pane'),scroll=terminal.querySelector('.broker-charts-scroll'),section=terminal.querySelector('.research-chart');if(!price||!scroll||!section)return;
 let dock=terminal.querySelector('.terminal-price-dock');if(!dock){dock=document.createElement('div');dock.className='terminal-price-dock';terminal.insertBefore(dock,scroll)}
 const pinned=terminalPricePinned&&(!terminal.classList.contains('expanded')||matchMedia('(max-width:600px), (min-width:601px) and (max-width:1100px) and (orientation:portrait) and (pointer:coarse)').matches);
 if(pinned){if(section.parentElement!==dock)dock.append(section)}else if(section.parentElement!==price)price.prepend(section);
 dock.hidden=!pinned;
}
const dockSetTerminalExpanded=setTerminalExpanded;
setTerminalExpanded=function(expanded,focus=true){dockSetTerminalExpanded(expanded,focus);const terminal=$('.stock-terminal');if(terminal)updateTerminalPriceDock(terminal)};
function arrangeTerminalChartControls(){
 const terminal=$('.stock-terminal'),section=terminal?.querySelector('.research-chart');if(!section)return;
 let toolbar=section.querySelector('.chart-local-controls');if(!toolbar){toolbar=document.createElement('nav');toolbar.className='chart-local-controls';toolbar.setAttribute('aria-label','量價圖操作');section.append(toolbar)}
 const head=section.querySelector('.trade-chart-head');if(head){let pin=terminal.querySelector('[data-terminal-price-pin]');if(!pin){pin=document.createElement('button');pin.setAttribute('data-terminal-price-pin','')}pin.className='chart-pin-button';pin.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3h8l-2 6 4 5H6l4-5-2-6Z"/><path d="M12 14v7"/></svg>';pin.setAttribute('aria-label',terminalPricePinned?'取消固定量價':'固定量價');pin.title=terminalPricePinned?'取消固定量價':'固定量價';pin.setAttribute('aria-pressed',String(terminalPricePinned));if(pin.parentElement!==head)head.append(pin)}

 if(head){
  let actions=terminal.querySelector('.terminal-actions');
  if(!actions){const co=analysisCompany();if(co){actions=document.createElement('div');actions.className='terminal-actions';actions.innerHTML=`<button data-watch-toggle="${esc(co.yahoo)}">${isWatched(co.yahoo)?'★ 已自選':'☆ 加自選'}</button><button data-expand-terminal aria-pressed="${terminalExpanded}">${terminalExpanded?'縮回':'全螢幕'}</button>`}}
  if(actions){actions.classList.add('terminal-inline-actions');const pin=head.querySelector('[data-terminal-price-pin]');if(actions.parentElement!==head)head.insertBefore(actions,pin)}
 }
 const intervals=terminal.querySelector('.broker-intervals');if(intervals&&intervals.parentElement!==toolbar)toolbar.prepend(intervals);
 for(const selector of ['[data-price-alert-open]','.ma-settings']){const control=terminal.querySelector(selector);if(control&&control.parentElement!==toolbar)toolbar.append(control)}
}
refreshAnalysisWorkspace=function(){
 if(typeof desktopInspection!=='undefined')desktopInspection=null;
 const terminal=$('.stock-terminal'),co=analysisCompany();if(!terminal||!co||analysisDrag?.moved)return;
 const price=terminal.querySelector('.broker-price-pane'),sidebar=terminal.querySelector('.broker-finance-pane'),bottom=terminal.querySelector('.broker-chip-pane'),stage=terminal.querySelector('.trade-chart-stage');
 price.querySelector('.legacy-finance-left')?.remove();bottom.querySelector('.original-chip-panels')?.remove();
 const controls=terminal.querySelector('.broker-intervals');if(controls&&!controls.querySelector('[data-terminal-workbench-toggle]'))controls.insertAdjacentHTML('afterbegin','<b class="terminal-kline-label">K線</b><button data-terminal-workbench-toggle aria-expanded="false">財務與籌碼工作區</button>');
 controls?.querySelector('[data-terminal-workbench-toggle]')?.setAttribute('aria-expanded',String(terminalWorkbenchOpen));
 if(controls&&!terminal.querySelector('[data-terminal-price-pin]'))controls.insertAdjacentHTML('beforeend','<button data-terminal-price-pin>固定量價</button>');
 terminal.querySelector('[data-terminal-price-pin]')?.setAttribute('aria-pressed',String(terminalPricePinned));
 terminal.classList.toggle('price-pinned',terminalPricePinned);
 const quote=terminal.querySelector('.broker-quote-strip'),head=terminal.querySelector('.terminal-head');if(quote&&head&&quote.parentElement!==head)head.insertBefore(quote,head.querySelector('.terminal-actions'));
 sidebar.hidden=false;sidebar.dataset.analysisZone='right';bottom.dataset.analysisZone='left';if(stage)stage.dataset.analysisZone='overlay';
 terminal.classList.toggle('workbench-open',terminalWorkbenchOpen);
 if(!sidebar.querySelector('.terminal-library-host'))sidebar.innerHTML='<div class="terminal-library-host"></div><div class="terminal-right-data" data-analysis-zone="right"></div>';
 const library=sidebar.querySelector('.terminal-library-host');if(library.dataset.open!==String(terminalWorkbenchOpen)||library.dataset.symbol!==co.yahoo||library.dataset.preview!==String(terminalFinancePreview)){library.innerHTML=terminalFinanceLibrary(co);library.dataset.open=String(terminalWorkbenchOpen);library.dataset.symbol=co.yahoo;library.dataset.preview=String(terminalFinancePreview)}
 const visible=Object.keys(analysisDefinitions()).filter(id=>terminalModuleSupported(co,id)&&analysisLayout[id]&&analysisLayout[id]!=='hidden');
 const compact=!terminalExpanded,chipPriority=['chips:over400','chips:over1000','chips:trust','chips:foreign','chips:margin'];
 terminalVisibleOrderIds=null;const left=compact?visible.slice().sort((a,b)=>(a==='chips:margin'?100:chipPriority.indexOf(a)<0?99:chipPriority.indexOf(a))-(b==='chips:margin'?100:chipPriority.indexOf(b)<0?99:chipPriority.indexOf(b))):visible.filter(id=>analysisLayout[id]==='left'||analysisLayout[id]==='below'),right=compact?[]:visible.filter(id=>analysisLayout[id]==='right');
 const leftMarkup=`<div class="terminal-left-data" data-analysis-zone="left">${(terminalRenderedCards=[],orderedTerminalModules(left).map(id=>{const h=terminalModuleCard(co,id,'left');if(h){const m=/data-module-collapse="[^"]*"[^>]*>([^<]*)/.exec(h);terminalRenderedCards.push([id,(m?.[1]||analysisDefinitions()[id]?.label||id).trim()])}return h}).join(''))}${terminalDataSettingsMarkup(co)}</div>`;
 if(bottom.cachedModuleMarkup!==leftMarkup){bottom.innerHTML=leftMarkup;bottom.cachedModuleMarkup=leftMarkup}
 const rightHost=sidebar.querySelector('.terminal-right-data'),rightMarkup=orderedTerminalModules(right).map(id=>terminalModuleCard(co,id,'right')).join('');
 if(rightHost.cachedModuleMarkup!==rightMarkup){rightHost.innerHTML=rightMarkup;rightHost.cachedModuleMarkup=rightMarkup}
 sidebar.hidden=compact&&!terminalWorkbenchOpen;
 updateTerminalPriceDock(terminal);arrangeTerminalChartControls();
};
/* Do not regenerate obsolete chip stacks alongside the single module renderer. */
syncBrokerWindow=function(id,state){refreshAnalysisWorkspace()};
document.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){const title=e.target.closest('[data-module-collapse]');if(title){e.preventDefault();title.click()}}});
document.addEventListener('click',e=>{
 const group=e.target.closest('[data-finance-group]');if(group){toggleAnalysisOverlay('group:'+group.dataset.financeGroup);return}
 const collapse=e.target.closest('[data-module-collapse]');if(collapse){const id=collapse.dataset.moduleCollapse;terminalCollapsedModules.has(id)?terminalCollapsedModules.delete(id):terminalCollapsedModules.add(id);saveModuleArrangement();refreshAnalysisWorkspace();return}
 if(e.target.closest('[data-terminal-workbench-toggle]')){setTerminalWorkbench(!terminalWorkbenchOpen)}
 if(e.target.closest('[data-terminal-workbench-close]')){setTerminalWorkbench(false)}
 const preview=e.target.closest('[data-terminal-finance-preview]');if(preview){const key=preview.dataset.terminalFinancePreview;terminalFinancePreview=null;if(analysisHasOverlay('finance:'+key))removeAnalysisOverlay('finance:'+key);else chooseAnalysisOverlay('finance:'+key)}
 if(e.target.closest('[data-terminal-preview-close]')){terminalFinancePreview=null;refreshAnalysisWorkspace()}
 const pin=e.target.closest('[data-terminal-price-pin]');if(pin){terminalPricePinned=!terminalPricePinned;try{localStorage.setItem('atlas-price-pinned-v1',String(terminalPricePinned))}catch{}refreshAnalysisWorkspace()}
 const recall=e.target.closest('[data-overlay-recall]');if(recall){const id=recall.dataset.overlayRecall;terminalFinancePreview=id.slice(8);chooseAnalysisOverlay(id)}
 if(e.target.closest('[data-terminal-chip-reset]')){for(const id of Object.keys(chipModuleDefs))analysisLayout['chips:'+id]='hidden';Object.assign(analysisLayout,terminalChipDefaults);analysisSave();refreshAnalysisWorkspace()}
});
if(selectedCompany)renderPanel();

function ownershipCoverageNote(co){const rows=ownership.series?.[co.symbol]||[],coverage=ownership.coverage?.[co.symbol],source=ownership.sources?.[co.symbol];if(!rows.length)return '';return `<small class="terminal-module-note">${rows[0].date}～${rows.at(-1).date} · ${rows.length} 期${source?` · <a href="${esc(source)}" target="_blank" rel="noopener">集保歷史來源</a>`:''}${coverage?.status==='partial'?' · 歷史仍有缺漏':''}</small>`;}

document.addEventListener('click',e=>{const b=e.target.closest('[data-add-below]');if(!b)return;terminalAddDataOpen=false;analysisLayout[b.dataset.addBelow]='below';analysisSave();refreshAnalysisWorkspace()});

/* 「數據顯示設定」：所有數據卡一次列出，勾選＝顯示、取消＝不顯示 */
function terminalDataSettingsMarkup(co){
 const groups=[['chips:','籌碼'],['finance:','財務'],['','其他']],entries=Object.entries(analysisDefinitions()).filter(([id])=>terminalModuleSupported(co,id));
 const shown=id=>!!analysisLayout[id]&&analysisLayout[id]!=='hidden',count=entries.filter(([id])=>shown(id)).length;
 const used=new Set(),body=groups.map(([prefix,label])=>{const items=entries.filter(([id])=>!used.has(id)&&(!prefix||id.startsWith(prefix)));items.forEach(([id])=>used.add(id));return items.length?`<div class="data-settings-group"><h5>${label}</h5><div class="data-settings-boxes">${items.map(([id,def])=>`<label class="data-settings-box" data-on="${shown(id)}" title="勾選或拖到上方「顯示順序」即可顯示"><input type="checkbox" data-module-toggle="${esc(id)}" ${shown(id)?'checked':''}><span>${esc(def.label)}</span></label>`).join('')}</div></div>`:''}).join('');
 const orderCards=terminalRenderedCards||[],orderRow=orderCards.length>=0?`<div class="data-settings-group data-order-group"><h5>顯示順序 <small>拖曳排序；下方方塊拖進來＝顯示，拖出去＝不顯示</small></h5><div class="data-order-boxes">${orderCards.map(([id,label],i)=>`<span class="data-order-box" data-order-id="${esc(id)}"><i>${i+1}</i>${esc(label)}</span>`).join('')}</div></div>`:'';
 return `<details class="terminal-add-data"${terminalAddDataOpen?' open':''}><summary aria-label="數據顯示設定">數據顯示設定 <small>已顯示 ${count}／${entries.length}</small></summary><p class="data-settings-note">勾選＝顯示，取消＝不顯示；新勾選的會加在最下方。</p>${orderRow}${body}</details>`;
}
document.addEventListener('change',e=>{const t=e.target;if(!t.matches?.('[data-module-toggle]'))return;t.blur();const id=t.dataset.moduleToggle;terminalAddDataOpen=true;if(t.checked){analysisLayout[id]='below'}else{analysisLayout[id]='hidden';try{terminalCollapsedModules.delete(id);saveModuleArrangement()}catch{}}analysisSave();forceTerminalRefresh()});

/* 顯示順序：拖曳排序；把下方方塊拖進「顯示順序」＝顯示並放在該位置；把順序方塊拖出去＝不顯示 */
let terminalOrderDrag=null;
const orderRefreshBase=refreshAnalysisWorkspace;
refreshAnalysisWorkspace=function(...a){if(terminalOrderDrag)return;return orderRefreshBase.apply(this,a)};
function orderCardMembers(id){const g=typeof pairedChipGroups!=='undefined'?Object.values(pairedChipGroups).find(x=>x.keys.includes(id.replace(/^chips:/,''))):null;return g?g.keys.map(k=>'chips:'+k):[id]}
document.addEventListener('pointerdown',e=>{if(e.button!==0)return;const box=e.target.closest?.('.data-order-box,.data-settings-box');if(!box)return;if(box.matches('.data-settings-box')&&(e.target.closest('input')||e.pointerType!=='mouse'))return;const settings=box.closest('.terminal-add-data');if(!settings)return;
 terminalOrderDrag={box,kind:box.matches('.data-order-box')?'order':'add',id:box.dataset.orderId||box.querySelector('[data-module-toggle]')?.dataset.moduleToggle,settings,list:settings.querySelector('.data-order-boxes'),x:e.clientX,y:e.clientY,pid:e.pointerId,started:false};e.preventDefault();e.stopImmediatePropagation()},true);
document.addEventListener('dragstart',e=>{if(e.target.closest?.('.terminal-add-data'))e.preventDefault()},true);
document.addEventListener('pointermove',e=>{const d=terminalOrderDrag;if(!d||e.pointerId!==d.pid)return;
 if(!d.started){if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<6)return;d.started=true;document.body.classList.add('frame-dragging');try{getSelection().removeAllRanges()}catch{}
  if(d.kind==='order'){const r0=d.box.getBoundingClientRect();d.offX=d.x-r0.left;d.offY=d.y-r0.top;d.box.classList.add('dragging')}else{const g=d.box.cloneNode(true);g.classList.add('data-drag-ghost');document.body.append(g);d.ghost=g;d.box.classList.add('drag-source');if(!d.list){const grp=document.createElement('div');grp.className='data-settings-group data-order-group';grp.innerHTML='<h5>顯示順序</h5><div class="data-order-boxes"></div>';d.settings.querySelector('.data-settings-note')?.after(grp);d.list=grp.querySelector('.data-order-boxes')}d.slot=document.createElement('span');d.slot.className='data-order-box data-order-slot';d.slot.textContent='放這裡顯示'}}
 e.preventDefault();
 if(d.ghost){d.ghost.style.left=(e.clientX+8)+'px';d.ghost.style.top=(e.clientY+8)+'px'}
 const lr=d.list?.getBoundingClientRect(),inList=lr&&e.clientX>=lr.left-12&&e.clientX<=lr.right+12&&e.clientY>=lr.top-14&&e.clientY<=lr.bottom+14;
 d.list?.classList.toggle('drop-ready',d.kind==='add'&&inList);d.inList=inList;
 const moving=d.kind==='order'?d.box:d.slot;
 if(d.kind==='order'){d.box.classList.toggle('will-remove',!inList);followFinger(d,e)}
 if(!inList){if(d.kind==='add')d.slot.remove();return}
 const t=document.elementFromPoint(e.clientX,e.clientY)?.closest('.data-order-box');
 if(!t||t===moving||t.parentElement!==d.list){if(d.kind==='add'&&!d.slot.isConnected)d.list.append(d.slot);return}
 if(t.dataset.flip)return;const r=t.getBoundingClientRect(),after=e.clientY>r.bottom?true:e.clientY<r.top?false:e.clientX>r.left+r.width/2;
 if((after?t.nextElementSibling:t.previousElementSibling)===moving)return;
 const sibs=[...d.list.children].filter(b=>b!==d.box),first=new Map(sibs.map(b=>[b,b.getBoundingClientRect()]));
 t[after?'after':'before'](moving);
 for(const b of sibs){const o=first.get(b),n=b.getBoundingClientRect(),dx=o.left-n.left,dy=o.top-n.top;if(!dx&&!dy)continue;b.dataset.flip='1';b.style.transition='none';b.style.transform=`translate(${dx}px,${dy}px)`;b.getBoundingClientRect();b.style.transition='transform .2s cubic-bezier(.2,.8,.2,1)';b.style.transform='';setTimeout(()=>{delete b.dataset.flip;b.style.transition=''},210)}
 followFinger(d,e);
 [...d.list.querySelectorAll('.data-order-box:not(.data-order-slot)')].forEach((b,i)=>{const n=b.querySelector('i');if(n)n.textContent=i+1})},{capture:true,passive:false});
function followFinger(d,e){if(d.kind!=='order')return;const b=d.box;b.style.transform='none';const r=b.getBoundingClientRect();b.style.transform=`translate(${e.clientX-d.offX-r.left}px,${e.clientY-d.offY-r.top}px) scale(1.04)`}
const finishOrderDrag=()=>{const d=terminalOrderDrag;terminalOrderDrag=null;document.body.classList.remove('frame-dragging');if(!d?.started)return;
 d.ghost?.remove();if(d.kind==='order'&&d.inList){d.box.style.transition='transform .18s cubic-bezier(.2,.8,.2,1)';d.box.style.transform=''}d.box.classList.remove('dragging','drag-source','will-remove');d.list?.classList.remove('drop-ready');
 const stop=ev=>{ev.stopPropagation();ev.preventDefault()};window.addEventListener('click',stop,{capture:true,once:true});setTimeout(()=>window.removeEventListener('click',stop,true),80);
 let changed=false;
 if(d.kind==='order'&&!d.inList){for(const m of orderCardMembers(d.id))if(analysisDefinitions()[m]){analysisLayout[m]='hidden';try{terminalCollapsedModules.delete(m)}catch{}}changed=true}
 else if(d.kind==='add'&&d.inList&&d.id){analysisLayout[d.id]='below';changed=true}
 const ids=[...(d.list?.querySelectorAll('.data-order-box')||[])].map(b=>b.classList.contains('data-order-slot')?(d.inList?d.id:null):b.dataset.orderId).filter(Boolean);
 d.slot?.remove();
 terminalModuleOrder=[...ids,...terminalModuleOrder.filter(id=>!ids.includes(id))];saveModuleArrangement();if(changed)analysisSave();terminalAddDataOpen=true;
 setTimeout(forceTerminalRefresh,200)};
document.addEventListener('pointerup',finishOrderDrag,true);document.addEventListener('pointercancel',finishOrderDrag,true);

function forceTerminalRefresh(){const b=document.querySelector('.stock-terminal .broker-chip-pane');if(b)b.cachedModuleMarkup=null;window.forceWorkspaceRefresh=true;try{refreshAnalysisWorkspace()}finally{window.forceWorkspaceRefresh=false}}
