/* Warm recent market-wide institutional history in bounded batches. */
const marketHistoryKey='atlas-market-history-v1',marketHistorySeen=new Set();
const marketHistoryTarget={TWSE:800,TPEX:800};
try{const saved=JSON.parse(localStorage.getItem(marketHistoryKey)||'{}');for(const market of ['TWSE','TPEX'])if(Array.isArray(saved[market]))marketOverview[market].days=marketMergeRows(marketOverview[market].days,saved[market].filter(row=>/^20\d{2}-\d{2}-\d{2}$/.test(row.date||'')))}catch{}
let marketHistoryRunning=false;
const paintHistoryChips=marketPaintChips;let historyPaintFrame=0;
marketPaintChips=function(...args){
 if(args.length)return paintHistoryChips(...args);
 if(!marketHistoryRunning)return paintHistoryChips();
 if(historyPaintFrame)return;
 historyPaintFrame=requestAnimationFrame(()=>{historyPaintFrame=0;paintHistoryChips()});
};
function marketHistoryStatus(market){
 const all=marketOverview[market].bars.slice(-marketHistoryTarget[market]),have=new Map(marketOverview[market].days.map(row=>[row.date,row]));
 const complete=all.filter(bar=>['foreign','trust','margin','marginChange'].every(key=>finite(have.get(bar.date)?.[key]))).length;
 const status=marketDialog.querySelector('.market-load-status');if(status&&market===overviewMarket)status.textContent=`籌碼已取得 ${complete}/${all.length} 個交易日${all.length?' · 可續補較早資料':''}`;
}
async function warmMarketHistory(market){
 if(marketHistoryRunning)return;marketHistoryRunning=true;
 const target=marketHistoryTarget[market];
 try{
  const dates=marketOverview[market].bars.slice(-target).map(row=>row.date).reverse();
  for(let offset=0;offset<dates.length;offset+=12){
   if(document.hidden||!marketDialog.open)break;
   const have=new Map(marketOverview[market].days.map(row=>[row.date,row]));
   const missing=dates.slice(offset,offset+12).filter(date=>!marketHistorySeen.has(market+date)&&!['foreign','trust','margin','marginChange'].every(key=>finite(have.get(date)?.[key])));
   
   if(missing.length)await refreshMarketDays(market,missing);
   for(const date of missing){const r=marketOverview[market].days.find(r=>r.date===date);if(r&&['foreign','trust','margin','marginChange'].every(k=>finite(r[k])))marketHistorySeen.add(market+date)}
   marketHistoryStatus(market);
   try{const saved=JSON.parse(localStorage.getItem(marketHistoryKey)||'{}');saved[market]=marketOverview[market].days.slice(-1100);localStorage.setItem(marketHistoryKey,JSON.stringify(saved))}catch{}
   if(missing.length)await new Promise(resolve=>setTimeout(resolve,350));
  }
 }finally{marketHistoryRunning=false;if(marketDialog.open){marketPaintChips();if(overviewMarket!==market||marketHistoryTarget[market]>target)warmMarketHistory(overviewMarket)}}
}
const marketOpenWithHistory=openMarketOverview;
openMarketOverview=async function(){const loading=marketOpenWithHistory(),selected=overviewMarket;marketHistoryStatus(selected);warmMarketHistory(selected);await loading;marketHistoryStatus(selected);warmMarketHistory(selected)};
marketDialog.addEventListener('click',event=>{
 const button=event.target.closest('[data-market-more]');if(!button)return;
 event.preventDefault();event.stopImmediatePropagation();
 marketHistoryTarget[overviewMarket]=Math.min(1100,marketHistoryTarget[overviewMarket]+80);
 marketHistoryStatus(overviewMarket);warmMarketHistory(overviewMarket);
},true);
// Keep long press and crosshair dragging from selecting the surrounding copy.
marketDialog.addEventListener('pointerdown',event=>{
 if(event.target.closest('.market-price-host,.market-chip-host,.market-chip-panel'))document.body.classList.add('market-chart-gesture');
},true);
for(const type of ['pointerup','pointercancel'])window.addEventListener(type,()=>document.body.classList.remove('market-chart-gesture'),true);
window.addEventListener('blur',()=>document.body.classList.remove('market-chart-gesture'));
// Shared three-year history is loaded at once; only genuine gaps need per-day requests.
fetch('/market-three-years.json').then(r=>r.ok?r.json():null).then(data=>{
 if(!data)return;
 for(const market of ['TWSE','TPEX']){marketOverview[market].days=marketMergeRows(data[market]?.days||[],marketOverview[market].days);marketApplyBars(market,(data[market]?.bars||[]).filter(b=>!marketOverview[market].bars.some(old=>old.date===b.date)))}
 if(marketDialog.open){marketPaintChips();marketHistoryStatus(overviewMarket)}
}).catch(()=>{});
