/* Cross-symbol preferences; chart coordinates come from the actual SVG transform. */
const monthlyRevenueCache=readSavedMarket('monthly'),monthlyRevenuePending=new Set(),monthlyRevenueAttempts=new Map(),holderPending=new Set(),holderAttempts=new Map(),priceHistoryPending=new Set(),priceHistoryAttempts=new Map();
Object.assign(financeMetricDefs,{quarterlyRevenue:{...financeMetricDefs.revenue},monthlyRevenue:{label:'每月營收',unit:'億',kind:'growth',color:'#f59e0b'},monthlyRevenueYoY:{label:'每月營收年增率',unit:'%',kind:'rate',color:'#22d3ee'}});
const preferenceFinanceSeries=financeSeries;
financeSeries=function(co,key){if(key==='quarterlyRevenue')return preferenceFinanceSeries(co,'revenue');if(key==='monthlyRevenue'||key==='monthlyRevenueYoY')return(monthlyRevenueCache[co.symbol]||[]).map(r=>({...r,value:key==='monthlyRevenue'?r.revenue:r.yoy})).filter(r=>finite(r.value));return preferenceFinanceSeries(co,key)};
const preferenceFinanceData=financeCardData;
financeCardData=function(co,key){if(key==='quarterlyRevenue')return preferenceFinanceData(co,'revenue');if(key==='revenue'&&co.market==='TW')key='monthlyRevenue';if(key.startsWith('monthlyRevenue'))return{rows:financeSeries(co,key),basis:'月度（期末定位）'};return preferenceFinanceData(co,key)};
/* Restore a newly introduced metric as an overlay on later visits too. */
try{const id=localStorage.getItem('atlas-analysis-overlay-v1');if(analysisDefinitions()[id])analysisOverlay=id}catch{}
let terminalSplit=.62;
try{const v=Number(localStorage.getItem('atlas-terminal-split-v1'));if(v>=.2&&v<=.8)terminalSplit=v}catch{}
function saveChartPreferences(){try{localStorage.setItem('atlas-ma-periods-v1',JSON.stringify(chartMAPeriods));localStorage.setItem('atlas-terminal-split-v1',String(terminalSplit))}catch{}}
function applyTerminalSplit(){const terminal=$('.stock-terminal'),grid=terminal?.querySelector('.broker-analysis-grid');if(!grid)return;grid.style.setProperty('--terminal-left',terminalSplit+'fr');grid.style.setProperty('--terminal-right',(1-terminalSplit)+'fr');const divider=grid.querySelector('.terminal-splitter');divider?.setAttribute('aria-valuenow',String(Math.round(terminalSplit*100)))}
function renderChartPreferences(){
 const terminal=$('.stock-terminal');if(!terminal)return;const controls=terminal.querySelector('.broker-intervals');
 terminal.querySelector('.ma-settings')?.remove();
 const grid=terminal.querySelector('.broker-analysis-grid');if(grid&&!grid.querySelector('.terminal-splitter'))grid.insertAdjacentHTML('beforeend','<div class="terminal-splitter" tabindex="0" role="separator" aria-orientation="vertical" aria-label="調整股價與工作區左右比例" aria-valuemin="20" aria-valuemax="80"><i></i></div>');applyTerminalSplit();arrangeTerminalChartControls();
}
const preferenceRefresh=refreshAnalysisWorkspace;
refreshAnalysisWorkspace=function(){preferenceRefresh();renderChartPreferences()};
function repaintTerminalChart(){const c=$('.stock-terminal .trade-chart');if(c)renderTradeChart(c.dataset.tradeChart)}
document.addEventListener('change',e=>{const n=Number(e.target.dataset.maPeriod);if(!n)return;chartMAPeriods=e.target.checked?[...new Set([...chartMAPeriods,n])].sort((a,b)=>a-b):chartMAPeriods.filter(p=>p!==n);saveChartPreferences();repaintTerminalChart()});
document.addEventListener('submit',e=>{if(!e.target.matches('.ma-custom'))return;e.preventDefault();const n=Number(e.target.elements.period.value);if(!Number.isInteger(n)||n<1||n>500)return;chartMAPeriods=[...new Set([...chartMAPeriods,n])].sort((a,b)=>a-b);saveChartPreferences();$('.ma-settings')?.remove();renderChartPreferences();const detail=$('.ma-settings');if(detail)detail.open=true;repaintTerminalChart()});
let terminalSplitDrag=null;
function setTerminalSplit(clientX,grid){const d=terminalSplitDrag;if(!d||d.grid!==grid||!grid.isConnected||!d.handle.isConnected||d.width<=0)return;terminalSplit=chartClamp(d.ratio+(clientX-d.x)/d.width,.2,.8);applyTerminalSplit()}
document.addEventListener('pointerdown',e=>{const h=e.target.closest('.terminal-splitter');if(!h||e.button!==0||analysisDrag)return;const width=h.parentElement.getBoundingClientRect().width-h.getBoundingClientRect().width;if(width<=0)return;e.preventDefault();e.stopImmediatePropagation();terminalSplitDrag={id:e.pointerId,handle:h,grid:h.parentElement,x:e.clientX,width,ratio:terminalSplit};h.setPointerCapture?.(e.pointerId);document.body.classList.add('terminal-resizing')},true);
document.addEventListener('pointermove',e=>{const d=terminalSplitDrag;if(!d||d.id!==e.pointerId)return;if(!(e.buttons&1)||!d.handle.isConnected){endTerminalSplit(e);return}e.preventDefault();e.stopImmediatePropagation();setTerminalSplit(e.clientX,d.grid)},true);
let terminalSplitPendingRefresh=false,terminalSplitPendingPanel=false;
function endTerminalSplit(e){const d=terminalSplitDrag;if(!d||e.pointerId!=null&&d.id!==e.pointerId)return;terminalSplitDrag=null;document.body.classList.remove('terminal-resizing');if(d.handle.hasPointerCapture?.(d.id))d.handle.releasePointerCapture?.(d.id);saveChartPreferences();const co=analysisCompany();if(co)applyFinancialOverlay(co);e.stopImmediatePropagation?.();if(terminalSplitPendingPanel){terminalSplitPendingPanel=false;terminalSplitPendingRefresh=false;renderPanel()}else if(terminalSplitPendingRefresh){terminalSplitPendingRefresh=false;refreshAnalysisWorkspace()}}
document.addEventListener('pointerup',endTerminalSplit,true);document.addEventListener('pointercancel',endTerminalSplit,true);document.addEventListener('lostpointercapture',e=>{if(e.target===terminalSplitDrag?.handle)endTerminalSplit(e)},true);window.addEventListener('blur',()=>endTerminalSplit({}));document.addEventListener('visibilitychange',()=>{if(document.hidden)endTerminalSplit({})});
document.addEventListener('keydown',e=>{if(!e.target.matches('.terminal-splitter')||!['ArrowLeft','ArrowRight','Home'].includes(e.key))return;e.preventDefault();terminalSplit=e.key==='Home'?.62:chartClamp(terminalSplit+(e.key==='ArrowLeft'?-.02:.02),.2,.8);applyTerminalSplit();saveChartPreferences()});
/* A failed history attempt is retryable; it never erases valid existing observations. */
loadOwnershipSeries=async function(symbol){
 if(!symbol||holderPending.has(symbol)||Date.now()-(holderAttempts.get(symbol)||0)<300000)return;holderAttempts.set(symbol,Date.now());holderPending.add(symbol);
 try{// 先讀站上每週整理好的小檔；缺檔或超過 10 天沒更新，才請伺服器查
 let d=await fetch('/data/ownership-series/'+encodeURIComponent(symbol)+'.json').then(r=>r.ok?r.json():null).catch(()=>null);
 if(d?.series?.length&&Date.now()-Date.parse(d.series.at(-1).date)<10*864e5)d.status='ok';
 else{const r=await fetch('/api/ownership-series?symbol='+encodeURIComponent(symbol),{cache:'no-store',signal:AbortSignal.timeout(35000)});if(!r.ok)return;d=await r.json()}
 if(d.status==='ok'&&Array.isArray(d.series)){ownership.series??={};const merged=new Map((ownership.series[symbol]||[]).map(r=>[r.date,r]));for(const row of d.series)if(finite(row.over400)&&finite(row.over1000)&&row.over400>=row.over1000&&row.over400<=100.02)merged.set(row.date,row);ownership.series[symbol]=[...merged.values()].sort((a,b)=>a.date.localeCompare(b.date));const last=ownership.series[symbol].at(-1);if(last&&(!ownership.rows?.[symbol]||ownership.rows[symbol].date<=last.date)){ownership.rows??={};ownership.rows[symbol]=last}if(analysisCompany()?.symbol===symbol)refreshAnalysisWorkspace();renderMomentumBoard()}}
 catch{}finally{holderPending.delete(symbol)}
};
const monthlyRevenueErrors=new Set();
function monthlyRevenueChange(rows,offset){const last=rows.at(-1);if(!last)return null;const month=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7));const prior=rows.find(r=>month(r.date)===month(last.date)-offset);return prior?.value>0?(last.value/prior.value-1)*100:finite(offset===12?last.yoy:last.mom)?(offset===12?last.yoy:last.mom):null}
function mergeMonthlyRows(prior,incoming){const by=new Map((prior||[]).map(r=>[r.date,r]));for(const row of incoming||[])if(/^\d{4}-\d{2}-\d{2}$/.test(row.date)&&finite(row.revenue)){const old=by.get(row.date);if(!old||!(old.sourceExportDate||old.sourceDate)||(row.sourceExportDate||row.sourceDate||'')>=(old.sourceExportDate||old.sourceDate))by.set(row.date,row);if(row.publishedAt){const k=by.get(row.date);if(k&&!k.publishedAt)by.set(row.date,{...k,publishedAt:row.publishedAt})}}return [...by.values()].sort((a,b)=>a.date.localeCompare(b.date));}
async function loadMonthlyRevenue(co){
 if(co.market!=='TW'||monthlyRevenuePending.has(co.symbol)||Date.now()-(monthlyRevenueAttempts.get(co.symbol)||0)<300000)return;
 monthlyRevenueAttempts.set(co.symbol,Date.now());monthlyRevenuePending.add(co.symbol);
 try{const r=await fetch('/api/monthly-revenue?symbol='+encodeURIComponent(co.symbol),{signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error('monthly source');const d=await r.json();if(d.status!=='ok'||!Array.isArray(d.rows)||!d.rows.length)throw Error('monthly incomplete');const previousCount=monthlyRevenueCache[co.symbol]?.length||0;monthlyRevenueCache[co.symbol]=mergeMonthlyRows(monthlyRevenueCache[co.symbol],d.rows);if(previousCount<=1&&typeof financeWindows!=='undefined'){financeWindows.delete(co.yahoo+'|monthlyRevenue');financeWindows.delete(co.yahoo+'|revenue')}monthlyRevenueErrors.delete(co.symbol);writeSavedMarket('monthly',monthlyRevenueCache);
 if(analysisCompany()?.yahoo===co.yahoo){const host=$('.terminal-library-host');if(host)delete host.dataset.symbol;refreshAnalysisWorkspace();if(typeof placeTerminalFinancialCards==='function')placeTerminalFinancialCards();applyFinancialOverlay(co)}
 }catch{monthlyRevenueErrors.add(co.symbol);monthlyRevenueAttempts.set(co.symbol,Date.now()-270000);setTimeout(()=>{if(!document.hidden&&analysisCompany()?.yahoo===co.yahoo)loadMonthlyRevenue(co)},31000)}finally{monthlyRevenuePending.delete(co.symbol)}
}
function refreshVisibleMonthlyRevenue(){if(document.hidden)return;const co=analysisCompany();if(co)loadMonthlyRevenue(co)}
setInterval(refreshVisibleMonthlyRevenue,300000);
document.addEventListener('visibilitychange',refreshVisibleMonthlyRevenue);
const preferenceCompanyRender=renderCompany;
async function loadWarmPriceHistory(co){if(priceHistoryPending.has(co.yahoo)||Date.now()-(priceHistoryAttempts.get(co.yahoo)||0)<300000)return;priceHistoryAttempts.set(co.yahoo,Date.now());priceHistoryPending.add(co.yahoo);try{const r=await fetch('/api/quotes?symbols='+encodeURIComponent(co.yahoo));if(!r.ok)return;const d=await r.json(),q=d.quotes?.[co.yahoo];if(q?.bars?.length){mergeQuoteObservation(co.yahoo,q);if(selectedCompany===co.yahoo)renderPanel();if(analysisCompany()?.yahoo===co.yahoo){const host=$('.terminal-library-host');if(host)delete host.dataset.symbol;refreshAnalysisWorkspace();if(typeof placeTerminalFinancialCards==='function')placeTerminalFinancialCards()}}}catch{}finally{priceHistoryPending.delete(co.yahoo)}}
renderCompany=function(co){preferenceCompanyRender(co);renderChartPreferences();loadMonthlyRevenue(co);loadStockHistory(co);loadWarmPriceHistory(co)};
/* Give values their own shared-x strip below candles, so annotations never hide a K bar. */
const preferenceOverlay=applyFinancialOverlay;
function overlayInlineLabels(svg,state,points,def,target=svg.querySelector('.finance-price-overlay'),taken=[]){
const known=points.filter(Boolean);if(!known.length)return;const scale=priceAxisScale(state),bars=state.all.slice(state.start,state.start+state.count),values=known.map(p=>p.value),lo=Math.min(...values),hi=Math.max(...values),pad=(hi-lo||Math.abs(hi)*.05||1)*.1,min=lo-pad,max=hi+pad,x=i=>16+(i+.5)*808/bars.length,y=v=>16+(max-v)/(max-min)*240,py=v=>16+(scale.max-v)/(scale.max-scale.min)*240,font=12/Math.max(.1,Math.abs(svg.getScreenCTM()?.a||.7)),height=font*1.45,bw=Math.max(2,Math.min(18,808/bars.length*.62)),candles=bars.flatMap((b,i)=>finite(b.h)&&finite(b.l)?[{left:x(i)-bw/2-2,right:x(i)+bw/2+2,top:py(b.h)-2,bottom:py(b.l)+2}]:[]);
 const changes=known.filter((p,i)=>!i||p.sourceDate!==known[i-1].sourceDate),sample=changes.filter((p,i)=>i===changes.length-1||i%Math.max(1,Math.ceil(changes.length/3))===0);
 const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
const annotations=sample.map(p=>{const text=decimal(p.value,2)+def.unit,width=(text.length*.7+1)*font,px=x(p.index),yy=y(p.value),candidates=[{left:px-width/2,top:yy-height-6},{left:px-width/2,top:yy+6},{left:px+8,top:yy-height/2},{left:px-width-8,top:yy-height/2}];for(const r of candidates){r.right=r.left+width;r.bottom=r.top+height;if(r.left<16||r.right>824||r.top<16||r.bottom>256||candles.some(c=>overlaps(r,c))||taken.some(c=>overlaps(r,c)))continue;taken.push(r);return `<line x1="${px}" y1="${yy}" x2="${r.left+width/2}" y2="${r.top+height/2}" stroke="${def.color}" stroke-width="1"/><rect x="${r.left}" y="${r.top}" width="${width}" height="${height}" rx="3" fill="var(--panel)" opacity=".95"/><text x="${r.left+width/2}" y="${r.top+height*.73}" text-anchor="middle" style="font:${font}px system-ui;fill:${def.color}">${text}</text>`}return ''}).join('');target?.insertAdjacentHTML('beforeend',`<g class="finance-inline-labels">${annotations}</g>`);
}
applyFinancialOverlay=function(co){
 preferenceOverlay(co);const chart=$('.stock-terminal .trade-chart'),state=chart&&tradeChartStore.get(chart.dataset.tradeChart),stage=chart?.querySelector('.trade-chart-stage');stage?.querySelector('.overlay-value-strip')?.remove();if(!analysisOverlay||!state||!stage)return;
 const def=analysisDefinitions()[analysisOverlay],bars=state.all.slice(state.start,state.start+state.count),points=analysisModuleSeries(co,analysisOverlay,bars),observations=points.filter(p=>p&&(!points[p.index-1]||p.sourceDate!==points[p.index-1].sourceDate));if(!observations.length)return;
 const width=Math.max(160,stage.getBoundingClientRect().width),capacity=Math.max(2,Math.min(8,Math.floor(width/110))),font=14*900/width,labels=observations.filter((p,i)=>observations.length<=capacity||i===observations.length-1||i%(Math.ceil(observations.length/(capacity-1)))===0),cursor=points[state.cursor];
 const svg=stage.querySelector('.market-chart');svg?.querySelectorAll('.finance-price-overlay .analysis-axis-label').forEach(n=>n.remove());
 if(svg)overlayInlineLabels(svg,state,points,def);
 stage.insertAdjacentHTML('beforeend',`<div class="overlay-value-strip"><b style="color:${def.color}">${def.label} ${cursor?decimal(cursor.value,2)+def.unit:'—'} <small>${cursor?.sourceDate||''}</small></b><svg viewBox="0 0 900 ${60*900/width}" role="img" aria-label="疊加指標每期數值，與K線日期對齊">${labels.map(p=>{const x=16+(p.index+.5)*808/bars.length,anchor=x<font*3?'start':x>808-font*3?'end':'middle';return `<line x1="${x}" x2="${x}" y1="0" y2="${font*.5}" stroke="${def.color}"/><text style="font-size:${font}px" x="${x}" y="${font*1.8}" text-anchor="${anchor}" fill="${def.color}">${decimal(p.value,2)}${def.unit}</text><text style="font-size:${font*.85}px" x="${x}" y="${font*3.2}" text-anchor="${anchor}" fill="var(--sub)">${p.sourceDate.slice(0,7)}</text>`}).join('')}</svg><small>財務依期末定位，月營收依所屬月份；不代表當時已公布，不適用回測。</small></div>`);
};
// 首頁只載近 58 週大戶持股與每家最新一個月營收；完整歷史打開個股時才讀（loadStockHistory）。
bootJson('holders').then(d=>{ownership.series??={};for(const [symbol,[a,b]]of Object.entries(d.rows||{})){const m=new Map((ownership.series[symbol]||[]).map(r=>[r.date,r]));d.weeks.forEach((date,i)=>{if(finite(a[i])&&finite(b[i])&&!m.has(date))m.set(date,{date,over400:a[i],over1000:b[i]})});const latest=ownership.rows?.[symbol];if(latest?.date)m.set(latest.date,latest);ownership.series[symbol]=[...m.values()].sort((x,y)=>x.date.localeCompare(y.date))}bootPaint()}).catch(()=>{});
bootJson('monthly').then(d=>{for(const [symbol,rows]of Object.entries(d.rows||{}))monthlyRevenueCache[symbol]=mergeMonthlyRows(rows,monthlyRevenueCache[symbol]);bootPaint()}).catch(()=>{});
const stockHistoryDone=new Set();
async function loadStockHistory(co){
 if(co?.market!=='TW'||stockHistoryDone.has(co.symbol))return;stockHistoryDone.add(co.symbol);
 const h=await loadStockHist(co.symbol);if(!h){stockHistoryDone.delete(co.symbol);return}
 monthlyRevenueCache[co.symbol]=mergeMonthlyRows(h.monthly,monthlyRevenueCache[co.symbol]);
 if(typeof financeWindows!=='undefined'){financeWindows.delete(co.yahoo+'|monthlyRevenue');financeWindows.delete(co.yahoo+'|revenue')}
 if(h.ownSource)(ownership.sources??={})[co.symbol]=h.ownSource;if(h.ownStatus)(ownership.coverage??={})[co.symbol]={status:h.ownStatus};
 if(typeof marginHistory!=='undefined'&&h.margin.length){const old=marginHistory.get(co.symbol);marginHistory.set(co.symbol,{...old,rows:mergeMarginRows(h.margin,old?.rows),status:'ok',source:old?.source||h.marginSource})}
 if(analysisCompany()?.yahoo===co.yahoo){const host=$('.terminal-library-host');if(host)delete host.dataset.symbol;refreshAnalysisWorkspace();if(typeof placeTerminalFinancialCards==='function')placeTerminalFinancialCards();applyFinancialOverlay(co)}
}
if(selectedCompany)renderPanel();

// Refresh all reported companies together, preserving historical monthly rows.
let latestMonthlyBusy=false;
async function loadLatestMonthlyRevenue(){
 if(document.hidden||latestMonthlyBusy)return;latestMonthlyBusy=true;
 try{const response=await fetch('/api/monthly-revenue-latest',{cache:'no-store',signal:AbortSignal.timeout(40000)});if(!response.ok)throw Error('monthly releases unavailable');const payload=await response.json();if(payload.status!=='ok')setTimeout(loadLatestMonthlyRevenue,31000);const selected=analysisCompany(),before=selected?JSON.stringify(monthlyRevenueCache[selected.symbol]):null;for(const [symbol,rows]of Object.entries(payload.rows||{}))monthlyRevenueCache[symbol]=mergeMonthlyRows(monthlyRevenueCache[symbol],rows);
 writeSavedMarket('monthly',monthlyRevenueCache);const co=analysisCompany();if(co&&JSON.stringify(monthlyRevenueCache[co.symbol])!==before){const host=$('.terminal-library-host');if(host)delete host.dataset.symbol;refreshAnalysisWorkspace();if(typeof placeTerminalFinancialCards==='function')placeTerminalFinancialCards()}
 }catch{setTimeout(loadLatestMonthlyRevenue,31000)}finally{latestMonthlyBusy=false}
}
loadLatestMonthlyRevenue();setInterval(loadLatestMonthlyRevenue,300000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)loadLatestMonthlyRevenue()});
