/* Device-local, page-open alerts. No background or zero-latency promise. */
let priceAlerts=[];
try{const saved=JSON.parse(localStorage.getItem('atlas-price-alerts-v1')||'[]');if(Array.isArray(saved))priceAlerts=saved.filter(a=>a&&typeof a.symbol==='string'&&finite(a.target)&&a.target>0&&['touch','gte','lte'].includes(a.direction)).slice(0,30).map(a=>a.direction==='touch'?a:{...a,direction:'touch',lastObserved:null,lastPrice:null,lastSession:null,createdAt:Date.now()})}catch{}
function savePriceAlerts(){try{localStorage.setItem('atlas-price-alerts-v1',JSON.stringify(priceAlerts))}catch{}}
function priceAxisScale(state){
 const bars=state.all.slice(state.start,state.start+state.count),ma=periodsForChart(state).flatMap(n=>moving(state.all,n).slice(state.start,state.start+state.count)),values=bars.flatMap(b=>[b.o,b.h,b.l,b.c]).concat(ma,state.overlayValues||[]).filter(finite);
 if(!values.length)return null;const lo=Math.min(...values),hi=Math.max(...values),pad=(hi-lo||Math.abs(hi)*.01||1)*.1;return{min:lo-pad,max:hi+pad};
}
function priceAtAxisY(scale,y){return scale.max-(Math.max(16,Math.min(256,y))-16)/240*(scale.max-scale.min)}
function drawPriceAlerts(){
 const terminal=$('.stock-terminal'),chart=terminal?.querySelector('.trade-chart'),state=chart&&tradeChartStore.get(chart.dataset.tradeChart),svg=chart?.querySelector('.market-chart'),co=analysisCompany();if(!state||!svg||!co)return;
 svg.querySelectorAll('.price-alert-layer').forEach(n=>n.remove());const scale=priceAxisScale(state);if(!scale)return;
 const own=priceAlerts.filter(a=>a.symbol===co.yahoo&&a.enabled),y=p=>16+(scale.max-p)/(scale.max-scale.min)*240;
 svg.insertAdjacentHTML('beforeend',`<g class="price-alert-layer">${own.filter(a=>a.target>=scale.min&&a.target<=scale.max).map(a=>`<line x1="16" x2="824" y1="${y(a.target)}" y2="${y(a.target)}" class="price-alert-line"/><text x="810" y="${y(a.target)-4}" text-anchor="end" class="price-alert-label">提醒 觸及 ${decimal(a.target,2)}</text>`).join('')}<rect data-price-axis="${esc(co.yahoo)}" tabindex="0" role="button" aria-label="點價格軸設定到價通知" x="824" y="16" width="76" height="240" fill="transparent"/></g>`);
 const controls=terminal.querySelector('.broker-intervals');if(controls&&!terminal.querySelector('[data-price-alert-open]'))controls.insertAdjacentHTML('beforeend','<button data-price-alert-open>到價提醒</button>');
 arrangeTerminalChartControls();
}
const alertRenderTradeChart=renderTradeChart;
// 到價線只畫在個股頁的 K 線；大盤、產業的 K 線重畫時不用跑（每次都要重找公司，拖慢縮放）
renderTradeChart=function(id){alertRenderTradeChart(id);if(tradeChartElement(id)?.closest('.stock-terminal'))drawPriceAlerts()};
const alertRefreshWorkspace=refreshAnalysisWorkspace;
refreshAnalysisWorkspace=function(){alertRefreshWorkspace();drawPriceAlerts()};
const priceAlertDialog=document.createElement('dialog');priceAlertDialog.className='price-alert-dialog';document.body.append(priceAlertDialog);
priceAlertDialog.addEventListener('keydown',e=>{if(e.key==='Escape')e.stopPropagation()});
function priceAlertList(symbol){return priceAlerts.filter(a=>!symbol||a.symbol===symbol).map(a=>`<li><span>${!symbol?esc(uniqCompanies().find(c=>c.yahoo===a.symbol)?.name||a.symbol)+' · ':''}觸及 ${decimal(a.target,2)} · ${a.enabled?'等待到價':a.triggeredAt?'已通知':'已暫停'}</span><div><button type="button" data-price-alert-toggle="${esc(a.id)}">${a.enabled?'暫停':'啟用'}</button><button type="button" data-price-alert-delete="${esc(a.id)}">刪除</button></div></li>`).join('')||'<li>尚未設定</li>'}
function openPriceAlert(symbol,target){
 const co=uniqCompanies().find(c=>c.yahoo===symbol);if(!co)return;
 const price=finite(target)&&target>0?target:liveMetric(co,quoteFor(co)).price;
 priceAlertDialog.dataset.symbol=symbol;
 priceAlertDialog.innerHTML=`<form class="price-alert-form"><div class="workbench-heading"><b>${esc(co.name)} · 到價提醒</b><button type="button" data-price-alert-close aria-label="關閉提醒設定">收合</button></div><p class="data-note">觸及目標價即提醒（向上或向下皆適用）。</p><label>目標價格（${co.market==='TW'?'TWD':'USD'}）<input name="target" type="number" min="0.0001" step="any" required value="${finite(price)?decimal(price,2).replaceAll(',',''):''}"></label><label class="alert-browser-choice"><input name="browser" type="checkbox">同時顯示瀏覽器通知</label><p class="data-note">只在此網頁開啟且取得新行情時偵測。每30秒檢查分鐘行情，上游可能延遲；關閉網頁不監控。以設定後的新報價判斷觸及或跨過目標價，每筆提醒只通知一次；非逐筆監控，無法保證捕捉兩次更新間的所有觸價。</p><button type="submit">儲存提醒</button><p class="price-alert-message" aria-live="polite"></p><ul class="price-alert-list">${priceAlertList(symbol)}</ul></form>`;
 if(!priceAlertDialog.open)priceAlertDialog.showModal();
}
document.addEventListener('click',e=>{const open=e.target.closest('[data-price-alert-open]');if(open){e.preventDefault();openPriceAlert(analysisCompany()?.yahoo)}});
function openPriceAlertManager(){
 priceAlertDialog.dataset.symbol='';const companies=uniqCompanies();
 priceAlertDialog.innerHTML=`<div class="workbench-heading"><b>到價提醒</b><button type="button" data-price-alert-close>收合</button></div><form class="price-alert-picker"><label>股票名稱或代號<input name="stock" list="price-alert-stock-options" placeholder="例如 2330 或台積電" required autocomplete="off"></label><datalist id="price-alert-stock-options">${companies.map(c=>`<option value="${esc(c.yahoo)}">${esc(c.name)} · ${esc(c.symbol)}</option>`).join('')}</datalist><button type="submit">設定到價提醒</button><p class="price-alert-message" aria-live="polite"></p></form><p class="data-note">觸及目標價就提醒，每筆通知一次。只在此網頁開啟且取得新行情時監控，關閉網頁不監控。</p><ul class="price-alert-list">${priceAlertList('')}</ul>`;
 if(!priceAlertDialog.open)priceAlertDialog.showModal();
}
function mountPriceAlertEntry(){
 const bar=document.querySelector('.topbar');if(!bar||bar.querySelector('[data-price-alert-manager]'))return;
 const button=document.createElement('button');button.type='button';button.className='price-alert-entry';button.dataset.priceAlertManager='';button.textContent='🔔';button.title='到價提醒';button.setAttribute('aria-label','到價提醒');bar.append(button);
}
document.addEventListener('click',e=>{if(e.target.closest('[data-price-alert-manager]'))openPriceAlertManager()});
mountPriceAlertEntry();
let alertAxisPointer=null;
document.addEventListener('pointerdown',e=>{const axis=e.target.closest('[data-price-axis]');if(!axis||e.button!==0)return;e.preventDefault();e.stopImmediatePropagation();alertAxisPointer={id:e.pointerId,axis,x:e.clientX,y:e.clientY};axis.setPointerCapture?.(e.pointerId)},true);
document.addEventListener('pointerup',e=>{
 const d=alertAxisPointer;if(!d||d.id!==e.pointerId)return;alertAxisPointer=null;e.preventDefault();e.stopImmediatePropagation();d.axis.releasePointerCapture?.(e.pointerId);
 if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>6)return;
 const svg=d.axis.closest('svg'),chart=svg.closest('.trade-chart'),state=tradeChartStore.get(chart.dataset.tradeChart),scale=priceAxisScale(state),matrix=svg.getScreenCTM();if(!scale||!matrix)return;
 const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;openPriceAlert(d.axis.dataset.priceAxis,priceAtAxisY(scale,p.matrixTransform(matrix.inverse()).y));
},true);
document.addEventListener('pointercancel',e=>{if(alertAxisPointer?.id===e.pointerId)alertAxisPointer=null},true);
document.addEventListener('keydown',e=>{const axis=e.target.closest('[data-price-axis]');if(axis&&['Enter',' '].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();openPriceAlert(axis.dataset.priceAxis)}},true);
priceAlertDialog.addEventListener('click',e=>{
 if(e.target.closest('[data-price-alert-close]'))priceAlertDialog.close();
 const del=e.target.closest('[data-price-alert-delete]'),toggle=e.target.closest('[data-price-alert-toggle]');
 if(del){try{window.serverAlertSync?.('del',priceAlerts.find(a=>a.id===del.dataset.priceAlertDelete))}catch{}priceAlerts=priceAlerts.filter(a=>a.id!==del.dataset.priceAlertDelete)}
 if(toggle){const a=priceAlerts.find(a=>a.id===toggle.dataset.priceAlertToggle);if(a){a.enabled=!a.enabled;if(a.enabled){a.triggeredAt=null;a.lastObserved=null;a.lastPrice=null;a.lastSession=null;a.createdAt=Date.now()}}}
 if(del||toggle){savePriceAlerts();priceAlertDialog.querySelector('.price-alert-list').innerHTML=priceAlertList(priceAlertDialog.dataset.symbol);drawPriceAlerts()}
});
priceAlertDialog.addEventListener('submit',async e=>{
 e.preventDefault();const form=e.target;if(form.matches('.price-alert-picker')){const text=form.elements.stock.value.trim(),co=uniqCompanies().find(c=>[c.yahoo,c.symbol,c.name].some(v=>v?.toUpperCase()===text.toUpperCase()));if(co)openPriceAlert(co.yahoo);else form.querySelector('.price-alert-message').textContent='請選擇已收錄的股票名稱或代號。';return}const target=Number(form.elements.target.value),message=form.querySelector('.price-alert-message');if(!finite(target)||target<=0)return;
 const symbol=priceAlertDialog.dataset.symbol,direction='touch';
 if(priceAlerts.some(a=>a.enabled&&a.symbol===symbol&&a.target===target&&a.direction===direction)){message.textContent='已有相同提醒。';return}
 if(priceAlerts.length>=30){message.textContent='最多30個提醒，請先刪除不需要的設定。';return}
 let browser=false;if(form.elements.browser.checked&&'Notification' in window){try{browser=(Notification.permission==='granted'?Notification.permission:await Notification.requestPermission())==='granted'}catch{}}
 priceAlerts.push({id:crypto.randomUUID(),symbol,target,direction,browser,enabled:true,createdAt:Date.now()});savePriceAlerts();try{window.serverAlertSync?.('add',priceAlerts.at(-1))}catch{}message.textContent=browser?'已儲存；到價時顯示站內及瀏覽器通知。':form.elements.browser.checked?'已儲存站內提醒；瀏覽器通知未獲允許或不支援。':'已儲存站內提醒。';form.querySelector('.price-alert-list').innerHTML=priceAlertList(symbol);drawPriceAlerts();pollPriceAlerts();
});
function priceAlertEligible(a,live,now=Date.now()){return a.enabled&&live?.status==='open'&&finite(live.price)&&finite(live.asOf)&&now/1000-live.asOf>=-60&&now/1000-live.asOf<=180&&live.asOf!==(a.lastObserved||0)}
function evaluatePriceAlerts(rows,now=Date.now()){
 const hits=[];for(const a of priceAlerts){
  const live=rows[a.symbol];if(!priceAlertEligible(a,live,now))continue;
  const session=live.sessionDate||new Date(live.asOf*1000).toISOString().slice(0,10),from=Math.max((a.createdAt||now)/1000,a.lastObserved||0);
  const points=(live.series||[]).filter(p=>finite(p.time)&&finite(p.price)&&p.time>=from&&p.time<=live.asOf).sort((a,b)=>a.time-b.time);
  points.push({price:live.price,time:live.asOf});let previous=a.lastSession===session&&finite(a.lastPrice)?a.lastPrice:null,hit=false;
  for(const p of points){if(Math.abs(p.price-a.target)<1e-8||previous!==null&&Math.min(previous,p.price)<=a.target&&Math.max(previous,p.price)>=a.target)hit=true;previous=p.price}
  a.lastObserved=live.asOf;a.lastPrice=live.price;a.lastSession=session;
  if(hit){a.enabled=false;a.triggeredAt=now;a.triggerPrice=live.price;hits.push({...a,asOf:live.asOf})}
 }
 savePriceAlerts();return hits;
}
function showPriceAlert(a){
 const co=uniqCompanies().find(c=>c.yahoo===a.symbol),name=co?.name||a.symbol,text=`${name} ${decimal(a.triggerPrice,2)}，已觸及 ${decimal(a.target,2)}。分鐘行情可能延遲。`;
 let host=document.querySelector('.price-alert-toasts');if(!host){host=document.createElement('div');host.className='price-alert-toasts';host.setAttribute('aria-live','assertive');document.body.append(host)}
 const toast=document.createElement('div');toast.className='price-alert-toast';toast.innerHTML=`<b>到價提醒</b><p>${esc(text)}</p><button>關閉</button>`;toast.querySelector('button').onclick=()=>toast.remove();host.append(toast);
 if(a.browser&&'Notification' in window&&Notification.permission==='granted'){try{new Notification('到價提醒 · '+name,{body:text,tag:a.id})}catch{}}
}
let priceAlertPolling=false;
async function pollPriceAlerts(){
 if(priceAlertPolling||document.hidden||!priceAlerts.some(a=>a.enabled))return;priceAlertPolling=true;
 try{const symbols=[...new Set(priceAlerts.filter(a=>a.enabled).map(a=>a.symbol))];for(let i=0;i<symbols.length;i+=12){try{const r=await fetch('/api/intraday?symbols='+encodeURIComponent(symbols.slice(i,i+12).join(',')));if(!r.ok)continue;const d=await r.json();evaluatePriceAlerts(d.rows||{}).forEach(showPriceAlert)}catch{}}drawPriceAlerts();if(priceAlertDialog.open)priceAlertDialog.querySelector('.price-alert-list').innerHTML=priceAlertList(priceAlertDialog.dataset.symbol)}finally{priceAlertPolling=false}
}
savePriceAlerts();
setInterval(pollPriceAlerts,30000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)pollPriceAlerts()});pollPriceAlerts();drawPriceAlerts();
