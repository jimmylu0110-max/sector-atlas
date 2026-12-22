/* 排行榜「主力」欄：一次讀伺服器每天存好的全市場資料（含近 20 個交易日），不再每列各自即時去抓。 */
(()=>{
 let loaded=false,latest='';
 function apply(d){
  latest=d.dates.at(-1)||'';
  let pctChanged=false;for(const [sym,o] of Object.entries(d.rows||{}))if(finite(o.p)&&mainForcePct.get(sym)!==o.p){mainForcePct.set(sym,o.p);pctChanged=true}
  mainForcePct.date=d.mfScoreDate||mainForcePct.date||null;
  // 主力分到了要重排（綜合評分含主力 15%）
  if(pctChanged&&typeof renderMomentumBoard==='function')setTimeout(()=>{try{renderMomentumBoard()}catch{}},0);
  for(const [sym,o] of Object.entries(d.rows||{})){
   if(!o.date||!finite(o.buy)||!finite(o.sell))continue;
   const hist=[];d.dates.forEach((dt,i)=>{if(dt<o.date&&finite(o.v[i]))hist.push({date:dt,value:o.v[i]})});
   const prev=mainForceRows.get(sym);
   if(prev?.date>o.date)continue;
   if(prev?.date===o.date&&(prev.history?.length||0)>hist.length)continue;
   mainForceRows.set(sym,{symbol:sym,status:'ok',value:o.buy-o.sell,buy:o.buy,sell:o.sell,date:o.date,history:hist,source:d.source,unit:'張'});
   mainForceRequested.set(sym,Date.now());
  }
  for(const cell of document.querySelectorAll('[data-main-force]')){const co=uniqCompanies().find(c=>c.yahoo===cell.dataset.mainForce);if(co)updateMainForceCells(co)}
 }
 function load(){return fetch('/api/main-force-board',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(d?.status==='ok')apply(d)}).catch(()=>{}).finally(()=>{if(!loaded){loaded=true;loadMainForceQueue()}})}
 // 等全市場資料先到（最多 8 秒），只有它沒有的股票才個別去抓。
 const baseQueue=loadMainForceQueue;
 loadMainForceQueue=function(){if(!loaded)return;for(let i=mainForceQueue.length-1;i>=0;i--){const r=mainForceRows.get(mainForceQueue[i].yahoo);if(r?.date&&r.date>=latest&&finite(r.value))mainForceQueue.splice(i,1)}return baseQueue()};
 setTimeout(()=>{if(!loaded){loaded=true;loadMainForceQueue()}},8000);
 load();setInterval(()=>{if(!document.hidden)load()},300000);
})();
