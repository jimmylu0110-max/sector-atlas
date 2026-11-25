/* Movable financial and ownership modules. Data dates remain explicit. */
Object.assign(financeMetricDefs,{
 grossProfit:{label:'季度毛利',unit:'億',kind:'growth',color:'#38bdf8'},
 operatingIncome:{label:'季度營業利益',unit:'億',kind:'growth',color:'#a78bfa'},
 netIncome:{label:'季度淨利',unit:'億',kind:'growth',color:'#34d399'},
 operatingCash:{label:'季度營運現金流',unit:'億',kind:'growth',color:'#22d3ee'},
 freeCash:{label:'季度自由現金流',unit:'億',kind:'growth',color:'#fb923c'},
 cash:{label:'現金及約當現金',unit:'億',kind:'growth',color:'#60a5fa'},
 debt:{label:'有息負債',unit:'億',kind:'growth',color:'#f87171'},
 inventory:{label:'存貨',unit:'億',kind:'growth',color:'#c084fc'},
 equity:{label:'股東權益',unit:'億',kind:'growth',color:'#4ade80'}
});
const workspaceFinanceSeries=financeSeries;
financeSeries=function(co,key){
 const q=fundamentals[co.yahoo]?.quarterly||{},field={grossProfit:'GrossProfit',operatingIncome:'OperatingIncome',netIncome:'NetIncome',operatingCash:'OperatingCashFlow',cash:'CashAndCashEquivalents',debt:'TotalDebt',inventory:'Inventory',equity:'StockholdersEquity'}[key];
 if(field)return(q[field]||[]).map(x=>({...x,value:x.value/1e8})).filter(x=>finite(x.value)).sort((a,b)=>a.date.localeCompare(b.date));
 if(key==='freeCash')return(q.OperatingCashFlow||[]).map(x=>{const c=(q.CapitalExpenditure||[]).find(r=>r.date===x.date&&r.currency===x.currency);return{...x,value:c?(x.value-Math.abs(c.value))/1e8:null}}).filter(x=>finite(x.value));
 return workspaceFinanceSeries(co,key);
};
const chipModuleDefs={
 over400:{label:'400張以上大戶持股',unit:'%',color:'#38bdf8',carry:true},
 over1000:{label:'1,000張以上大戶持股',unit:'%',color:'#a78bfa',carry:true},
 change400:{label:'400張大戶週變化',unit:'百分點',color:'#38bdf8'},
 change1000:{label:'1,000張大戶週變化',unit:'百分點',color:'#a78bfa'},
 trust:{label:'投信買賣超',unit:'張',color:'#fbbf24'},
 foreign:{label:'外資買賣超',unit:'張',color:'#34d399'},
 institutions:{label:'外資＋投信買賣超',unit:'張',color:'#fb923c'}
};
const analysisDefinitions=()=>Object.fromEntries([...Object.entries(financeMetricDefs).map(([key,v])=>['finance:'+key,{...v,type:'finance',carry:true}]),...Object.entries(chipModuleDefs).map(([key,v])=>['chips:'+key,{...v,type:'chips'}])]);
const analysisDefaultLayout=()=>Object.fromEntries([...Object.keys(financeMetricDefs).map(key=>['finance:'+key,'left']),['chips:over400','below'],['chips:over1000','below'],['chips:trust','below'],['chips:foreign','below']]);
let analysisLayout=analysisDefaultLayout(),analysisOverlay=null,analysisDrag=null,analysisClickUntil=0,analysisPending=false;
try{const saved=JSON.parse(localStorage.getItem('atlas-analysis-layout-v2')||'null');if(saved&&typeof saved==='object')for(const [id,place]of Object.entries(saved))if(analysisDefinitions()[id]&&['left','right','below','hidden'].includes(place))analysisLayout[id]=place;const overlay=localStorage.getItem('atlas-analysis-overlay-v1');analysisOverlay=analysisDefinitions()[overlay]?overlay:financeOverlayMetric?'finance:'+financeOverlayMetric:null}catch{}
function analysisSave(){try{localStorage.setItem('atlas-analysis-layout-v2',JSON.stringify(analysisLayout));if(analysisOverlay)localStorage.setItem('atlas-analysis-overlay-v1',analysisOverlay);else localStorage.removeItem('atlas-analysis-overlay-v1')}catch{}}
function analysisCompany(){const symbol=$('.stock-terminal')?.dataset.brokerSymbol;return uniqCompanies().find(co=>co.yahoo===symbol)}
function analysisState(){const chart=$('.stock-terminal .trade-chart');return chart?tradeChartStore.get(chart.dataset.tradeChart):null}
function analysisSeries(co,id){
 if(id.startsWith('finance:'))return financeCardData(co,id.slice(8)).rows;
 const key=id.slice(6),holderRows=new Map((ownership.series?.[co.symbol]||[]).map(r=>[r.date,r])),latestHolder=ownership.rows?.[co.symbol];
 if(latestHolder)holderRows.set(latestHolder.date,{...holderRows.get(latestHolder.date),...latestHolder});
 const all=[...holderRows.values()].sort((a,b)=>a.date.localeCompare(b.date));
 if(key.startsWith('over'))return all.filter(r=>finite(r[key])).map(r=>({date:r.date,value:r[key]}));
 if(key.startsWith('change')){const field=key==='change400'?'over400':'over1000';return all.map((r,i)=>({date:r.date,value:i&&finite(r[field])&&finite(all[i-1][field])?r[field]-all[i-1][field]:null})).filter(r=>finite(r.value))}
 const trust=companyFlow(co,'trust'),foreign=companyFlow(co,'foreign');
 if(key==='institutions')return foreign.map(r=>{const t=trust.find(x=>x.date===r.date);return{date:r.date,value:finite(r.value)&&finite(t?.value)?(r.value+t.value)/1000:null}}).filter(r=>finite(r.value));
 return(key==='trust'?trust:foreign).filter(r=>finite(r.value)).map(r=>({date:r.date,value:r.value/1000}));
}
/* Fiscal/weekly observations carry forward only after their period date. Never fill flow gaps. */
function analysisPoints(series,bars,carry=false){
 const rows=series.filter(r=>finite(r.value)&&r.date).slice().sort((a,b)=>a.date.localeCompare(b.date));
 return bars.map((bar,i)=>{const lower=bars[i-1]?.date,point=carry?rows.findLast(r=>r.date<=bar.date):rows.find(r=>r.date===bar.date);return point?{index:i,date:bar.date,sourceDate:point.date,value:point.value}:null});
}
function analysisModuleSeries(co,id,bars){
 const def=analysisDefinitions()[id],raw=analysisSeries(co,id);if(def.carry||!id.startsWith('chips:')||id.includes('change'))return analysisPoints(raw,bars,!!def.carry);
 const state=analysisState(),daily=quoteFor(co)?.bars||[],prior=state?.all[state.start-1]?.date||periodLowerBound(bars[0]?.date||'2000-01-01',stockInterval);
 return bars.map((b,i)=>{const lower=bars[i-1]?.date||prior,days=daily.filter(d=>d.date>lower&&d.date<=b.date),rows=raw.filter(r=>finite(r.value)&&r.date>lower&&r.date<=b.date);return days.length&&rows.length===days.length?{index:i,date:b.date,sourceDate:b.date,value:rows.reduce((s,r)=>s+r.value,0)}:null});
}
function analysisPath(points,x,y,step){let started=false;return points.map(p=>{if(!p){started=false;return''}const xx=x(p.index).toFixed(2),yy=y(p.value).toFixed(2),d=!started?'M'+xx+','+yy:step?'H'+xx+'V'+yy:'L'+xx+','+yy;started=true;return d}).join(' ')}
function analysisModuleGraph(co,id){
 const def=analysisDefinitions()[id],state=analysisState(),bars=state?.all.slice(state.start,state.start+state.count)||[];
 if(def.type==='finance')return financeMiniChart(co,id.slice(8));
 const points=analysisModuleSeries(co,id,bars),known=points.filter(Boolean);if(!known.length)return '<p class="data-note">此日期範圍尚無來源觀測值。可縮小K線時間軸查看較長期間。</p>';
 const W=900,H=132,L=16,R=76,T=15,B=25,values=known.map(p=>p.value),signed=!def.carry,lo=signed?Math.min(0,...values):Math.min(...values),hi=Math.max(0,...values),pad=(hi-lo||Math.abs(hi)*.05||1)*.12,min=lo-pad,max=hi+pad,w=W-L-R,x=i=>L+(i+.5)*w/Math.max(1,bars.length),y=v=>T+(max-v)/(max-min)*(H-T-B),cursor=Math.max(0,Math.min(bars.length-1,state?.cursor??bars.length-1)),barW=Math.max(1,Math.min(16,w/Math.max(1,bars.length)*.65)),focus=points[cursor];
 return `<div class="analysis-cursor-value">${bars[cursor]?.date||''} · ${focus?decimal(focus.value,2)+' '+def.unit:'—'}${focus&&focus.sourceDate!==focus.date?' · 觀測 '+focus.sourceDate:''}</div><svg class="synced-chip-chart analysis-chart" viewBox="0 0 ${W} ${H}" aria-label="${esc(def.label)}，日期對齊K線">${[0,.5,1].map(t=>{const v=min+(max-min)*t;return `<line class="chart-grid" x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}"/><text x="${W-R+5}" y="${y(v)+4}">${decimal(v,1)}</text>`}).join('')}${known.filter(p=>!def.carry||p.date===p.sourceDate||p.index===0).map(p=>{const prev=points[p.index-1],rise=def.carry?prev&&p.value>=prev.value:p.value>=0;return `<rect x="${x(p.index)-barW/2}" width="${barW}" y="${Math.min(y(p.value),y(signed?0:min))}" height="${Math.max(1,Math.abs(y(p.value)-y(signed?0:min)))}" fill="${rise?'var(--rise)':'var(--fall)'}"><title>${p.sourceDate} ${decimal(p.value,2)}${def.unit}</title></rect>`}).join('')}${def.carry?`<path d="${analysisPath(points,x,y,true)}" fill="none" stroke="${def.color}" stroke-width="2"/>`:''}<line class="sync-crosshair" x1="${x(cursor)}" x2="${x(cursor)}" y1="${T}" y2="${H-B}"/><text x="${L}" y="${H-4}">${bars[0]?.date||''}</text><text text-anchor="end" x="${W-R}" y="${H-4}">${bars.at(-1)?.date||''}</text></svg>`;
}
function analysisActions(){return ''}
function analysisCard(co,id,place){const def=analysisDefinitions()[id],rows=analysisSeries(co,id),last=rows.at(-1);return `<section class="analysis-module" data-analysis-module="${esc(id)}" data-analysis-drag="${esc(id)}"><div class="analysis-card-head"><b>${def.label}</b><small>${last?.date||'尚未取得'}${last?' · '+decimal(last.value,2)+' '+def.unit:''}</small></div>${terminalExpanded?analysisActions(id,place):`<button data-analysis-id="${esc(id)}" data-analysis-place="hidden">隱藏</button>`}${analysisModuleGraph(co,id)}<p class="data-note">${def.type==='finance'?'来源：財報季度／TTM序列（依圖示）；疊加以財報期末定位，不代表當日已公告，不適用回測。':def.carry||id.includes('change')?'來源：集保週資料；400張已包含1,000張，不能相加。':'來源：盤後法人日報；週／月K須包含該期完整交易日才加總。'}</p></section>`}
function legacyFinanceWorkbench(co){const keys=Object.keys(financeMetricDefs).filter(key=>analysisLayout['finance:'+key]==='left'),key=financePreviewMetric&&keys.includes(financePreviewMetric)?financePreviewMetric:keys[0]||'revenue',def=financeMetricDefs[key],latest=financeCardData(co,key).rows.at(-1);return `<section class="finance-workbench legacy-finance-left" data-analysis-zone="left"><div class="finance-workbench-head"><div><b>財務趨勢</b><small>原本財務卡片；按住拖曳可移到右側</small></div></div><div class="finance-metric-tray">${keys.map(id=>{const m=financeMetricDefs[id],last=financeCardData(co,id).rows.at(-1);return `<button type="button" data-finance-metric="${id}" data-analysis-drag="finance:${id}" class="${id===key?'active':''}" aria-pressed="${id===analysisOverlay?.slice(8)}"><i style="background:${m.color}"></i><span>${m.label.replace('季度','')}</span><b>${last?decimal(last.value,1)+m.unit:'—'}</b></button>`}).join('')}</div>${keys.length?`<div class="finance-chart-title"><b>${def.label.replace('季度','')} · ${financeCardData(co,key).basis}</b><span>${latest?.date||'—'} · ${latest?decimal(latest.value,2)+def.unit:'—'}</span></div>${financeMiniChart(co,key)}`:'<p class="data-note">財務指標已移至右側；可從「新增／恢復指標」加入左側。</p>'}<p class="data-note">保留原本財務數據形式；季度資料依公告期末定位，疊加線使用獨立左軸。</p></section>`}
financeWorkbench=function(co){return `<section class="finance-workbench"><div class="finance-workbench-head"><div><b>財務與籌碼工作區</b><small>指標可拖到左側、右側或K線</small></div></div><details class="analysis-library"><summary>新增／恢復指標</summary>${['finance','chips'].map(type=>`<h4>${type==='finance'?'財務':'籌碼'}</h4><div class="analysis-library-grid">${Object.entries(analysisDefinitions()).filter(([,d])=>d.type===type).map(([id,d])=>`<button data-analysis-id="${id}" data-analysis-place="${d.type==='finance'?'left':'below'}">${d.label}<small>${analysisLayout[id]&&analysisLayout[id]!=='hidden'?'已顯示':'加入'+(d.type==='finance'?'左側':'下方')}</small></button>`).join('')}</div>`).join('')}</details><p class="data-note">配置會記住並沿用到其他個股。疊加線使用彩色獨立縱軸，股價仍使用右軸。</p><div class="analysis-drop-hint">拖到此處放右側</div><div class="workspace-right-modules"></div></section>`};
function refreshAnalysisWorkspace(){
 const terminal=$('.stock-terminal'),co=analysisCompany();if(!terminal||!co||analysisDrag?.moved)return;
 const price=terminal.querySelector('.broker-price-pane'),sidebar=terminal.querySelector('.broker-finance-pane'),bottom=terminal.querySelector('.broker-chip-pane'),stage=terminal.querySelector('.trade-chart-stage');
 if(price&&!price.querySelector('.legacy-finance-left'))price.insertAdjacentHTML('beforeend',legacyFinanceWorkbench(co));
 sidebar.hidden=!terminalExpanded;sidebar.dataset.analysisZone='right';bottom.dataset.analysisZone='below';if(stage)stage.dataset.analysisZone='overlay';
 if(!sidebar.querySelector('.workspace-right-modules'))sidebar.innerHTML=financeWorkbench(co);
 const defs=analysisDefinitions(),visible=Object.keys(defs).filter(id=>analysisLayout[id]&&analysisLayout[id]!=='hidden'),below=visible.filter(id=>terminalExpanded?analysisLayout[id]==='below':id.startsWith('chips:')),right=visible.filter(id=>analysisLayout[id]==='right');
 let original=bottom.querySelector('.original-chip-panels');if(!original){const html=bottom.innerHTML;bottom.innerHTML=`<div class="original-chip-panels">${html||chipPanels(co)}</div><div class="analysis-below-modules"></div>`;original=bottom.querySelector('.original-chip-panels')}
 const belowHost=bottom.querySelector('.analysis-below-modules');if(belowHost)belowHost.innerHTML=(terminalExpanded?'<div class="analysis-drop-hint">拖到此處放在K線下方</div>':'')+below.map(id=>analysisCard(co,id,'below')).join('')+(!terminalExpanded?'<button data-analysis-restore-chips>恢復籌碼副圖</button>':'');
 const left=price.querySelector('.legacy-finance-left');if(left)left.outerHTML=legacyFinanceWorkbench(co);
 if(terminalExpanded)sidebar.querySelector('.workspace-right-modules').innerHTML=right.map(id=>analysisCard(co,id,'right')).join('');
}
function changeAnalysisPlacement(id,place){if(!analysisDefinitions()[id]||!['left','right','below','hidden'].includes(place))return;analysisLayout[id]=place;if(place==='hidden'&&analysisOverlay===id)analysisOverlay=null;analysisSave();refreshAnalysisWorkspace();const co=analysisCompany();if(co)applyFinancialOverlay(co)}
function analysisHasOverlay(id){return analysisOverlay===id}
function toggleAnalysisOverlay(id){chooseAnalysisOverlay(analysisHasOverlay(id)?null:id)}
function chooseAnalysisOverlay(id){if(id&&!analysisDefinitions()[id])return;analysisOverlay=id;financeOverlayMetric=id?.startsWith('finance:')?id.slice(8):null;analysisSave();const co=analysisCompany();if(co){applyFinancialOverlay(co);refreshAnalysisWorkspace()}}
/* Keep price scale unchanged. The overlay has an explicitly labelled independent left scale. */
applyFinancialOverlay=function(co){
 const terminal=$('.stock-terminal'),chart=terminal?.querySelector('.trade-chart'),state=chart&&tradeChartStore.get(chart.dataset.tradeChart);if(!state)return;
 if(state.overlayValues?.length){state.overlayValues=[];state.financeScaleKey='';renderTradeChartWithBroker(chart.dataset.tradeChart)}
 const stage=chart.querySelector('.trade-chart-stage'),svg=chart.querySelector('.market-chart');svg?.querySelectorAll('.finance-price-overlay').forEach(n=>n.remove());stage?.querySelectorAll('.finance-overlay-legend').forEach(n=>n.remove());
 if(!analysisOverlay||!svg)return;const def=analysisDefinitions()[analysisOverlay],bars=state.all.slice(state.start,state.start+state.count),points=analysisModuleSeries(co,analysisOverlay,bars),known=points.filter(Boolean);
 if(!known.length){stage.insertAdjacentHTML('beforeend',`<div class="finance-overlay-legend unavailable">${def.label}：目前日期範圍無觀測值 <button data-analysis-overlay-clear>移除</button></div>`);return}
 const values=known.map(p=>p.value),lo=Math.min(...values),hi=Math.max(...values),pad=(hi-lo||Math.abs(hi)*.05||1)*.1,min=lo-pad,max=hi+pad,L=16,R=76,W=900,H=300,T=16,B=44,x=i=>L+(i+.5)*(W-L-R)/bars.length,y=v=>T+(max-v)/(max-min)*(H-T-B),path=analysisPath(points,x,y,!!def.carry),cursor=points[Math.max(0,Math.min(points.length-1,state.cursor))],unique=new Set(known.map(p=>p.sourceDate)).size;
 svg.insertAdjacentHTML('beforeend',`<g class="finance-price-overlay" style="--finance-color:${def.color}"><path d="${path}"/>${[lo,(lo+hi)/2,hi].filter((v,i,a)=>a.indexOf(v)===i).map(v=>`<text x="22" y="${y(v)-4}" fill="${def.color}" class="analysis-axis-label">${decimal(v,2)}${def.unit}</text>`).join('')}${known.filter((p,i,a)=>!i||p.sourceDate!==a[i-1].sourceDate).map(p=>`<circle cx="${x(p.index)}" cy="${y(p.value)}" r="3"><title>${p.sourceDate} ${decimal(p.value,2)}${def.unit}</title></circle>`).join('')}</g>`);
 stage.insertAdjacentHTML('beforeend',`<div class="finance-overlay-legend"><i style="background:${def.color}"></i>${def.label} · 獨立左軸 ${cursor?decimal(cursor.value,2)+def.unit:'—'}${unique===1?' · 僅一期':''}<button data-analysis-overlay-clear>移除</button></div>`);
};
setFinanceOverlay=function(metric){chooseAnalysisOverlay(metric?'finance:'+metric:null)};
const workspaceCompanyRender=renderCompany;renderCompany=function(co){workspaceCompanyRender(co);refreshAnalysisWorkspace();applyFinancialOverlay(co)};
const workspaceExpand=setTerminalExpanded;setTerminalExpanded=function(expanded,focus=true){workspaceExpand(expanded,focus);refreshAnalysisWorkspace();const co=analysisCompany();if(co)applyFinancialOverlay(co)};
const workspaceSync=syncBrokerWindow;syncBrokerWindow=function(id,state){workspaceSync(id,state);refreshAnalysisWorkspace()};
const workspacePanelRender=renderPanel;renderPanel=function(){if(analysisDrag){analysisPending=true;return}workspacePanelRender()};
document.addEventListener('click',e=>{
 if(Date.now()<analysisClickUntil&&e.target.closest('.stock-terminal')){e.preventDefault();e.stopImmediatePropagation();return}
 const place=e.target.closest('[data-analysis-place]'),overlay=e.target.closest('[data-analysis-overlay]');
 if(place){e.preventDefault();changeAnalysisPlacement(place.dataset.analysisId,place.dataset.analysisPlace)}
 if(overlay){e.preventDefault();toggleAnalysisOverlay(overlay.dataset.analysisOverlay)}
 if(e.target.closest('[data-analysis-overlay-clear]')){e.preventDefault();chooseAnalysisOverlay(null)}
 if(e.target.closest('[data-analysis-restore-chips]')){for(const key of ['over400','over1000','trust','foreign'])analysisLayout['chips:'+key]='below';analysisSave();refreshAnalysisWorkspace()}
},true);
function analysisDropAt(x,y){return document.elementFromPoint(x,y)?.closest('[data-analysis-zone]')}
document.addEventListener('pointerdown',e=>{const handle=e.target.closest('[data-analysis-drag]');if(!handle||e.pointerType!=='mouse'||e.button!==0||e.target.closest('svg,.compact-finance-plot,details'))return;const interactive=e.target.closest('button,a,input,select,textarea,summary,[contenteditable]'),wholeCard=handle.matches('.workbench-metric,.workbench-finance-group,.terminal-chip-tray>div');if(interactive&&!wholeCard)return;e.preventDefault();e.stopImmediatePropagation();analysisDrag={id:handle.dataset.analysisDrag,pointer:e.pointerId,x:e.clientX,y:e.clientY,handle,moved:false}},true);
document.addEventListener('pointermove',e=>{const d=analysisDrag;if(!d||d.pointer!==e.pointerId)return;e.preventDefault();e.stopImmediatePropagation();if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<6)return;if(!d.moved){d.moved=true;d.handle.setPointerCapture?.(e.pointerId);d.ghost=document.createElement('div');d.ghost.className='analysis-drag-ghost';d.ghost.textContent=typeof analysisDragLabel==='function'?analysisDragLabel(d.id):analysisDefinitions()[d.id].label;document.body.append(d.ghost)}d.ghost.style.left=e.clientX+12+'px';d.ghost.style.top=e.clientY+12+'px';document.querySelectorAll('.analysis-drop-active').forEach(n=>n.classList.remove('analysis-drop-active'));analysisDropAt(e.clientX,e.clientY)?.classList.add('analysis-drop-active')},{capture:true,passive:false});
function finishAnalysisDrag(e,cancel=false){const d=analysisDrag;if(!d||d.pointer!==e.pointerId)return;const zone=!cancel&&d.moved?analysisDropAt(e.clientX,e.clientY)?.dataset.analysisZone:null;analysisDrag=null;d.ghost?.remove();document.querySelectorAll('.analysis-drop-active').forEach(n=>n.classList.remove('analysis-drop-active'));if(d.handle.hasPointerCapture?.(d.pointer))d.handle.releasePointerCapture(d.pointer);if(d.moved){analysisClickUntil=Date.now()+350;e.preventDefault();e.stopImmediatePropagation()}if(zone==='overlay')chooseAnalysisOverlay(d.id);else if(zone){const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-analysis-module]'),after=target?e.clientY>target.getBoundingClientRect().top+target.getBoundingClientRect().height/2:false;for(const id of typeof analysisDragMembers==='function'?analysisDragMembers(d.id):[d.id]){if(typeof moveTerminalModule==='function')moveTerminalModule(id,zone,target?.dataset.analysisModule,after);else changeAnalysisPlacement(id,zone);}}if(analysisPending){analysisPending=false;setTimeout(()=>renderPanel(),0)}}
document.addEventListener('pointerup',e=>finishAnalysisDrag(e),true);document.addEventListener('pointercancel',e=>finishAnalysisDrag(e,true),true);window.addEventListener('blur',()=>{if(analysisDrag)finishAnalysisDrag({pointerId:analysisDrag.pointer,preventDefault(){},stopImmediatePropagation(){}},true)});
if(selectedCompany)renderPanel();
