/* 5-second live ranking.
   The server keeps one background snapshot of the whole market (refreshed every 5 s during the
   session); every device reads only the rows that changed since its last version. When the
   snapshot is unavailable, the original paged loader keeps working unchanged. */
let liveVersion=0,liveBusy=false,liveLastAt=0,liveFailures=0,liveOk=false;
const legacyLoadAllMarketIntraday=loadAllMarketIntraday;
function liveRowObject(symbol,arr,fields,statuses){
 const o={symbol};fields.forEach((k,i)=>{o[k]=arr[i]});
 o.status=statuses[o.status]||'open';o.previousClose=o.referencePrice;o.limitSessionDate=o.sessionDate;
 o.officialPrice=o.price;o.officialAsOf=o.asOf;o.officialOpen=o.sessionOpen;o.officialHigh=o.sessionHigh;o.officialLow=o.sessionLow;
 o.officialVolume=finite(o.currentVolume)?o.currentVolume/1000:null;o.source='TWSE MIS official quote（伺服器5秒快照）';
 if(o.status==='preopen'){o.indicativeVolume=o.currentVolume;o.currentVolume=null}
 return o;
}
async function liveSnapshotTick(){
 if(liveBusy||document.hidden)return liveOk;liveBusy=true;liveLastAt=Date.now();
 try{
  const r=await fetch('/api/live-snapshot?since='+liveVersion,{cache:'no-store',signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('live unavailable');
  const d=await r.json();if(d.status!=='ok'||!Array.isArray(d.fields))throw Error('live empty');
  if(d.full&&d.count<1000)throw Error('live incomplete');
  const companies=uniqCompanies().filter(co=>co.market==='TW'),bySymbol=new Map(companies.map(co=>[co.yahoo,co])),rows={};
  for(const [s,arr]of Object.entries(d.rows||{}))rows[s]=liveRowObject(s,arr,d.fields,d.statuses);
  if(typeof applyServerTech==='function')applyServerTech(d,rows);
  liveVersion=d.version;liveFailures=0;liveOk=true;
  if(Object.keys(rows).length){
   const received=applyMarketQuotePage({rows,fetchedAt:d.fetchedAt},bySymbol);
   marketRefreshCoverage=marketQuoteCoverage(received,companies.length,d.fetchedAt);
   if(typeof noteQuoteRefresh==='function')noteQuoteRefresh(Object.keys(rows).length,received);
   renderMomentumBoard();if(selectedCompany&&rows[selectedCompany])renderPanel();
  }
  return true;
 }catch{liveFailures++;if(liveFailures>=3)liveOk=false;return liveOk&&liveFailures<3}
 finally{liveBusy=false}
}
// Every scheduled call (30-second clock, focus, resume) now reads the shared snapshot first.
loadAllMarketIntraday=async function(force=false,restart=false){
 if(await liveSnapshotTick())return;
 return legacyLoadAllMarketIntraday(force,restart);
};
// 5-second cadence during the session (08:30–13:30); the 30-second clock still covers off-hours.
setInterval(()=>{if(document.hidden||typeof taiwanMarketSlot!=='function'||taiwanMarketSlot()===null)return;if(Date.now()-liveLastAt>=4800)liveSnapshotTick()},1000);
// After a complete scoring pass commits, publish immediately so the board can reorder within ~1 s.
const liveBatchTimer=setInterval(()=>{if(typeof calculateRankingBatch==='function'&&rankingBatchPending&&!rankingBatchRunning)calculateRankingBatch()},300);

/* Rows slide to their new rank instead of jumping (FLIP). */
const liveRowsReduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
function liveRowRects(){const m=new Map();let i=0;momentumBoard?.querySelectorAll('tr[data-momentum-stock]').forEach(tr=>{const k=tr.dataset.momentumStock;if(!m.has(k))m.set(k,{top:tr.getBoundingClientRect().top,index:i++})});return m}
const livePaintPublished=paintPublishedBoard;
paintPublishedBoard=function(...args){
 const before=liveRowsReduceMotion.matches?null:liveRowRects(),out=livePaintPublished(...args);
 if(before&&before.size){
  // Only rows whose rank actually changed slide; rows that merely moved because a neighbour's
  // height changed (sparklines, labels) stay still. Small swaps (1 place) do not animate.
  const moved=[],seen=new Set();let i=0;
  momentumBoard.querySelectorAll('tr[data-momentum-stock]').forEach(tr=>{const k=tr.dataset.momentumStock;if(seen.has(k))return;seen.add(k);const idx=i++,old=before.get(k);if(!old||Math.abs(old.index-idx)<2)return;
   const dy=old.top-tr.getBoundingClientRect().top;if(Math.abs(dy)<2||Math.abs(dy)>2400)return;
   const rows=[tr];let sib=tr.nextElementSibling;while(sib&&!sib.dataset.momentumStock&&rows.length<3){rows.push(sib);sib=sib.nextElementSibling}
   for(const r of rows){r.style.transition='none';r.style.transform=`translateY(${dy}px)`;r.classList.toggle('live-rank-up',old.index>idx);r.classList.toggle('live-rank-down',old.index<idx);moved.push(r)}});
  if(moved.length){momentumBoard.getBoundingClientRect();requestAnimationFrame(()=>{for(const r of moved){r.style.transition='transform 650ms cubic-bezier(.2,.8,.2,1)';r.style.transform=''}setTimeout(()=>{for(const r of moved){r.style.transition='';r.classList.remove('live-rank-up','live-rank-down')}},1800)})}
 }
 return out;
};
(()=>{const st=document.createElement('style');st.textContent='tr.live-rank-up>td{background-image:linear-gradient(rgba(226,61,61,.16),rgba(226,61,61,.16))}tr.live-rank-down>td{background-image:linear-gradient(rgba(34,166,90,.14),rgba(34,166,90,.14))}tr[data-momentum-stock]{will-change:transform}';document.head.append(st)})();
