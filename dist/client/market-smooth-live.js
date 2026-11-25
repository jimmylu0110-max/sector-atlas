/* Keep received quotes while inspecting; apply them once the gesture finishes. */
let marketGestureFrame=0;
function flushMarketGesture(){
 if(marketGestureFrame||!marketDialog.open)return;
 marketGestureFrame=requestAnimationFrame(()=>{
  marketGestureFrame=0;
  if(benchmarkSelection==='TW'){
   if(matchMedia('(min-width:1101px)').matches)scheduleCompare();
   else marketApplyBars(overviewMarket,[]);
  }else paintBenchmark(benchmarkSelection);
 });
}
for(const event of ['pointerup','pointercancel','lostpointercapture'])marketDialog.addEventListener(event,flushMarketGesture);
function refreshOpenMarket(){
 if(document.hidden||!marketDialog.open)return;
 if(benchmarkSelection==='TW')refreshMarketLive(true);
 else loadBenchmark(benchmarkSelection);
}
// This timer belongs to the market view, independent of the stock ranking clock.
setInterval(()=>{if(typeof taiwanMarketSlot==='function'&&taiwanMarketSlot()!==null)refreshOpenMarket()},5000);
setInterval(refreshOpenMarket,30000);
window.addEventListener('focus',refreshOpenMarket);
document.addEventListener('visibilitychange',refreshOpenMarket);

// Recent official rows refresh independently of quote traffic and historical backfill.
function refreshOpenMarketChips(){if(document.hidden||!marketDialog.open||benchmarkSelection!=='TW')return;for(const market of ['TWSE','TPEX'])refreshMarketDays(market,marketRefreshDates(market,3))}
setInterval(refreshOpenMarketChips,30000);
window.addEventListener('focus',refreshOpenMarketChips);
document.addEventListener('visibilitychange',refreshOpenMarketChips);
