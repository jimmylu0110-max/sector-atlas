/* 盤中技術評分改用伺服器算好的結果：伺服器的即時報價服務每幾秒替全市場算一次（同一套 11 項規則），
   手機／平板不必再自己對 2,000 檔股票重算。伺服器沒有這檔或報價不同步時，才在本機計算。
   細項（評分明細表）只在打開某一檔時才於本機算，不影響排行。 */
var serverTech={};
(()=>{
 const localDetail=technicalDetail,cache=new Map();
 technicalDetail=function(co){
  const s=serverTech[co.yahoo],live=typeof marketRankingQuotes==='object'?marketRankingQuotes[co.yahoo]:null;
  if(!s||!live||s.sessionDate!==live.sessionDate||s.asOf!==live.asOf||!finite(s.score))return localDetail(co);
  const hit=cache.get(co.yahoo);if(hit&&hit.s===s)return hit.o;
  const o={score:s.score,weak:!!s.weak,date:s.sessionDate,server:true,reason:s.weak?'跌破60MA：技術最高25分，排除進攻':'11項細分技術規則；不等同買進訊號'};
  let full=null;const local=()=>full??=localDetail(co);
  Object.defineProperty(o,'rows',{get(){return local().rows},enumerable:true});
  Object.defineProperty(o,'parts',{get(){return local().parts},enumerable:true});
  Object.defineProperty(o,'raw',{get(){return local().raw},enumerable:true});
  cache.set(co.yahoo,{s,o});return o;
 };
})();
function applyServerTech(d,rows){
 if(!d?.tech)return;
 for(const [sym,t]of Object.entries(d.tech)){const r=rows[sym];if(!r||!Array.isArray(t))continue;serverTech[sym]={score:t[0],weak:t[1],sessionDate:r.sessionDate,asOf:r.asOf}}
}
