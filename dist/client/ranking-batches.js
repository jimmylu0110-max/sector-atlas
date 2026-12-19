function rankingQuoteSignature(co){const q=quoteFor(co),live=(typeof marketRankingQuotes==='object'?marketRankingQuotes[co.yahoo]:null)||intradayVolume[co.yahoo];return [q?.date,q?.asOf,q?.price,q?.bars?.length,q?.bars?.at(-1)?.c,live?.sessionDate,live?.asOf,live?.price,live?.relativeVolume].join('|')}
/* Score into a separate buffer; commit a complete pass only after interaction ends. */
let rankingLastFrameSig='',rankingBatchPublished=new Map(),rankingBatchPending=false,rankingBatchRunning=false,rankingBatchDone=0,rankingBatchTotal=0,rankingLastInteraction=0,rankingBatchPaint=false;
const batchOriginalContinuity=continuitySortValue;
continuitySortValue=function(co){return rankingBatchPaint&&rankingBatchPublished.has(co.yahoo)?rankingBatchPublished.get(co.yahoo).continuity:batchOriginalContinuity(co)};
const batchOriginalDetail=technicalDetail,batchOriginalTechnical=technical,batchOriginalChips=chipScore,batchOriginalReport=companyReportScores,batchOriginalRender=renderMomentumBoard;
technicalDetail=function(co){return rankingBatchPaint&&rankingBatchPublished.has(co.yahoo)?rankingBatchPublished.get(co.yahoo).detail:batchOriginalDetail(co)};
technical=function(co){return rankingBatchPaint&&rankingBatchPublished.has(co.yahoo)?rankingBatchPublished.get(co.yahoo).technical:batchOriginalTechnical(co)};
chipScore=function(co){return rankingBatchPaint&&rankingBatchPublished.has(co.yahoo)?rankingBatchPublished.get(co.yahoo).chips:batchOriginalChips(co)};
companyReportScores=function(co){return typeof sharedWeightedRows!=='undefined'&&sharedWeightedRows.get(co.yahoo)?.checkedAt?sharedWeightedReport(co):rankingBatchPaint&&rankingBatchPublished.has(co.yahoo)?rankingBatchPublished.get(co.yahoo).report:batchOriginalReport(co)};
let rankingTouching=false;
function batchInteractionBusy(){return rankingTouching||Date.now()-rankingLastInteraction<1500||typeof mobileInteractionBusy==='function'&&mobileInteractionBusy()}
/* 手機：重畫一次排行榜要把全市場分數重算，手機上會卡住半秒到一秒。所以手機上：手指在螢幕上或剛滑完時不開始計算、不重畫；兩次自動重畫至少隔 12 秒。使用者自己點按（換分頁、排序）仍然立即更新。 */
const rankingPhone=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;
const rankingPhoneMinGap=12000;let rankingLastPaint=0;
function rankingWait(ms){return new Promise(resolve=>setTimeout(resolve,ms))}
let batchStatusTimer=0;function paintBatchStatus(){if(batchStatusTimer)return;batchStatusTimer=setTimeout(()=>{batchStatusTimer=0;if(typeof paintQuoteFreshness==='function')paintQuoteFreshness()},500)}
function paintPublishedBoard(...args){rankingLastPaint=Date.now();rankingBatchPaint=true;try{preserveRankingViewport(momentumBoard,()=>batchOriginalRender(...args))}finally{rankingBatchPaint=false}paintBatchStatus();if(typeof paintQuoteFreshness==='function')paintQuoteFreshness();if(typeof syncMomentumSelection==='function')syncMomentumSelection()}
/* 第一輪整批評分還沒算完前，每次資料更新都會直接重畫；手機上同樣限制：滑動中不畫、至少隔 12 秒，最後一次更新會在間隔到時補畫。 */
let rankingDeferredPaint=0;
/* 電腦也節流：自動重畫至少隔 2 秒（手機 12 秒）；網頁在背景時不畫。實測電腦版載入頭 30 秒重畫 47 次、占掉 17 秒。 */
function rankingPhoneTooSoon(){return document.hidden||(rankingPhone&&batchInteractionBusy())||Date.now()-rankingLastPaint<(rankingPhone?rankingPhoneMinGap:2000)}
function deferPhonePaint(args){if(rankingDeferredPaint)return;rankingDeferredPaint=setTimeout(()=>{rankingDeferredPaint=0;if(rankingBatchPublished.size&&!args[0]?.userAction)return;if(rankingPhoneTooSoon()){deferPhonePaint(args);return}paintPublishedBoard(...args)},Math.max(500,rankingLastPaint+rankingPhoneMinGap-Date.now()))}
renderMomentumBoard=function(...args){const userAction=args[0]?.userAction,realUser=userAction&&Date.now()-rankingLastInteraction<1500;if(realUser)paintPublishedBoard(...args);else if(userAction||!rankingBatchPublished.size){if(rankingPhoneTooSoon()||(!userAction&&batchInteractionBusy()))deferPhonePaint(args);else paintPublishedBoard(...args)}rankingBatchPending=true;paintBatchStatus()};
for(const event of ['pointerdown','pointermove','wheel','keydown','touchstart','touchmove','scroll'])document.addEventListener(event,e=>{if(event==='pointermove'&&e.buttons===0)return;rankingLastInteraction=Date.now()},{passive:true,capture:true});
/* 手指還按著、或慣性捲動還在動（會持續觸發 scroll）時，排行榜都先不重畫，停下來再一次更新 */
document.addEventListener('touchstart',()=>{rankingTouching=true},{passive:true,capture:true});for(const ev of ['touchend','touchcancel'])document.addEventListener(ev,()=>{rankingTouching=false;rankingLastInteraction=Date.now()},{passive:true,capture:true});
const rankingBatchErrors=new Map();
function calculateCompanyBatchEntry(co){
 const attempt=(key,fn,fallback=null)=>{try{return fn()}catch{rankingBatchErrors.set(co.yahoo+':'+key,Date.now());return fallback}};
 const detail=attempt('technical',()=>batchOriginalDetail(co),{score:null,rows:[],parts:{},reason:'計算暫未完成，稍後重試'});
 const entry={inputSignature:attempt('signature',()=>rankingQuoteSignature(co)),detail,technical:attempt('technical-score',()=>batchOriginalTechnical(co)),chips:attempt('chips',()=>batchOriginalChips(co)),continuity:attempt('continuity',()=>continuitySortValue(co)),report:attempt('report',()=>batchOriginalReport(co),{total:null,scores:{},weights:{},sourceDates:{}}),chipDate:attempt('chip-date',()=>chipDetail(co).date),quoteDate:attempt('quote-date',()=>quoteFor(co)?.date),quoteAsOf:attempt('quote-time',()=>quoteFor(co)?.asOf)};
 if(typeof synchronizedWeightedReport==='function')entry.report=attempt('weighted',()=>synchronizedWeightedReport(co,entry),entry.report);
 return entry;
}
async function calculateRankingBatch(){
 if(rankingBatchRunning||!rankingBatchPending||document.hidden)return;
 if(rankingPhone&&batchInteractionBusy())return;
 rankingBatchRunning=true;rankingBatchPending=false;rankingBatchErrors.clear();
 try{
  const companies=uniqCompanies().filter(co=>co.market==='TW'),next=new Map();rankingBatchTotal=companies.length;rankingBatchDone=0;
  const weightedVersion=typeof sharedWeightedSnapshot!=='undefined'?sharedWeightedSnapshot?.version:null;
  for(let i=0;i<companies.length;){
   if(document.hidden){rankingBatchPending=true;return}
   while(rankingPhone&&batchInteractionBusy()&&!document.hidden)await rankingWait(150);
   const deadline=performance.now()+6;let processed=0;
   do{const co=companies[i++];next.set(co.yahoo,calculateCompanyBatchEntry(co));processed++}while(i<companies.length&&processed<16&&performance.now()<deadline);
   rankingBatchDone=i;paintBatchStatus();await new Promise(resolve=>setTimeout(resolve,0));
  }
  if(typeof sharedWeightedSnapshot!=='undefined'&&sharedWeightedSnapshot?.version!==weightedVersion&&typeof synchronizedWeightedReport==='function')for(const co of companies){const entry=next.get(co.yahoo);try{entry.report=synchronizedWeightedReport(co,entry)}catch{rankingBatchErrors.set(co.yahoo+':weighted',Date.now())}}
  const readyAt=Date.now();
  const rankingHold=()=>batchInteractionBusy()||rankingPhone&&Date.now()-rankingLastPaint<rankingPhoneMinGap;
  while(rankingHold()&&(Date.now()-readyAt<(rankingPhone?60000:20000)||rankingPhone&&rankingTouching)&&!document.hidden)await rankingWait(100);
  if(document.hidden){rankingBatchPending=true;return}
  // Nothing changed since the last frame: keep the table as it is (no repaint, no motion).
  let frameSig=(typeof selectedCompany!=='undefined'?selectedCompany||'':'')+'|'+(typeof momentumSourceSymbol!=='undefined'?momentumSourceSymbol||'':'')+'|'+(typeof rankFilters!=='undefined'?JSON.stringify(rankFilters):'')+'|'+(typeof dailyTiers!=='undefined'?dailyTiers?.asOf||'':'')+'|'+(typeof ownership!=='undefined'?Object.keys(ownership.weeks||{}).length:0)+'|';for(const [k,e]of next)frameSig+=k+':'+e.technical+':'+e.chips+':'+e.continuity+':'+(e.report?.total??'')+'|';
  if(frameSig===rankingLastFrameSig&&rankingBatchPublished.size){return}
  rankingLastFrameSig=frameSig;
  rankingBatchPublished=next;
  // A failed table render cannot prevent the map from receiving the same frame.
  try{if(typeof publishMapScores==='function')publishMapScores()}catch{rankingBatchErrors.set('map-render',Date.now())}
  try{preserveIndustryViewport(()=>{paintPublishedBoard({userAction:true});if(active&&!selectedCompany)renderPanel({industryBatchCommit:true})})}catch{rankingBatchErrors.set('table-render',Date.now())}
 }catch{rankingBatchErrors.set('batch',Date.now())}
 finally{rankingBatchRunning=false;if(rankingBatchErrors.size)setTimeout(()=>{rankingBatchPending=true},5000)}
}

setInterval(()=>calculateRankingBatch(),1000);
setInterval(()=>{rankingBatchPending=true},30000);
rankingBatchPending=true;
const detailedBreakout=technicalBreakout;
technicalBreakout=function(q){const result=detailedBreakout(q),bars=q?.bars||[];if(bars.length<65)return result;const closes=bars.map(b=>b.c),price=closes.at(-1),labels=[5,10,20,60,120].filter(n=>closes.length>=n).map(n=>{const avg=avgLast(closes,n),distance=(price/avg-1)*100;return `${n}MA ${distance>=0?'+':''}${distance.toFixed(1)}%`});const m5=avgLast(closes,5),m20=avgLast(closes,20),m60=avgLast(closes,60),structure=m5>m20&&m20>m60?'多頭排列':m5<m20&&m20<m60?'空頭排列':'均線交錯';return {...result,line:result.line+' · '+structure,detail:(result.detail||'')+'；'+labels.join('／')};};

// Industry ranks use the same complete scoring frame as the main leaderboard.
// Individual network responses only request a batch; they cannot redraw a table.
const batchIndustryPanel=renderPanel;
renderPanel=function(options={}){
 const panel=document.querySelector('#panel'),same=!selectedCompany&&active&&panel?.dataset.stableIndustry===active&&panel.querySelector('.industry-ranking');
 if(same&&!options.userAction&&!options.industryBatchCommit){rankingBatchPending=true;paintBatchStatus();return}
 const prior=rankingBatchPaint;if(!selectedCompany)rankingBatchPaint=true;
 try{return batchIndustryPanel(options)}finally{rankingBatchPaint=prior}
};

function preserveIndustryViewport(work){
 const panel=document.querySelector('#panel'),anchor=!selectedCompany&&panel?.querySelector('.industry-ranking')?industryViewportAnchor(panel):null;
 const identity=industryAnchorIdentity(panel,anchor),top=identity?.top;
 const scroller=panel&&panel.scrollHeight>panel.clientHeight&&/(auto|scroll)/.test(getComputedStyle(panel).overflowY)?panel:document.scrollingElement;
 work();
 if(!identity||!scroller)return;
 const next=findIndustryAnchor(panel,identity);
 if(next){const delta=next.getBoundingClientRect().top-top;if(Math.abs(delta)>1)scroller.scrollTop+=delta}
}
/* 點選／查詢個股時：即使分數沒變也要重畫，讓「同板塊 · 目前表外個股」立即出現在榜單下方 */
let rankingSelectionKey='';
setInterval(()=>{const k=(typeof selectedCompany!=='undefined'?selectedCompany||'':'')+'|'+(typeof momentumSourceSymbol!=='undefined'?momentumSourceSymbol||'':'');if(k===rankingSelectionKey)return;rankingSelectionKey=k;rankingBatchPending=true},400);
