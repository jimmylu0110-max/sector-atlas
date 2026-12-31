/* Keep automatic data updates from replacing a view under a mobile gesture. */
const mobileTouches=new Set();let mobileQuietUntil=0,mobileRefreshTimer=0;
const mobilePendingViews=new Map();
function mobileInteractionBusy(){return !!document.querySelector('.stock-terminal.inspection-active,.market-dialog.inspection-active')||(matchMedia('(hover:hover) and (pointer:fine)').matches&&!!document.querySelector('.compact-finance-plot:hover,.stock-terminal .market-chart:hover,.stock-terminal .volume-chart:hover,.stock-terminal .terminal-chip-svg:hover,.pe-river-svg:hover'))||mobileTouches.size>0||Date.now()<mobileQuietUntil||!!document.activeElement?.matches?.('input:not([type=checkbox]):not([type=radio]):not([type=button]),textarea,select,[contenteditable=true]')}
function queueMobileView(key,fn){mobilePendingViews.set(key,fn);if(!mobileRefreshTimer)mobileRefreshTimer=setTimeout(flushMobileViews,350)}
function flushMobileViews(){mobileRefreshTimer=0;if(mobileInteractionBusy()){mobileRefreshTimer=setTimeout(flushMobileViews,350);return}const work=[...mobilePendingViews.values()];mobilePendingViews.clear();for(const fn of work)fn()}
document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||e.button===0)mobileTouches.add(e.pointerId)},true);
for(const type of ['pointerup','pointercancel'])document.addEventListener(type,e=>{if(mobileTouches.delete(e.pointerId))mobileQuietUntil=Date.now()+1000},true);
document.addEventListener('scroll',()=>{mobileQuietUntil=Date.now()+1000},{capture:true,passive:true});for(const t of ['touchmove','wheel'])document.addEventListener(t,()=>{mobileQuietUntil=Date.now()+1000},{capture:true,passive:true});
window.addEventListener('blur',()=>{mobileTouches.clear();mobileQuietUntil=Date.now()+400});
function currentStockViewKey(){return [active,selectedCompany,stockInterval,chartPeriod].join('|')}
let stableStockViewKey=$('.stock-terminal')?currentStockViewKey():null;
const stockDataVersions=new Map(),stockWorkspaceVersions=new Map();
function syncStableStockData(){
 const terminal=$('.stock-terminal'),co=analysisCompany();if(!terminal||!co)return;
 const q=quoteFor(co),live=liveMetric(co,q),quote=terminal.querySelector('.broker-quote-current');
 if(quote){const price=quote.querySelector('strong'),change=quote.querySelector('b');if(price)price.textContent=money(live.price,q?.currency);if(change){change.textContent=signed(live.change)+' 今日';change.className=tone(live.change)}}
 const minute=intradayVolume[co.yahoo],quoteTime=minute?.asOf&&(minute.status==='open'||minute.status==='stale')?minute.asOf:q?.asOf,timeLabel=quote?.querySelector('small');
 if(timeLabel)timeLabel.textContent=(quoteTime?new Date(quoteTime*1000).toLocaleString('zh-TW',{timeZone:co.market==='TW'?'Asia/Taipei':'America/New_York',hour12:false}):'行情時間未取得')+' · '+live.label;
 const fields=terminal.querySelectorAll?.('.broker-ohlc b'),volume=finite(minute?.currentVolume)?minute.currentVolume:q?.bars?.at(-1)?.v;
 if(fields?.[3])fields[3].textContent=money(live.price,q?.currency);
 if(fields?.[4])fields[4].textContent=finite(volume)?co.market==='TW'?decimal(volume/1000,1)+' 張':decimal(volume,0)+' 股':'—';
 const watch=terminal.querySelector('[data-watch-toggle]');if(watch)watch.textContent=isWatched(co.yahoo)?'★ 已自選':'☆ 加自選';
 const chart=terminal.querySelector('.trade-chart'),state=chart&&tradeChartStore.get(chart.dataset.tradeChart),last=q?.bars?.at(-1),signature=[q?.date,...(q?.bars||[]).map(b=>[b.date,b.o,b.h,b.l,b.c,b.v].join(','))].join('|');
 if(state&&q?.bars?.length&&stockDataVersions.get(co.yahoo)!==signature){
  const cursorDate=state.all[state.start+state.cursor]?.date,startDate=state.all[state.start]?.date,offset=Math.max(0,state.all.length-state.start-state.count),followLatest=offset===0&&state.cursor===state.count-1,all=aggregateBars(q.bars,stockInterval);
  if(all.length>=2){const oldStart=all.findIndex(b=>b.date===startDate);state.all=all;state.count=Math.min(state.count,all.length);state.start=followLatest?Math.max(0,all.length-state.count):Math.max(0,Math.min(oldStart>=0?oldStart:state.start,all.length-state.count));const cursor=all.slice(state.start,state.start+state.count).findIndex(b=>b.date===cursorDate);state.cursor=followLatest?state.count-1:cursor>=0?cursor:Math.min(state.cursor,state.count-1);if(state.yearToDate){const range=yearToDateRange(all);if(range)Object.assign(state,range)}renderTradeChart(chart.dataset.tradeChart)}
  stockDataVersions.set(co.yahoo,signature);
 }
 if(state&&typeof chartVolumeActivity==='function'){const index=state.start+state.cursor,bar=state.all[index],activity=chartVolumeActivity(state,index),label=chart.querySelector?.('.volume-activity');if(label){label.textContent=bar.date+' · 量比 '+(finite(activity.ratio)?decimal(activity.ratio,2)+'×':'—')+' · '+activity.label;label.title=activity.basis}}
 const workspaceSignature=JSON.stringify([signature,typeof fundamentals==='undefined'?null:fundamentals[co.yahoo],typeof ownership==='undefined'?null:[ownership.rows?.[co.symbol],ownership.series?.[co.symbol]],typeof flowDays==='undefined'?null:Object.entries(flowDays).map(([date,day])=>[date,day.details?.[co.symbol],day.rows?.[co.symbol]])]);
 if(stockWorkspaceVersions.get(co.yahoo)!==workspaceSignature){refreshAnalysisWorkspace();applyFinancialOverlay(co);stockWorkspaceVersions.set(co.yahoo,workspaceSignature)}if(typeof refreshCompanyReport==='function')refreshCompanyReport(co);sizeMobilePlotText();
}
// Anchor what the reader is actually viewing, including a ranking row.
function industryDetailKey(el){return el.className+'|'+(el.querySelector('summary')?.textContent||'').replace(/\d+/g,'#')}
const industryAnchorSelector='[data-momentum-stock],[data-financial-symbol],.paneltop,h2,h3,p,details>summary';
function industryAnchorKey(el){
 if(el.dataset.momentumStock)return 'rank:'+el.dataset.momentumStock;
 if(el.dataset.financialSymbol)return 'finance:'+el.dataset.financialSymbol;
 if(el.classList.contains('paneltop'))return 'paneltop';
 return el.tagName+':'+el.className+':'+(el.textContent||'').trim().replace(/\d+(?:[.,]\d+)*/g,'#').slice(0,85);
}
function industryViewportAnchor(panel){
 if(!panel)return null;
 const bounds=panel.getBoundingClientRect(),top=Math.max(0,bounds.top),bottom=Math.min(innerHeight,bounds.bottom);
 const visible=[...panel.querySelectorAll(industryAnchorSelector)].filter(el=>{const r=el.getBoundingClientRect();return r.height>0&&r.bottom>top&&r.top<bottom&&r.right>bounds.left&&r.left<bounds.right});
 return visible.find(el=>{const r=el.getBoundingClientRect();return r.top<=top+2&&r.bottom>top+2})||visible.sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top)[0]||null;
}
function industryAnchorIdentity(panel,el){
 if(!el)return null;
 const key=industryAnchorKey(el),matches=[...panel.querySelectorAll(industryAnchorSelector)].filter(n=>industryAnchorKey(n)===key);
 return {key,index:matches.indexOf(el),top:el.getBoundingClientRect().top};
}
function findIndustryAnchor(panel,identity){
 if(!panel||!identity)return null;
 return [...panel.querySelectorAll(industryAnchorSelector)].filter(n=>industryAnchorKey(n)===identity.key)[identity.index]||null;
}
const stablePanelRender=renderPanel;
renderPanel=function(options={}){
 const key=currentStockViewKey(),terminal=$('.stock-terminal');
 if(selectedCompany&&terminal?.dataset.brokerSymbol===selectedCompany&&stableStockViewKey===key){if(mobileInteractionBusy())queueMobileView('stock-data',syncStableStockData);else syncStableStockData();return}
 const panel=$('#panel'),same=!selectedCompany&&!terminal&&panel?.dataset.stableIndustry===active;
 if(same&&mobileInteractionBusy()&&!options.userAction){queueMobileView('industry',()=>renderPanel());return}
 const reader=same&&!options.userAction?industryViewportAnchor(panel):null;
 const readerAnchor=industryAnchorIdentity(panel,reader);
 const pageTop=document.scrollingElement?.scrollTop,scroll=panel?.scrollTop||0,expanded=same?new Map([...panel.querySelectorAll('details')].map(d=>[industryDetailKey(d),d.open])):new Map();
 stablePanelRender(options);stableStockViewKey=selectedCompany?key:null;
 if(!selectedCompany&&panel){panel.dataset.stableIndustry=active||'';if(same){panel.scrollTop=scroll;panel.querySelectorAll('details').forEach(d=>{const key=industryDetailKey(d);if(expanded.has(key))d.open=expanded.get(key)})}}
 if(typeof applyRankingLayout==='function')applyRankingLayout();
 sizeMobilePlotText();
 if(same&&!options.userAction){
  const next=findIndustryAnchor(panel,readerAnchor);
  if(next){const delta=next.getBoundingClientRect().top-readerAnchor.top;if(Math.abs(delta)>1){const scroller=panel.scrollHeight>panel.clientHeight&&/(auto|scroll)/.test(getComputedStyle(panel).overflowY)?panel:document.scrollingElement;if(scroller)scroller.scrollTop+=delta}}
  else if(document.scrollingElement&&Number.isFinite(pageTop))document.scrollingElement.scrollTop=pageTop;
 }
};
for(const entry of [['map',()=>drawMap,fn=>drawMap=fn],['ranking',()=>renderMomentumBoard,fn=>renderMomentumBoard=fn],['workspace',()=>refreshAnalysisWorkspace,fn=>refreshAnalysisWorkspace=fn]]){
 const [key,get,set]=entry,original=get();set(function(...args){const run=()=>{const restore=key==='workspace'?captureChipScroll():null;const result=original(...args);if(restore)queueMicrotask(restore);if(key==='ranking'&&typeof applyRankingLayout==='function')applyRankingLayout();return result};if(mobileInteractionBusy()&&!(key==='ranking'&&args[0]?.userAction)){queueMobileView(key,run);return}return run()});
}
const plotLabelMemo=new WeakMap();
// 連續重畫（縮放、拖曳）期間，各處要求重排標籤一律延到停手後再做一次
let plotBusyUntil=0,plotTextTimer=0,plotTextPrev=0;
function sizeMobilePlotText(){if(performance.now()<plotBusyUntil){clearTimeout(plotTextTimer);plotTextTimer=setTimeout(sizeMobilePlotTextNow,130);return}clearTimeout(plotTextTimer);sizeMobilePlotTextNow()}
function sizeMobilePlotTextNow(){
 const mobile=matchMedia('(max-width:600px), (min-width:601px) and (max-width:1100px) and (orientation:portrait) and (pointer:coarse)').matches;
 // 先一次量好所有圖的位置，再開始改樣式：邊量邊改會讓瀏覽器每張圖都重新排版一次（縮放 K 線時很卡）
 const plots=[...document.querySelectorAll('.stock-terminal .market-chart,.stock-terminal .volume-chart,.stock-terminal .terminal-chip-svg,.market-dialog .market-chart,.market-dialog .volume-chart,.market-dialog [data-market-chip]')].map(svg=>[svg,svg.getBoundingClientRect(),svg.parentElement.getBoundingClientRect()]);
 for(const [svg,rect,parentRect] of plots){
  // Unchanged plots keep their labels; cursor movement must not rebuild every panel.
  if(!rect.width||!rect.height)continue;
  const labelSignature=JSON.stringify([mobile,!!svg.closest('.stock-terminal.expanded'),document.documentElement.dataset.theme,rect.width,rect.height,rect.left-parentRect.left,rect.top-parentRect.top,svg.getAttribute('viewBox'),svg.closest('.trade-chart')?.classList.contains('inspecting'),Array.from(svg.querySelectorAll('text'),t=>[t.textContent,t.getAttribute('x'),t.getAttribute('y'),t.getAttribute('class'),t.getAttribute('text-anchor')])]);
  if(plotLabelMemo.get(svg)===labelSignature&&svg.mobileLabelLayer?.isConnected)continue;
  plotLabelMemo.set(svg,labelSignature);
  for(const text of svg.querySelectorAll('text')){text.style.transform='';text.style.transformBox='';text.style.transformOrigin='';text.style.fontSize='';text.style.visibility='';if(text.dataset.fullPlotText)text.textContent=text.dataset.fullPlotText}
  // Use the same full-width X scale for price and volume at every desktop panel width.
  svg.setAttribute('preserveAspectRatio','none');const box=rect;const vb=svg.viewBox.baseVal;
  const parent=svg.parentElement,parentBox=parentRect;
  if(!svg.mobileLabelLayer?.isConnected){const layer=document.createElement('div');layer.className='mobile-svg-labels';layer.setAttribute('aria-hidden','true');parent.append(layer);svg.mobileLabelLayer=layer}
  const layer=svg.mobileLabelLayer;layer.style.left=box.left-parentBox.left+'px';layer.style.top=box.top-parentBox.top+'px';layer.style.width=box.width+'px';layer.style.height=box.height+'px';
  const labels=document.createDocumentFragment();
  for(const text of svg.querySelectorAll('text')){
   if(text.matches('.price-axis-value')){const cursor=svg.querySelector('.cursor-price-text'),distance=cursor?Math.abs(Number(text.getAttribute('y'))-Number(cursor.getAttribute('y')))/vb.height*box.height:Infinity;if(distance<15){text.style.visibility='hidden';continue}}
   if(text.matches('.volume-axis-value')){const ticks=Array.from(svg.querySelectorAll('.volume-axis-value')),cursor=svg.querySelector('.volume-cursor text'),distance=cursor?Math.abs(Number(text.getAttribute('y'))-Number(cursor.getAttribute('y')))/vb.height*box.height:Infinity;if(text===ticks[1]||distance<13){text.style.visibility='hidden';continue}}
   // 量的刻度與游標數字放在右側留白；留白太窄放不下時就不顯示（數值仍在上方「成交量」列），避免蓋住量柱
   const moneyCursor=text.closest('.market-dialog .volume-cursor');
   if(moneyCursor?.style.display==='none'){text.style.visibility='hidden';continue}
   if(moneyCursor){const r=moneyCursor.querySelector('rect');if(r)r.style.display='none'}
   else if(text.matches('.volume-axis-value')||text.closest('.volume-cursor')){const est=[...text.textContent].reduce((n,ch)=>n+(/[\x00-\x7f]/.test(ch)?6.2:11),0)+(text.closest('.volume-cursor')?6:2),room=(vb.width-824)/vb.width*box.width;if(est>room){text.style.visibility='hidden';const r=text.closest('.volume-cursor')?.querySelector('rect');if(r)r.style.display='none';continue}else{const r=text.closest('.volume-cursor')?.querySelector('rect');if(r)r.style.display='none'}}
   const hiddenCursor=text.matches('.cursor-price-text')&&svg.closest('.trade-chart')?.classList.contains('inspecting');
   if(!hiddenCursor){const label=document.createElement('span'),anchor=text.getAttribute('text-anchor');label.textContent=text.textContent;label.style.left=(Number(text.getAttribute('x'))-vb.x)/vb.width*box.width+'px';label.style.top=(Number(text.getAttribute('y'))-vb.y)/vb.height*box.height+'px';label.style.transform=anchor==='end'?'translate(-100%,-75%)':anchor==='middle'?'translate(-50%,-75%)':'translate(0,-75%)';if(Number(text.getAttribute('x'))>=824&&/^[\d,.萬億k−-]+$/.test(label.textContent)){label.style.left='auto';label.style.right='2px';label.style.transform='translate(0,-75%)'}label.style.color=getComputedStyle(text).fill;label.classList.toggle('mobile-cursor-label',text.matches('.cursor-price-text')||!!text.closest('.volume-cursor'));label.classList.toggle('mobile-volume-label',!!text.closest('.volume-cursor'));if(moneyCursor){/* 大盤：量一定要寫出來，留白窄就縮字 */const room=(vb.width-824)/vb.width*box.width;label.style.fontSize=Math.min(10,Math.max(7.5,(room-3)/([...text.textContent].length*.62+.4)))+'px'}if(text.closest('.volume-cursor'))label.title=text.closest('.volume-cursor').getAttribute('aria-label')||'';labels.append(label)}
   text.style.visibility='hidden';
  }
  layer.replaceChildren(labels);
 }
}
// 縮放／拖曳 K 線時每秒重畫幾十次：連續重畫期間先不重排文字標籤（每次都要強迫整頁重新排版），停手 0.12 秒後再排一次
const mobileTradeRender=renderTradeChart;renderTradeChart=function(id){const now=performance.now();if(now-plotTextPrev<150)plotBusyUntil=now+150;plotTextPrev=now;mobileTradeRender(id);sizeMobilePlotText()};
let plotResizeFrame=0;window.addEventListener('resize',()=>{if(plotResizeFrame)return;plotResizeFrame=requestAnimationFrame(()=>{plotResizeFrame=0;sizeMobilePlotText()})});
requestAnimationFrame(sizeMobilePlotText);

// Restore after all workspace decorators have replaced their module nodes, before paint.
function captureChipScroll(){
 const terminal=document.querySelector('.stock-terminal');if(!terminal)return null;
 const symbol=terminal.dataset.brokerSymbol;
 const selectors=['.broker-chip-pane','.terminal-below-data','.terminal-left-data','.terminal-right-data','.broker-charts-scroll'];
 const positions=selectors.map(selector=>{const node=terminal.querySelector(selector);if(!node)return null;const top=node.getBoundingClientRect().top;
 const anchor=[...node.querySelectorAll('[data-analysis-module]')].find(el=>el.getBoundingClientRect().bottom>top);
 return {selector,top:node.scrollTop,left:node.scrollLeft,id:anchor?.dataset.analysisModule,offset:anchor?anchor.getBoundingClientRect().top-top:null};
 }).filter(Boolean);
 return ()=>{if(!terminal.isConnected||terminal.dataset.brokerSymbol!==symbol)return;
 for(const pos of positions){const node=terminal.querySelector(pos.selector);if(!node)continue;node.scrollTop=pos.top;node.scrollLeft=pos.left;
 const anchor=pos.id&&[...node.querySelectorAll('[data-analysis-module]')].find(el=>el.dataset.analysisModule===pos.id);
 if(anchor&&pos.offset!==null&&node.scrollHeight>node.clientHeight)node.scrollTop+=anchor.getBoundingClientRect().top-node.getBoundingClientRect().top-pos.offset;
 }};
}
