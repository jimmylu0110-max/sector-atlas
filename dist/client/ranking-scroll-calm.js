/* 捲動排行榜時（手指按著或慣性滑動中）先不更新漲跌停燈號、分時小圖與資料時效文字，停下約 1.5 秒後再補上，避免畫面在捲動中變動造成跳針 */
(()=>{
 const busy=()=>typeof batchInteractionBusy==='function'&&batchInteractionBusy();
 function calm(name){const fn=window[name];if(typeof fn!=='function'||fn.__calm)return;let queued=false;
  const wrapped=function(...a){if(busy()){if(!queued){queued=true;const wait=()=>{if(busy())return setTimeout(wait,400);queued=false;fn.apply(this,a)};setTimeout(wait,400)}return}return fn.apply(this,a)};
  wrapped.__calm=true;window[name]=wrapped}
 const apply=()=>['refreshVisibleLimitQuotes','refreshRankingMinuteCharts','paintQuoteFreshness'].forEach(calm);
 if(document.readyState==='complete')apply();else window.addEventListener('load',apply);
})();
