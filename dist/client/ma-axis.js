function paintStockRangeReturn(chart,state){
 const summary=chart.querySelector('.chart-summary'),change=summary?.querySelector('span.positive,span.negative,span.neutral');if(!change)return;
 const first=state.all[state.start],last=state.all[Math.min(state.all.length-1,state.start+state.count-1)],value=state.count>1&&finite(first?.c)&&first.c>0&&finite(last?.c)?(last.c/first.c-1)*100:null;
 let label=summary.querySelector('.stock-range-return');if(!label){label=document.createElement('span');label.className='stock-range-return';change.after(label)}
 const content=finite(value)?'區間 '+(value>=0?'+':'')+decimal(value,2)+'%':'區間 —';if(label.textContent!==content)label.textContent=content;
 label.className='stock-range-return '+(finite(value)?value>=0?'positive':'negative':'neutral');label.title=finite(value)?`${first.date}～${last.date}：畫面第一根收盤至最後一根收盤；不隨游標位置改變`:'顯示範圍資料不足';
}
/* Compact MA toolbar above candles; one dialog edits all moving averages. */
function maAxisRows(state){return [...new Set([5,10,20,60,120,...chartMAPeriods])].sort((a,b)=>a-b).map(n=>({n,color:chartMAColor(n),shown:chartMAPeriods.includes(n),value:moving(state.all,n)[state.start+state.cursor]}))}
function renderMAAxis(){
 const chart=$('.stock-terminal .trade-chart'),state=chart&&tradeChartStore.get(chart.dataset.tradeChart),stage=chart?.querySelector('.trade-chart-stage');if(!stage||!state||state.isComposite)return;paintStockRangeReturn(chart,state);
 const head=chart.querySelector('.trade-chart-head');if(!head)return;let rail=chart.querySelector('.ma-axis-rail'),created=!rail;if(!rail){rail=document.createElement('aside');rail.className='ma-axis-rail';rail.setAttribute('aria-label','均線數值與通知設定');head.append(rail)}
 rail.innerHTML=maAxisRows(state).map(r=>`<button type="button" data-ma-axis="${r.n}" class="${r.shown?'':'ma-hidden'}" style="--ma-color:${r.color}" aria-label="${r.n}MA ${finite(r.value)?decimal(r.value,2):'期數不足'}，設定顯示及到價通知"><span>${r.n}MA${r.shown?'':' · 隱藏'}</span><b>${finite(r.value)?decimal(r.value,2):'—'}</b></button>`).join('');
 if(created&&typeof sizeMobilePlotText==='function')sizeMobilePlotText();
}
const maAxisChartRender=renderTradeChart;renderTradeChart=function(id){maAxisChartRender(id);if(!tradeChartElement(id)?.closest('.market-dialog'))renderMAAxis()};
const maAxisInspection=updateInspection;updateInspection=function(g){maAxisInspection(g);if(!tradeChartElement(g.id)?.closest('.market-dialog'))renderMAAxis()};
const maAxisPanelRender=renderPanel;renderPanel=function(...args){maAxisPanelRender(...args);renderMAAxis()};
const maAxisDialog=document.createElement('dialog');maAxisDialog.className='ma-axis-dialog';document.body.append(maAxisDialog);
document.addEventListener('pointerdown',e=>{if(e.target.closest('.ma-axis-rail'))e.stopPropagation()},true);
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-ma-axis]');if(!button)return;e.preventDefault();e.stopPropagation();
 const chart=button.closest('.trade-chart'),state=tradeChartStore.get(chart.dataset.tradeChart),n=Number(button.dataset.maAxis),row=maAxisRows(state).find(r=>r.n===n);maAxisDialog.dataset.period=n;maAxisDialog.dataset.value=finite(row.value)?row.value:'';
 maAxisDialog.innerHTML=`<div class="workbench-heading"><b>均線與價位提醒</b><button data-ma-axis-close>關閉</button></div><div class="ma-edit-list">${maAxisRows(state).map(r=>`<div class="ma-edit-row ${r.n===n?'ma-edit-selected':''}"><label style="color:${r.color}"><input type="checkbox" data-ma-axis-visible="${r.n}" ${r.shown?'checked':''}> ${r.n}MA <b>${finite(r.value)?decimal(r.value,2):'—'}</b></label><button data-ma-axis-alert="${r.n}" data-ma-alert-value="${finite(r.value)?r.value:''}" ${finite(r.value)?'':'disabled'}>到價通知</button></div>`).join('')}</div><p class="data-note">${state.all[state.start+state.cursor]?.date||''} · 可同時修改所有均線。通知採所選固定價位；網頁開啟時檢查分鐘行情。</p>`;
 maAxisDialog.showModal();
});
maAxisDialog.addEventListener('change',e=>{if(!e.target.matches('[data-ma-axis-visible]'))return;const n=Number(e.target.dataset.maAxisVisible);chartMAPeriods=e.target.checked?[...new Set([...chartMAPeriods,n])].sort((a,b)=>a-b):chartMAPeriods.filter(p=>p!==n);saveChartPreferences();$('.ma-settings')?.remove();renderChartPreferences();repaintTerminalChart()});
maAxisDialog.addEventListener('click',e=>{if(e.target.closest('[data-ma-axis-close]'))maAxisDialog.close();const alert=e.target.closest('[data-ma-axis-alert]');if(alert){const co=analysisCompany(),value=Number(alert.dataset.maAlertValue);if(!co||!finite(value)||value<=0)return;maAxisDialog.close();openPriceAlert(co.yahoo,value);const price=liveMetric(co,quoteFor(co)).price;priceAlertDialog.querySelector('[name="direction"]').value=price>=value?'lte':'gte';}});
renderMAAxis();
/* Summary values never wrap; dragging this row scrolls its values, not the candles. */
let chartSummaryDrag=null;
document.addEventListener('pointerdown',e=>{const row=e.target.closest('.stock-terminal .chart-summary');if(!row||row.scrollWidth<=row.clientWidth+1||e.button!==0||e.target.closest('button,input,select,a,[role=button]'))return;e.preventDefault();e.stopPropagation();chartSummaryDrag={id:e.pointerId,row,x:e.clientX,left:row.scrollLeft};row.setPointerCapture?.(e.pointerId)},true);
document.addEventListener('pointermove',e=>{const d=chartSummaryDrag;if(!d||d.id!==e.pointerId)return;e.preventDefault();e.stopPropagation();d.row.scrollLeft=d.left+d.x-e.clientX},{capture:true,passive:false});
for(const type of ['pointerup','pointercancel'])document.addEventListener(type,e=>{const d=chartSummaryDrag;if(!d||d.id!==e.pointerId)return;chartSummaryDrag=null;if(d.row.hasPointerCapture?.(e.pointerId))d.row.releasePointerCapture(e.pointerId);e.stopPropagation()},true);
