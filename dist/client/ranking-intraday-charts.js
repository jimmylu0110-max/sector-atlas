/* Minute paths are fetched only for displayed Taiwan stocks; quote polling remains independent. */
const rankingMinuteAttempts=new Map();let rankingMinuteBusy=false;
function visibleRankingMinuteSymbols(){
 const symbols=[...document.querySelectorAll('#momentumBoard [data-momentum-stock],.industry-ranking [data-momentum-stock]')]
  .filter(row=>row.getClientRects().length).map(row=>row.dataset.momentumStock)
  .filter(symbol=>/^\d{4}\.(TW|TWO)$/.test(symbol));
 return [...new Set(symbols)];
}
function refreshMinutePriceCells(symbols){
 const companies=new Map(uniqCompanies().map(co=>[co.yahoo,co]));
 for(const row of document.querySelectorAll('#momentumBoard [data-momentum-stock],.industry-ranking [data-momentum-stock]')){
  const symbol=row.dataset.momentumStock;if(!symbols.has(symbol))continue;
  const co=companies.get(symbol),cell=row.querySelector('.rank-price-cell');if(!co||!cell)continue;
  const markup=intradayPriceCell(co),template=document.createElement('template');template.innerHTML=markup;
  const fresh=template.content.firstElementChild;if(!fresh)return;
  const metricLabel=cell.querySelector('.rank-metric-label')?.cloneNode(true);
  cell.replaceChildren(...[...fresh.childNodes].map(node=>node.cloneNode(true)));
  if(metricLabel)cell.prepend(metricLabel);
  cell.insertAdjacentHTML('afterbegin',dailyLimitBadge(symbol));
 }
}
async function refreshRankingMinuteCharts(){
 if(document.hidden||rankingMinuteBusy)return;
 const all=visibleRankingMinuteSymbols();if(!all.length)return;
 const now=Date.now(),open=taiwanMarketSlot()!==null,interval=open?29000:6*3600000;
 const due=all.filter(symbol=>{const row=retainMinuteHistory(symbol,intradayVolume[symbol]),p=row?.series||[],gap=!p.length||p.some((v,i)=>i&&v.minute-p[i-1].minute>5);return now-(rankingMinuteAttempts.get(symbol)||0)>(gap?30000:interval)})
  .sort((a,b)=>(rankingMinuteAttempts.get(a)||0)-(rankingMinuteAttempts.get(b)||0));
 if(!due.length)return;
 // Oldest requested rows first: expanded tables fill progressively and stay fresh.
 const batch=due.slice(0,24);
 for(const symbol of batch)rankingMinuteAttempts.set(symbol,now);
 rankingMinuteBusy=true;
 try{
  const updated=new Set();
  for(let i=0;i<batch.length;i+=12){
   const symbols=batch.slice(i,i+12);
   try{
    const response=await fetch('/api/intraday?symbols='+encodeURIComponent(symbols.join(',')),{cache:'no-store',signal:AbortSignal.timeout(14000)});
    if(!response.ok)continue;
    const data=await response.json();
    for(const [symbol,row]of Object.entries(data.rows||{})){
     if(!row.sessionDate||!Array.isArray(row.series)||!row.series.length)continue;
     const old=intradayVolume[symbol],quote=marketRankingQuotes[symbol];
     if(old?.sessionDate>row.sessionDate||quote?.sessionDate>row.sessionDate)continue;
     // Never replace a newer official trade with the slower minute history.
     const merged=retainMinuteHistory(symbol,old?.sessionDate===row.sessionDate&&old.asOf>row.asOf?{...old,series:row.series}:row);
     intradayVolume[symbol]=merged;
     if(quote?.sessionDate===row.sessionDate)quote.series=merged.series;
     updated.add(symbol);
    }
   }catch{}
  }
  // A missing upstream history is retried soon, including outside market hours.
  for(const symbol of batch)if(!updated.has(symbol))rankingMinuteAttempts.set(symbol,Date.now()-interval+30000);
  if(updated.size){saveMinuteHistory();refreshMinutePriceCells(updated)}
 }finally{rankingMinuteBusy=false;if(all.some(symbol=>!rankingMinuteAttempts.has(symbol)))setTimeout(refreshRankingMinuteCharts,1000)}
}
setTimeout(refreshRankingMinuteCharts,1200);
setInterval(()=>refreshRankingMinuteCharts(),30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshRankingMinuteCharts()});
window.addEventListener('online',refreshRankingMinuteCharts);
