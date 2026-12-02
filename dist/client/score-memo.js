/* 排序時同一檔股票的分數會被反覆計算上萬次（每次比較都重算一次）。
   這裡把每檔的籌碼明細、綜合評分、加權總分暫存 1.5 秒：同一輪排序、畫面更新共用同一個結果，
   資料更新後最多 1.5 秒就會重新計算，數字不變、只是不重複算。 */
(()=>{
 const TTL=1500;
 function memo(name){
  const base=window[name];if(typeof base!=='function')return;
  const cache=new Map();
  window[name]=function(co,...rest){
   if(!co||rest.length||typeof co!=='object')return base.call(this,co,...rest);
   const k=co.yahoo||co.symbol;if(!k)return base.call(this,co);
   const now=performance.now(),hit=cache.get(k);
   if(hit&&now-hit.t<TTL&&hit.co===co)return hit.v;
   const v=base.call(this,co);cache.set(k,{t:now,v,co});return v;
  };
  window[name].clearMemo=()=>cache.clear();
 }
 ['chipDetail','rankingScores','sharedWeightedReport'].forEach(memo);
 // 使用者改了權重、篩選或欄位設定時立即重算，不等 1.5 秒
 document.addEventListener('change',()=>{for(const n of ['chipDetail','rankingScores','sharedWeightedReport'])window[n]?.clearMemo?.()},true);
 document.addEventListener('click',e=>{if(e.target.closest('[data-weight],[data-rank-sort],.rank-sort,[data-momentum-mode]'))for(const n of ['chipDetail','rankingScores','sharedWeightedReport'])window[n]?.clearMemo?.()},true);
})();
