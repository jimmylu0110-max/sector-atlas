/* 台股成交量以官方為準：Yahoo 的日成交量常少算收盤集合競價（台積電約少 3%～10%）。
   開頁後一次取回全市場近 25 個交易日的官方成交量，改正每檔 K 線並標記為官方，之後即時或 Yahoo 的同日資料不會再蓋掉。 */
(()=>{
 let lastKey='';
 async function apply(){
  if(document.hidden)return;
  let d=null;try{d=await fetch('/api/official-volumes').then(r=>r.ok?r.json():null)}catch{}
  if(d?.status!=='ok')return;const key=d.dates.at(-1)+':'+Object.keys(quotes).length;if(key===lastKey)return;lastKey=key;
  const pos=new Map(d.dates.map((x,i)=>[x,i]));let n=0;
  for(const [sym,arr] of Object.entries(d.v||{})){const q=quotes[sym];if(!q?.bars?.length)continue;const fix=[];
   for(const b of q.bars){const i=pos.get(b.date);if(i==null||b.official)continue;const v=arr[i];if(!(v>=0))continue;fix.push({...b,v,official:true})}
   if(fix.length){mergeQuoteObservation(sym,{...q,bars:fix});n++}}
  if(n&&typeof renderMomentumBoard==='function')try{renderMomentumBoard()}catch{}
 }
 setTimeout(apply,4000);setTimeout(apply,20000);setInterval(apply,30*60e3);
})();
