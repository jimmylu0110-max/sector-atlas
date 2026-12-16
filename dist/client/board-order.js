/* 開網頁時，排行榜先照伺服器「每日收盤存好的綜合排名」排，不再先照股票代碼排；
   背景把最新一輪算完後，才換成最新排名（只換一次）。非會員伺服器只給前 20 名。 */
(()=>{
 const KEY='atlas-board-order-v1';let order=null;
 const use=d=>{if(d?.order?.length)order=new Map(d.order.map((s,i)=>[s,i]))};
 try{use(JSON.parse(localStorage.getItem(KEY)||'null'))}catch{}
 const published=()=>typeof rankingBatchPublished!=='undefined'&&rankingBatchPublished.size>0;
 const base=momentumScoreSort;
 momentumScoreSort=function(a,b){
  if(order&&!published()){const ra=order.get(a.co.yahoo)??1e9,rb=order.get(b.co.yahoo)??1e9;if(ra!==rb)return ra-rb}
  return base(a,b)};
 fetch('/api/board-order',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{
  if(!d?.order?.length)return;use(d);try{localStorage.setItem(KEY,JSON.stringify({date:d.date,order:d.order}))}catch{}
  if(!published()&&typeof renderMomentumBoard==='function')try{renderMomentumBoard()}catch{}
 }).catch(()=>{});
})();
