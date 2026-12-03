/* 補 K 線缺口：瀏覽器存的舊資料可能少了某段交易日（例如 10/16–11/24），造成 K 線斷層、指標失真。
   開頁後對照網站每日官方收盤檔（/data/days/日期.json，一檔含全市場），只下載「有缺的日子」補進去，每個日期一份檔案就補齊全部股票。 */
(()=>{
 let running=false;
 async function repair(){
  if(running)return;running=true;
  try{
   const idx=await fetch('/data/days/index.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).catch(()=>null),days=idx?.days||[];if(!days.length)return;
   const cos=uniqCompanies().filter(c=>c.market==='TW'),need=new Map();
   for(const co of cos){const b=quoteFor(co)?.bars;if(!b||b.length<30)continue;const first=b[0].date,last=b.at(-1).date,have=new Set(b.slice(-260).map(x=>x.date));
    for(const d of days)if(d>first&&d<last&&!have.has(d)){if(!need.has(d))need.set(d,new Set());need.get(d).add(co.yahoo)}}
   const dates=[...need.keys()].filter(d=>need.get(d).size>=3).sort();if(!dates.length)return;
   const add=new Map();let next=0;
   await Promise.all([0,1].map(async()=>{while(next<dates.length){const d=dates[next++];try{const data=await fetch('/data/days/'+d+'.json').then(r=>r.ok?r.json():null);const qs=data?.quotes||{};
    for(const sym of need.get(d)){const a=qs[sym];if(!a||!(a[3]>0))continue;if(!add.has(sym))add.set(sym,[]);add.get(sym).push({date:d,o:a[0],h:a[1],l:a[2],c:a[3],v:a[4],referencePrice:a[6]??null,source:'daily-file'})}}catch{}}}));
   for(const [sym,bars] of add){const q=quotes[sym];if(q)mergeQuoteObservation(sym,{...q,bars})}
   console.log('[bars-gap-repair] filled',dates.length,'days for',add.size,'stocks');
  }finally{running=false}
 }
 setTimeout(repair,9000);setInterval(repair,20*60e3);
})();
