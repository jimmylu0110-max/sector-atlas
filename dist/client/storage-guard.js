/* 瀏覽器小儲存空間（localStorage，約 5MB）滿了時，個人設定（例如分析範圍、欄位設定）會存不進去。
   遇到空間不足：先刪掉「可以重新下載的暫存資料」（行情、排行快照、財報暫存），再重存一次；個人設定永遠優先。 */
(()=>{
 const CACHE=['atlas-saved-quotes','atlas-saved-live','atlas-board-snap-v1','atlas-saved-monthly','atlas-saved-finance','atlas-market-history-v1','atlas-finance-cache-v5','atlas-saved-forecasts'];
 const isCache=k=>CACHE.includes(k)||/^atlas-saved-|^atlas-margin-history:/.test(k);
 const set=Storage.prototype.setItem;
 Storage.prototype.setItem=function(k,v){try{return set.call(this,k,v)}catch(e){if(this!==window.localStorage||!/quota/i.test(String(e?.name||e)))throw e;
  // 暫存資料本身寫不下就放棄（之後會重新下載），不要為了它刪掉別的
  if(isCache(k))throw e;
  const victims=Object.keys(localStorage).filter(isCache).map(x=>[x,(localStorage.getItem(x)||'').length]).sort((a,b)=>b[1]-a[1]);
  for(const [x] of victims){try{localStorage.removeItem(x)}catch{}try{return set.call(this,k,v)}catch{}}
  throw e}};
})();
