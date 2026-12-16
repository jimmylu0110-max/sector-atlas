/* Completion describes source-backed scores, never a transport check. */
const quoteRefreshState={running:false,checkedAt:null,requested:0,received:0,failed:0};
function beginQuoteRefresh(){Object.assign(quoteRefreshState,{running:true,requested:0,received:0,failed:0});paintQuoteFreshness()}
function noteQuoteRefresh(requested,received){quoteRefreshState.requested+=requested;quoteRefreshState.received+=received;quoteRefreshState.failed+=Math.max(0,requested-received);quoteRefreshState.checkedAt=Date.now();paintQuoteFreshness()}
function endQuoteRefresh(){quoteRefreshState.running=false;paintQuoteFreshness()}
function quoteStatusTime(value){return new Date(value).toLocaleTimeString('zh-TW',{timeZone:'Asia/Taipei',hour12:false,hour:'2-digit',minute:'2-digit'})}
/* 這行狀態文字每次都要掃過全市場，手機上很吃力：最多每 8 秒算一次，滑動中先不算。 */
let freshnessTimer=0,freshnessLast=0;function freshnessBusy(){return typeof batchInteractionBusy==='function'&&batchInteractionBusy()}
function paintQuoteFreshness(){if(freshnessTimer)return;freshnessTimer=setTimeout(()=>{freshnessTimer=0;if(freshnessBusy()){paintQuoteFreshness();return}freshnessLast=Date.now();paintQuoteFreshnessNow()},Math.max(250,freshnessBusy()?1500:0,freshnessLast+8000-Date.now()))}
function paintQuoteFreshnessNow(){
 const host=document.querySelector('.momentum-updated'),data=host?.querySelector('[data-quote-freshness]'),check=host?.querySelector('[data-quote-check]');if(!data||!check)return;
 check.hidden=true;check.textContent='';
 const all=uniqCompanies().filter(co=>co.market==='TW'),dates=all.flatMap(co=>[quotes[co.yahoo]?.date,intradayVolume[co.yahoo]?.sessionDate]).filter(Boolean).sort(),latest=dates.at(-1),records=typeof rankingBatchPublished!=='undefined'?rankingBatchPublished:new Map();
 let applied=0,scored=0,fresh=0;const chipDates=[];
 const now=Date.now(),tw=new Date(now+28800000),today=tw.toISOString().slice(0,10),minutes=tw.getUTCHours()*60+tw.getUTCMinutes(),open=tw.getUTCDay()>0&&tw.getUTCDay()<6&&minutes>=510&&minutes<810;
 for(const co of all){
  const r=records.get(co.yahoo),q=quotes[co.yahoo],live=(typeof marketRankingQuotes==='object'?marketRankingQuotes[co.yahoo]:null)||intradayVolume[co.yahoo];
  if(r?.chipDate)chipDates.push(r.chipDate);
  if(r?.inputSignature===rankingQuoteSignature(co))applied++;
  const expected=companyFlow(co,'foreign').at(-1)?.date;
  if(finite(r?.technical)&&finite(r?.chips)&&finite(r?.continuity)&&expected&&r.chipDate===expected)scored++;
  const date=live?.sessionDate||q?.date,stamp=live?.asOf||q?.asOf,ms=stamp>1e12?stamp:stamp*1000;
  if(finite(live?.price??q?.price)&&date===(open?today:latest)&&(!open||Number.isFinite(ms)&&now-ms<=180000&&now-ms>=-60000))fresh++;
 }
 const s=quoteRefreshState,busy=typeof rankingBatchRunning!=='undefined'&&rankingBatchRunning,complete=all.length>0&&applied===all.length&&scored===all.length&&fresh===all.length&&!s.failed;
 const progress=complete?'更新完成':s.failed?'部分未取得':!records.size?'首次計算中':fresh<all.length?'部分報價延遲':applied<all.length?'評分套用中':scored<all.length?'部分評分資料不足':'本輪已套用';
 const chipDate=chipDates.sort()[0],priceDates=all.map(co=>((typeof marketRankingQuotes==='object'?marketRankingQuotes[co.yahoo]:null)||intradayVolume[co.yahoo])?.sessionDate||quotes[co.yahoo]?.date).filter(Boolean).sort(),priceDate=priceDates.length?(priceDates[0]===priceDates.at(-1)?priceDates[0]:priceDates[0]+'～'+priceDates.at(-1)):'待取得';
 data.textContent=`動能排行：股價 ${priceDate} · 籌碼 ${chipDate||'待取得'}${complete?' · 更新完成':` · 尚缺 ${all.length-scored} 檔評分${fresh<all.length?'／'+(all.length-fresh)+'檔報價較舊':''}${applied<all.length?' · 評分計算中':''}`}`;
 data.title=`每30秒查詢；來源回傳後立即顯示報價，排行榜另以整批評分套用。報價符合時效 ${fresh}/${all.length}。盤中以3分鐘內報價判斷時效；法人依已取得的最新公布日，不要求盤中已有當日收盤籌碼。評分齊備須技術、籌碼及延續性都有資料。${busy?'正在計算下一批評分。':''}${s.failed?'本輪部分來源未取得。':''}`;
 if(typeof weightedSyncStatus==='function'){const total=host.querySelector('.ranking-batch-status');if(total){total.textContent=weightedSyncStatus();total.title=sharedWeightedSnapshot?`共用版本${sharedWeightedSnapshot.version}；${sharedWeightedSnapshot.updatedAt||''}。完成須所有適用項目有依據且本輪來源讀取成功。`:'等待共用排名來源'}}
}
const freshnessBoardRender=renderMomentumBoard;renderMomentumBoard=function(...args){const result=freshnessBoardRender(...args);paintQuoteFreshness();return result};
paintQuoteFreshness();
setInterval(()=>{if(!document.hidden)paintQuoteFreshness()},15000);
