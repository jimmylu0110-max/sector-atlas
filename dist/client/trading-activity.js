let officialTradingRows={};
function rankingTradingActivity(co){
 const live=intradayVolume[co.yahoo],q=quoteFor(co),daily=officialTradingRows[co.yahoo],bar=q?.bars?.at(-1),liveDate=live?.sessionDate;
 const useLive=finite(live?.currentVolume)&&liveDate&&(!daily||liveDate>daily.date||(liveDate===daily.date&&live.status==='open'));
 if(useLive){const px=finite(live.price)?live.price:finite(q?.price)?q.price:bar?.c;return{volume:live.currentVolume,turnover:finite(live.currentTurnover)?live.currentTurnover:finite(px)?live.currentVolume*px:null,date:liveDate,estimated:true,approx:!finite(live.currentTurnover)}}
 if(daily&&(!q?.date||daily.date>=q.date))return{...daily,estimated:false};
 const approx=!finite(bar?.turnover)&&finite(bar?.v)&&finite(bar?.c);return{volume:finite(bar?.v)?bar.v:null,turnover:finite(bar?.turnover)?bar.turnover:approx?bar.v*bar.c:null,date:bar?.date||q?.date,estimated:approx,approx};
}
function mergeTradingRows(data){
 const symbols=new Set([...Object.keys(data?.history||{}),...Object.keys(data?.rows||{})]);
 for(const symbol of symbols){
  const byDate=new Map();for(const r of [...(data.history?.[symbol]||[]),data.rows?.[symbol]])if(r?.date)byDate.set(r.date,r);
  const days=[...byDate.values()].sort((a,b)=>a.date.localeCompare(b.date)),last=days.at(-1),old=officialTradingRows[symbol];
  if(last&&(!old||last.date>old.date||last.date===old.date&&!data.seed))officialTradingRows[symbol]=last;
  const bars=days.filter(r=>finite(r.price)&&[r.o,r.h,r.l].every(finite)&&(!data.seed||r.date!==old?.date)).map(r=>({date:r.date,o:r.o,h:r.h,l:r.l,c:r.price,v:r.volume,referencePrice:r.referencePrice}));
  const bar=bars.at(-1);if(!bar)continue;const r=byDate.get(bar.date);
  mergeQuoteObservation(symbol,{...quotes[symbol],symbol,date:r.date,price:r.price,asOf:Date.parse(r.date+'T13:30:00+08:00')/1000,r1:r.r1,bars});
 }
 if(!data?.silent&&typeof renderMomentumBoard==='function')renderMomentumBoard();if(!data?.silent&&selectedCompany)renderPanel()
}
fetch('/daily-trading.json').then(r=>r.ok?r.json():null).then(d=>{if(d)mergeTradingRows({...d,seed:true})}).catch(()=>{});
let officialRequest=null;
function refreshOfficialTrading(){if(document.hidden||officialRequest)return officialRequest;return officialRequest=(async()=>{try{const r=await fetch('/api/market-summary',{signal:AbortSignal.timeout(45000)});if(r.ok){const d=await r.json();mergeTradingRows(d);if(Object.keys(d.rows||{}).length)document.documentElement.classList.remove('atlas-backup')}}catch{}finally{officialRequest=null}})()}
setTimeout(refreshOfficialTrading,0);setInterval(refreshOfficialTrading,300000);
