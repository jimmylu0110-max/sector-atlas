/* Additive, cross-symbol overlays. Each metric retains its own labelled scale. */
let analysisOverlays=new Set(analysisOverlay?[analysisOverlay]:[]);
let overlayDisplayMode='value';
try{const ids=JSON.parse(localStorage.getItem('atlas-analysis-overlays-v2')||'null');if(Array.isArray(ids))analysisOverlays=new Set(ids.filter(id=>analysisDefinitions()[id]))}catch{}
try{const saved=localStorage.getItem('atlas-overlay-display-v1');if(['value','period','year'].includes(saved))overlayDisplayMode=saved}catch{}
function syncOverlayCompatibility(){analysisOverlay=[...analysisOverlays].at(-1)||null;financeOverlayMetric=analysisOverlay?.startsWith('finance:')?analysisOverlay.slice(8):null}
syncOverlayCompatibility();
analysisHasOverlay=function(id){return analysisOverlays.has(id)};
const multiOverlaySave=analysisSave;
analysisSave=function(){multiOverlaySave();try{localStorage.setItem('atlas-analysis-overlays-v2',JSON.stringify([...analysisOverlays]))}catch{}};
function syncOverlayControls(){
 const terminal=$('.stock-terminal');if(!terminal)return;
 for(const button of terminal.querySelectorAll('[data-overlay-display-mode]'))button.setAttribute('aria-pressed',String(button.dataset.overlayDisplayMode===overlayDisplayMode));
 for(const button of terminal.querySelectorAll('[data-analysis-overlay]')){const active=analysisOverlays.has(button.dataset.analysisOverlay);button.setAttribute('aria-pressed',String(active));const card=button.closest('.workbench-metric');card?.classList.toggle('is-overlay-active',active);if(card){const label=button.querySelector('small');if(label)label.textContent=label.textContent.replace(/(?:取消疊加|已疊加|疊加)$/u,active?'取消疊加':'疊加')}}
 for(const button of terminal.querySelectorAll('[data-finance-group]')){const ids=analysisDragMembers('group:'+button.dataset.financeGroup),active=ids.length&&ids.every(id=>analysisOverlays.has(id));button.setAttribute('aria-pressed',String(!!active));const label=button.closest('.workbench-finance-group')?.querySelector('small');if(label)label.textContent=active?'取消兩項疊加':'疊加兩項指標'}
 const current=terminal.querySelector('.comparison-active-overlays');if(current&&typeof comparisonActiveOverlays==='function')current.outerHTML=comparisonActiveOverlays();
}
function updateOverlaySelection(){
 syncOverlayCompatibility();analysisSave();syncOverlayControls();const host=$('.terminal-library-host');if(host)delete host.dataset.preview;
 const co=analysisCompany();if(!co)return;
 applyFinancialOverlay(co);
 // The expanded comparison library already has every available card. A selection
 // only changes curves and controls; rebuilding it detaches the reader's scroll.
 if(terminalAllowsFinancialOverlay()){
  if(typeof sizeMobilePlotText==='function')sizeMobilePlotText();
 }else refreshAnalysisWorkspace();
}
chooseAnalysisOverlay=function(id){const ids=id?(typeof analysisDragMembers==='function'?analysisDragMembers(id):[id]):[];if(ids.some(key=>!analysisDefinitions()[key]))return;if(id){for(const key of ids)analysisOverlays.add(key)}else analysisOverlays.clear();updateOverlaySelection()};
function removeAnalysisOverlay(id){for(const key of typeof analysisDragMembers==='function'?analysisDragMembers(id):[id])analysisOverlays.delete(key);updateOverlaySelection()}
toggleAnalysisOverlay=function(id){const ids=typeof analysisDragMembers==='function'?analysisDragMembers(id):[id];if(ids.length&&ids.every(key=>analysisOverlays.has(key)))removeAnalysisOverlay(id);else chooseAnalysisOverlay(id)};
const multiOverlayPlacement=changeAnalysisPlacement;
changeAnalysisPlacement=function(id,place){if(place==='hidden')analysisOverlays.delete(id);syncOverlayCompatibility();multiOverlayPlacement(id,place);analysisSave()};
function overlayScale(points){const values=points.filter(Boolean).map(p=>p.value);if(!values.length)return null;const lo=Math.min(...values),hi=Math.max(...values),pad=(hi-lo||Math.abs(hi)*.05||1)*.1;return {lo,hi,min:lo-pad,max:hi+pad}}
function multiOverlayColor(id){const index=Object.keys(analysisDefinitions()).indexOf(id);return `hsl(${(190+Math.max(0,index)*137.508)%360} 72% 55%)`}
function overlayDisplayRows(co,id){
 if(!id.startsWith('finance:')||overlayDisplayMode==='value')return null;
 const key=id.slice(8),rows=financeCardData(co,key).rows||[],monthly=financeCardData(co,key).basis.startsWith('月'),offset=overlayDisplayMode==='year'?(monthly?12:4):1,period=d=>monthly?Number(d.slice(0,4))*12+Number(d.slice(5,7))-1:quarterId(d),pointKind=['margin','rate'].includes(analysisDefinitions()[id]?.kind);
 return rows.map(row=>{const previous=rows.find(x=>period(x.date)===period(row.date)-offset&&x.currency===row.currency);if(!previous||!finite(previous.value)||!finite(row.value)||(!pointKind&&previous.value===0))return null;return {date:row.date,value:pointKind?row.value-previous.value:(row.value-previous.value)/Math.abs(previous.value)*100}}).filter(Boolean);
}
function multiOverlaySeries(co,state){const bars=state.all.slice(state.start,state.start+state.count);return [...analysisOverlays].filter(id=>analysisDefinitions()[id]).map(id=>{const base=analysisDefinitions()[id],changed=overlayDisplayRows(co,id),pointKind=['margin','rate'].includes(base.kind),def={...base,color:multiOverlayColor(id)};if(changed){def.label=base.label.replace('季度','')+(overlayDisplayMode==='year'?'年變化':'期變化');def.unit=pointKind?'百分點':'%'}const points=changed?analysisPoints(changed,bars,true):analysisModuleSeries(co,id,bars);return {id,def,points,scale:overlayScale(points),cursor:points[Math.max(0,Math.min(points.length-1,state.cursor))]}})}
function financialOverlayChanges(co,id,point){
 if(!id.startsWith('finance:')||!point)return '';
 if(overlayDisplayMode!=='value')return `<em class="overlay-growth">${point.sourceDate}</em>`;
 const key=id.slice(8),data=financeCardData(co,key),rows=data.rows||[],row=rows.find(r=>r.date===point.sourceDate);if(!row)return '';
 const monthly=financeCardData(co,key).basis.startsWith('月'),period=d=>monthly?Number(d.slice(0,4))*12+Number(d.slice(5,7))-1:quarterId(d),rate=['margin','rate'].includes(analysisDefinitions()[id]?.kind),unit=rate?'百分點':'%';
 const compare=offset=>{const previous=rows.find(r=>period(r.date)===period(row.date)-offset&&r.currency===row.currency);if(!previous||!Number.isFinite(previous.value)||!Number.isFinite(row.value))return '—';const change=rate?row.value-previous.value:previous.value>0?(row.value/previous.value-1)*100:null;return Number.isFinite(change)?(change>0?'+':'')+decimal(change,1)+unit:'—'};
 const basis=data.basis==='TTM'?'TTM ':'';
 return `<em class="overlay-growth" title="${esc(row.date)}；${rate?'比率使用百分點差':'以同幣別正數基期計算增減率'}；${monthly?'月度指標比較前一月與去年同月':'同口徑比較上一季與去年同季'}">${basis}${monthly?'月':'季'} ${compare(1)} · 年 ${compare(monthly?12:4)}</em>`;
}
function terminalAllowsFinancialOverlay(){return !!terminalExpanded&&$('.stock-terminal')?.dataset.terminalView==='finance'}
function financialOverlayReadouts(co,series,date){
 return `<div class="financial-overlay-readouts overlay-cursor-readouts" data-cursor-date="${esc(date||'')}"><small class="overlay-cursor-date">財務對照 ${esc(date||'')}</small>${series.map(s=>`<span class="financial-overlay-item" style="--overlay-color:${s.def.color}" title="${esc(s.def.label)} · ${s.cursor?.sourceDate||'所選日期無資料'} · ${s.id.startsWith('finance:')?financeCardData(co,s.id.slice(8)).basis:'籌碼'} · 獨立刻度 ${s.scale?decimal(s.scale.lo,2)+'–'+decimal(s.scale.hi,2)+s.def.unit:'—'}"><i></i><b>${s.def.label.replace('季度','')} ${s.cursor?decimal(s.cursor.value,2)+s.def.unit:'—'}</b>${financialOverlayChanges(co,s.id,s.cursor)}<small class="overlay-source-date">${esc(s.cursor?.sourceDate||'該日無資料')}</small><button type="button" data-remove-analysis-overlay="${esc(s.id)}" aria-label="移除${esc(s.def.label)}疊加">×</button></span>`).join('')}</div>`;
}
applyFinancialOverlay=function(co){
 const chart=$('.stock-terminal .trade-chart'),state=chart&&tradeChartStore.get(chart.dataset.tradeChart);if(!state)return;
 if(state.overlayValues?.length){state.overlayValues=[];state.financeScaleKey='';renderTradeChartWithBroker(chart.dataset.tradeChart)}
 const stage=chart.querySelector('.trade-chart-stage'),svg=stage?.querySelector('.market-chart'),summary=chart.querySelector('.chart-summary');
 svg?.querySelectorAll('.finance-price-overlay').forEach(n=>n.remove());stage?.querySelectorAll('.finance-overlay-legend,.overlay-value-strip').forEach(n=>n.remove());summary?.querySelector('.financial-overlay-readouts')?.remove();
 chart.querySelector('.overlay-cursor-readouts')?.remove();
 if(!svg||!analysisOverlays.size||!terminalAllowsFinancialOverlay())return;
 const series=multiOverlaySeries(co,state),bars=state.all.slice(state.start,state.start+state.count),x=i=>16+(i+.5)*808/bars.length,taken=[];
 for(const s of series){if(!s.scale)continue;const y=v=>16+(s.scale.max-v)/(s.scale.max-s.scale.min)*240,known=s.points.filter(Boolean);
  svg.insertAdjacentHTML('beforeend',`<g class="finance-price-overlay" data-overlay-id="${esc(s.id)}" style="--finance-color:${s.def.color}"><path d="${analysisPath(s.points,x,y,!!s.def.carry)}"/>${known.filter((p,i,a)=>!i||p.sourceDate!==a[i-1].sourceDate).map(p=>`<circle cx="${x(p.index)}" cy="${y(p.value)}" r="3"><title>${esc(s.def.label)} · ${p.sourceDate} · ${decimal(p.value,2)}${s.def.unit}</title></circle>`).join('')}</g>`);
  const group=[...svg.querySelectorAll('.finance-price-overlay')].at(-1);overlayInlineLabels(svg,state,s.points,s.def,group,taken);
 }
 stage?.insertAdjacentHTML('afterend',financialOverlayReadouts(co,series,bars[state.cursor]?.date));
};
document.addEventListener('click',e=>{const button=e.target.closest('[data-remove-analysis-overlay]');if(button){e.preventDefault();e.stopPropagation();removeAnalysisOverlay(button.dataset.removeAnalysisOverlay);return}const mode=e.target.closest('[data-overlay-display-mode]');if(mode){e.preventDefault();overlayDisplayMode=mode.dataset.overlayDisplayMode;try{localStorage.setItem('atlas-overlay-display-v1',overlayDisplayMode)}catch{}updateOverlaySelection()}});
/* Workbench updates must not detach a card while its pointer is held. */
const multiOverlayRefresh=refreshAnalysisWorkspace;
refreshAnalysisWorkspace=function(){if(analysisDrag){analysisPending=true;return}multiOverlayRefresh()};
analysisSave();if(selectedCompany)renderPanel();
