/* Page the market so slow upstream batches cannot suppress all 1,981 symbols. */
const marketRankingQuotes=readSavedMarket('live');
let marketRefreshBusy=false,marketRefreshAttempt=0,marketRefreshCoverage=null,marketRefreshQueued=false;
let marketRefreshSlot=null,marketRefreshGeneration=0,marketRefreshController=null;
const marketQuotePageSize=64;
const marketFailedOffsets=new Set();
function taiwanMarketSlot(now=Date.now()){const tw=new Date(now+28800000),m=tw.getUTCHours()*60+tw.getUTCMinutes();return tw.getUTCDay()>0&&tw.getUTCDay()<6&&m>=510&&m<810?Math.floor(now/30000):null}
function marketRefreshClock(){
 if(document.hidden)return;const slot=taiwanMarketSlot();if(slot===null){marketRefreshSlot=null;return}if(slot===marketRefreshSlot)return;
 const opening=marketRefreshSlot===null||Math.floor(slot/2880)!==Math.floor(marketRefreshSlot/2880)||new Date(slot*30000+28800000).toISOString().slice(11,19)==='09:00:00';marketRefreshSlot=slot;loadAllMarketIntraday(true,opening);
 if(opening){if(typeof refreshVisibleLimitQuotes==='function')refreshVisibleLimitQuotes();if(typeof paintQuoteFreshness==='function')paintQuoteFreshness()}
}
function scheduleMarketRefreshBoundary(){setTimeout(()=>{marketRefreshClock();scheduleMarketRefreshBoundary()},Math.max(20,30000-Date.now()%30000))}
function marketQuoteCoverage(received,total,at){
 const today=new Date(Date.now()+28800000).toISOString().slice(0,10),rows=Object.values(marketRankingQuotes),todayCount=rows.filter(r=>r.sessionDate===today&&finite(r.price)).length;
 return {received,total,at,todayCount};
}
function applyMarketQuotePage(data,bySymbol){
 let received=0;
 for(const [symbol,row]of Object.entries(data.rows||{})){
  if(!finite(row.price)||!row.sessionDate)continue;if(bySymbol.has(symbol))received++;
  const old=marketRankingQuotes[symbol];if(old&&(row.sessionDate<old.sessionDate||row.sessionDate===old.sessionDate&&(row.asOf||0)<(old.asOf||0)))continue;
  const q=quoteFor(bySymbol.get(symbol)||{yahoo:symbol}),prior=(q?.bars||[]).filter(b=>b.date<row.sessionDate).slice(-20),volumes=prior.map(b=>b.v),average=volumes.length===20&&volumes.every(finite)?volumes.reduce((a,b)=>a+b,0)/20:null;
  if(row.currentVolume===0&&row.status!=='preopen')row.status='no_trade';
  row.relativeVolume=!['preopen','no_trade'].includes(row.status)&&average>0&&finite(row.currentVolume)?row.currentVolume/average:null;row.volumeBasis='當日累積量／前20日均量';
  const detail=intradayVolume[symbol];row.series=detail?.sessionDate===row.sessionDate?detail.series||[]:[];marketRankingQuotes[symbol]=row;
  if(!detail||row.sessionDate>detail.sessionDate||row.sessionDate===detail.sessionDate&&(row.asOf||0)>=(detail.asOf||0))intradayVolume[symbol]=row;
  mergeIntradayCandle(symbol,row);
 }
 // Paint prices now; preserve row order until the complete scoring pass can commit.
 if(typeof refreshLimitQuoteCells==='function')refreshLimitQuoteCells();
 if(selectedCompany&&data.rows?.[selectedCompany]){if(typeof syncStableStockData==='function')syncStableStockData();else renderPanel()}
 scheduleMarketCheckpoint();rankingBatchPending=true;intradayUpdatedAt=data.fetchedAt||new Date().toISOString();return received;
}
async function loadAllMarketIntraday(force=false,restart=false){
 if(document.hidden)return;if(typeof refreshMarketLive==='function')refreshMarketLive();if(restart&&marketRefreshBusy){marketRefreshGeneration++;marketRefreshController?.abort();marketRefreshBusy=false;marketRefreshQueued=false}if(marketRefreshBusy){if(force)marketRefreshQueued=true;return}if(!force&&Date.now()-marketRefreshAttempt<29000)return;
 marketRefreshBusy=true;marketRefreshAttempt=Date.now();const generation=++marketRefreshGeneration,controller=new AbortController(),slot=Math.floor(Date.now()/30000);marketRefreshController=controller;beginQuoteRefresh();
 const companies=uniqCompanies().filter(co=>co.market==='TW'),bySymbol=new Map(companies.map(co=>[co.yahoo,co]));let total=companies.length,next=0,received=0;const retryOffsets=[...marketFailedOffsets].sort((a,b)=>a-b),visited=new Set();marketRefreshCoverage={received:0,total,at:null};
 try{
  await Promise.all(Array.from({length:8},async()=>{while(generation===marketRefreshGeneration&& (retryOffsets.length||next<Math.max(1,total))){const offset=retryOffsets.length?retryOffsets.shift():next;if(offset===next)next+=marketQuotePageSize;if(visited.has(offset))continue;visited.add(offset);
   try{const response=await fetch('/api/market-intraday?offset='+offset+'&slot='+slot,{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(12000)])});if(!response.ok)throw Error('market unavailable');const data=await response.json();if(generation!==marketRefreshGeneration)return;total=Math.max(total,data.expectedCount||0);const count=applyMarketQuotePage(data,bySymbol);if(count<(data.requestedCount??0))marketFailedOffsets.add(offset);else marketFailedOffsets.delete(offset);received+=count;marketRefreshCoverage=marketQuoteCoverage(received,total,data.fetchedAt);noteQuoteRefresh(data.requestedCount??Math.min(marketQuotePageSize,total-offset),count)}
   catch{if(generation!==marketRefreshGeneration)return;marketFailedOffsets.add(offset);noteQuoteRefresh(Math.min(marketQuotePageSize,Math.max(0,total-offset)),0)}
  }}));
  if(generation!==marketRefreshGeneration)return;renderMomentumBoard();if(selectedCompany)renderPanel();
 }finally{if(generation!==marketRefreshGeneration)return;marketRefreshController=null;marketRefreshBusy=false;endQuoteRefresh();if(marketRefreshQueued){marketRefreshQueued=false;loadAllMarketIntraday(true)}}
}
marketRefreshClock();loadAllMarketIntraday();scheduleMarketRefreshBoundary();setInterval(marketRefreshClock,1000);setInterval(()=>{if(taiwanMarketSlot()===null)loadAllMarketIntraday()},30000);

function resumeMarketRefresh(){if(!document.hidden){marketRefreshSlot=taiwanMarketSlot();loadAllMarketIntraday(true,true);if(typeof refreshVisibleLimitQuotes==='function')refreshVisibleLimitQuotes();refreshOfficialTrading()}}
document.addEventListener('visibilitychange',resumeMarketRefresh);window.addEventListener('pageshow',e=>{if(e.persisted)resumeMarketRefresh()});window.addEventListener('online',resumeMarketRefresh);

window.addEventListener('focus',()=>{if(!document.hidden&&Date.now()-marketRefreshAttempt>=15000)resumeMarketRefresh()});
