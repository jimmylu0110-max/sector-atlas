/* On-view official gap repair. Server persists daily reports for all visitors. */
const chipGapChecked=new Map();let chipGapBusy=false,chipGapTimer;
function chipGapDates(co){
 const market=co.yahoo.endsWith('.TWO')?'TPEX':'TWSE',foreign=new Map(companyFlow(co,'foreign').filter(r=>finite(r.value)).map(r=>[r.date,r.value])),trust=new Map(companyFlow(co,'trust').filter(r=>finite(r.value)).map(r=>[r.date,r.value])),margin=new Set((marginHistory.get(co.symbol)?.rows||[]).filter(r=>finite(r.value)).map(r=>r.date)),dates=[...new Set((quoteFor(co)?.bars||[]).map(r=>r.date))].sort().reverse(),today=new Date(Date.now()+8*3600000).toISOString().slice(0,10),cutoff=new Date(Date.now()-3*366*86400000).toISOString().slice(0,10);
 return dates.filter(date=>date>=cutoff&&date<=today&&(!foreign.has(date)||!trust.has(date)||!margin.has(date)||date>=dates[1])).filter(date=>{const checked=chipGapChecked.get(market+':'+co.symbol+':'+date);return !checked||Date.now()>=checked});
}
function applyChipGapRows(co,data){
 const market=co.yahoo.endsWith('.TWO')?'TPEX':'TWSE',by=new Map((extendedCompanyFlows.get(co.symbol)||[]).map(r=>[r[0],r])),balances=[];
 for(const r of data.rows||[]){
  if(!/^\d{8}$/.test(r.date))continue;const date=r.date.slice(0,4)+'-'+r.date.slice(4,6)+'-'+r.date.slice(6);
  if(finite(r.foreign)&&finite(r.trust))by.set(r.date,[r.date,r.foreign,r.trust,market]);
  if(finite(r.margin)&&r.margin>=0)balances.push({date,value:r.margin});
  const complete=['ok','no_data'].includes(r.flowStatus)&&['ok','no_data'].includes(r.marginStatus),recent=Date.now()-Date.parse(date+'T00:00:00+08:00')<7*86400000;
  chipGapChecked.set(market+':'+co.symbol+':'+date,Date.now()+(complete&&!recent?86400000:recent?30000:300000));
 }
 if(by.size)extendedCompanyFlows.set(co.symbol,[...by.values()].sort((a,b)=>a[0].localeCompare(b[0])));
 const old=marginHistory.get(co.symbol);marginHistory.set(co.symbol,{...old,rows:mergeMarginRows(old?.rows,balances)});persistMarginRows(co.symbol);
}
function scheduleChipGapRepair(){clearTimeout(chipGapTimer);chipGapTimer=setTimeout(refreshVisibleChipGaps,500)}
async function refreshVisibleChipGaps(){
 if(chipGapBusy||document.hidden)return;const co=analysisCompany();if(co?.market!=='TW')return;chipGapBusy=true;
 try{
  await institutionalSeedReady;await loadExtendedCompanyFlows(co);
  const dates=chipGapDates(co).slice(0,2);if(!dates.length)return;
  const market=co.yahoo.endsWith('.TWO')?'TPEX':'TWSE';
  // Reserve before fetch so a failed source cannot cause a render/retry loop.
  for(const date of dates)chipGapChecked.set(market+':'+co.symbol+':'+date,Date.now()+30000);
  const params=new URLSearchParams({symbol:co.symbol,market,dates:dates.map(d=>d.replaceAll('-','')).join(',')}),r=await fetch('/api/chip-history?'+params,{cache:'no-store',signal:AbortSignal.timeout(40000)});
  if(!r.ok)throw Error('history unavailable');const data=await r.json();if(data.symbol!==co.symbol||data.market!==market)return;applyChipGapRows(co,data);
  if(analysisCompany()?.symbol===co.symbol)queueMarginPaint();
 }catch{/* Keep confirmed history; retry failed dates after the cooldown. */}finally{chipGapBusy=false;if(analysisCompany()?.market==='TW'&&chipGapDates(analysisCompany()).length)chipGapTimer=setTimeout(refreshVisibleChipGaps,3000)}
}
const chipHistoryRenderPanel=renderPanel;
renderPanel=function(...args){const result=chipHistoryRenderPanel(...args);scheduleChipGapRepair();return result};
setInterval(()=>{if(!document.hidden)refreshVisibleChipGaps()},30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleChipGapRepair()});
scheduleChipGapRepair();
