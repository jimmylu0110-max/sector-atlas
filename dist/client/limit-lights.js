/* Daily limit lights use official session limits; never infer a halt from rounded percent. */
function dailyLimitState(live){
 if(!live||!['open','stale','closed'].includes(live.status)||!finite(live.price)||!finite(live.limitUp)||!finite(live.limitDown)||live.limitDown<=0||live.limitUp<=live.limitDown)return null;
 const epsilon=.00001;if(live.limitSessionDate&&live.limitSessionDate!==live.sessionDate||live.price>live.limitUp+epsilon||live.price<live.limitDown-epsilon)return null;const up=Math.abs(live.price-live.limitUp)<epsilon,down=Math.abs(live.price-live.limitDown)<epsilon;
 const high=finite(live.sessionHigh)?live.sessionHigh:Math.max(live.price,...(live.series||[]).map(x=>x.price).filter(finite)),low=finite(live.sessionLow)?live.sessionLow:Math.min(live.price,...(live.series||[]).map(x=>x.price).filter(finite));
 if(up)return{direction:'up',label:live.status==='preopen'?'盤前試撮（未成交）':live.status==='closed'?'漲停收盤':live.status==='stale'?'漲停 · 稍舊':'觸漲停',current:true};
 if(down)return{direction:'down',label:live.status==='preopen'?'盤前試撮（未成交）':live.status==='closed'?'跌停收盤':live.status==='stale'?'跌停 · 稍舊':'觸跌停',current:true};
 const labels=[];if(Math.abs(high-live.limitUp)<epsilon)labels.push('曾觸漲停');if(Math.abs(low-live.limitDown)<epsilon)labels.push('曾觸跌停');return labels.length?{direction:'past',label:labels.join('／'),current:false}:null;
}
function dailyLimitBadge(symbol){const live=dailyLimitLive(symbol),state=dailyLimitState(live);if(!state)return'';return `<span class="daily-limit-light limit-${state.direction} ${live.status==='stale'?'limit-stale':''}" title="${esc(live.sessionDate||'')} · 官方漲停 ${decimal(live.limitUp,2)}／跌停 ${decimal(live.limitDown,2)}；${esc(live.source||'行情來源未提供')} · ${live.asOf?new Date(live.asOf*1000).toLocaleTimeString('zh-TW',{timeZone:'Asia/Taipei'}):'時間未提供'}，可能延遲" role="status" aria-label="${state.label}"><i aria-hidden="true"></i><span class="limit-label">${esc(state.label)}</span></span>`;}
const officialLimitQuotes={};
function retainOfficialTrade(old,next){
 if(!old||next.sessionDate>old.sessionDate)return next;
 if(next.sessionDate<old.sessionDate)return old;
 if(!finite(next.price)&&finite(old.price))return {...next,price:old.price,officialPrice:old.officialPrice,asOf:old.asOf,officialAsOf:old.officialAsOf,status:old.status,source:old.source,changePct:old.changePct};
 return !finite(old.asOf)||finite(next.asOf)&&next.asOf>=old.asOf?next:old;
}
function ageOfficialTrade(quote){
 if(!quote||quote.status==='closed'||quote.status==='preopen')return quote;
 return {...quote,status:finite(quote.asOf)&&Date.now()/1000-quote.asOf<=180?'open':'stale'};
}
function dailyLimitLive(symbol){
 const base=intradayVolume[symbol],official=ageOfficialTrade(officialLimitQuotes[symbol]);if(!official||base?.sessionDate>official.sessionDate)return base;
 if(!base||base.sessionDate!==official.sessionDate)return official;
 const merged={...base,...official};
 if(!finite(official.price)||(finite(base.asOf)&&(!finite(official.asOf)||base.asOf>official.asOf))){merged.price=base.price;merged.asOf=base.asOf;merged.status=base.status;merged.source=base.source;merged.changePct=finite(official.referencePrice)&&official.referencePrice>0?(base.price/official.referencePrice-1)*100:base.changePct}
 const highs=[official.sessionHigh,base.sessionHigh].filter(v=>finite(v)&&v>0),lows=[official.sessionLow,base.sessionLow].filter(v=>finite(v)&&v>0);merged.sessionHigh=highs.length?Math.max(...highs):null;merged.sessionLow=lows.length?Math.min(...lows):null;return merged;
}
const limitRankingCells=rankingCells;
rankingCells=function(co){return limitRankingCells(co).replace(/(<td\b[^>]*>)/,'$1'+dailyLimitBadge(co.yahoo));};
const originalLimitLiveMetric=liveMetric;
liveMetric=function(co,q){const metric=originalLimitLiveMetric(co,q),live=dailyLimitLive(co.yahoo);if(!live||!finite(live.price)||!finite(live.changePct)||live.sessionDate<(q?.date||'')||live.sessionDate===q?.date&&(live.asOf||0)<(q.asOf||0)||live.sessionDate<(intradayVolume[co.yahoo]?.sessionDate||''))return metric;return {...metric,price:live.price,change:live.changePct,label:live.status==='preopen'?'盤前試撮（未成交）':live.status==='closed'?`收盤 ${live.sessionDate}`:live.status==='stale'?'報價延遲':live.source?.startsWith('TWSE')?'盤中官方報價':'盤中備援報價'}};
function renderTerminalLimitLight(){const terminal=document.querySelector('.stock-terminal'),host=terminal?.querySelector('.broker-quote-current');if(!host)return;host.querySelector('.daily-limit-light')?.remove();const price=host.querySelector('strong,b');if(price)price.insertAdjacentHTML('beforeend',dailyLimitBadge(terminal.dataset.brokerSymbol));else host.insertAdjacentHTML('beforeend',dailyLimitBadge(terminal.dataset.brokerSymbol));}
const limitRenderPanel=renderPanel;renderPanel=function(...args){limitRenderPanel(...args);renderTerminalLimitLight();};
renderMomentumBoard();renderTerminalLimitLight();

let visibleLimitQuotesBusy=false,visibleLimitQuotesQueued=false;
function visibleLimitSymbols(){
 const set=new Set([selectedCompany,momentumSourceSymbol].filter(Boolean)),rows=[...document.querySelectorAll('#momentumBoard [data-momentum-stock],.industry-ranking [data-momentum-stock]')];
 const visible=rows.filter(row=>{const r=row.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth});
 for(const row of (visible.length?visible:rows.slice(0,24)))set.add(row.dataset.momentumStock);
 if(active&&!selectedCompany&&!rows.length){const c=chain.find(x=>x.id===active);if(c)for(const co of visibleCompanies(c).slice(0,20))set.add(co.yahoo)}
 return [...set].filter(s=>/^\d{4}\.(TW|TWO)$/.test(s)).slice(0,48);
}
// 漲跌停燈一變（例如剛鎖漲停），就順便重畫那一檔的分時線，不等 30 秒一次的分鐘資料
const limitChartStates=new Map();
function refreshLimitQuoteCells(){
 const companies=new Map(uniqCompanies().map(co=>[co.yahoo,co])),chartsToRedraw=new Set();
 for(const row of document.querySelectorAll('[data-momentum-stock]')){const co=companies.get(row.dataset.momentumStock);if(!co)continue;const cell=row.children[1];if(!cell)continue;cell.querySelector('.daily-limit-light')?.remove();cell.insertAdjacentHTML('afterbegin',dailyLimitBadge(co.yahoo));
  if(typeof dailyLimitState==='function'&&typeof dailyLimitLive==='function'){const st=dailyLimitState(dailyLimitLive(co.yahoo)),key=st?st.direction+'|'+st.current:'',was=limitChartStates.get(co.yahoo);if(was!==undefined&&was!==key||was===undefined&&key)chartsToRedraw.add(co.yahoo);limitChartStates.set(co.yahoo,key)}
  const live=dailyLimitLive(co.yahoo);if(!live||!finite(live.price)||(live.sessionDate<(quoteFor(co)?.date||'')||live.sessionDate===quoteFor(co)?.date&&(live.asOf||0)<(quoteFor(co)?.asOf||0)))continue;
  const price=cell.querySelector('[data-pair-price],:scope > b');if(price)price.textContent=decimal(live.price,2);else{const text=[...cell.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(text)text.textContent=decimal(live.price,2)}const note=cell.querySelector(':scope > small:not(.rank-metric-label)');if(note)note.textContent=live.sessionDate+' · '+(live.asOf?new Date(live.asOf*1000).toLocaleTimeString('zh-TW',{timeZone:'Asia/Taipei'}):'時間未提供')+' · '+(live.status==='preopen'?'盤前試撮（未成交）':live.status==='closed'?'收盤':live.status==='stale'?'報價延遲':live.source?.startsWith('TWSE')?'官方報價':'備援報價');
  const metric=liveMetric(co,quoteFor(co)),volume=row.children[3];if(volume){const label=volume.querySelector('.rank-metric-label');volume.innerHTML=rankingVolumeMarkup(metric);if(label)volume.prepend(label)}
  const change=row.children[2],paired=cell.querySelector('[data-pair-change]'),back=change?.querySelector('[data-change-price]');if(paired){paired.textContent=finite(metric.change)?signed(metric.change):'—';paired.className=finite(metric.change)?tone(metric.change):'neutral'}if(back)back.textContent='股價 '+decimal(metric.price??live.price,2);if(change&&finite(live.changePct)){const text=[...change.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(text)text.textContent=signed(live.changePct);change.classList.remove('positive','negative','neutral');change.classList.add(tone(live.changePct))}
 }
 if(chartsToRedraw.size&&typeof refreshMinutePriceCells==='function')refreshMinutePriceCells(chartsToRedraw);
 if(selectedCompany&&typeof syncStableStockData==='function')syncStableStockData();
 renderTerminalLimitLight();
}
async function refreshVisibleLimitQuotes(){
 if(document.hidden)return;if(visibleLimitQuotesBusy){visibleLimitQuotesQueued=true;return}const symbols=visibleLimitSymbols();if(!symbols.length)return;visibleLimitQuotesBusy=true;
 try{const batches=[];for(let i=0;i<symbols.length;i+=24)batches.push(symbols.slice(i,i+24));let next=0;await Promise.all(Array.from({length:Math.min(2,batches.length)},async()=>{while(next<batches.length){const batch=batches[next++];try{const r=await fetch('/api/limit-quotes?symbols='+encodeURIComponent(batch.join(',')),{cache:'no-store',signal:AbortSignal.timeout(8000)});if(!r.ok)continue;const data=await r.json();for(const [s,q]of Object.entries(data.rows||{}))officialLimitQuotes[s]=retainOfficialTrade(officialLimitQuotes[s],q);if(typeof applyMarketQuotePage==='function')applyMarketQuotePage(data,new Map(uniqCompanies().map(co=>[co.yahoo,co])));else refreshLimitQuoteCells()}catch{}}}))}finally{visibleLimitQuotesBusy=false;if(visibleLimitQuotesQueued){visibleLimitQuotesQueued=false;setTimeout(refreshVisibleLimitQuotes,0)}}
}
setTimeout(refreshVisibleLimitQuotes,0);setInterval(()=>{if(!document.hidden&&typeof taiwanMarketSlot==='function'&&taiwanMarketSlot()!==null){refreshVisibleLimitQuotes();if(typeof marketDialog!=='undefined'&&marketDialog.open&&typeof refreshMarketLive==='function')refreshMarketLive(true)}},5000);setInterval(()=>{if(!document.hidden&&typeof taiwanMarketSlot==='function'&&taiwanMarketSlot()===null)refreshVisibleLimitQuotes()},30000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshVisibleLimitQuotes()});
window.addEventListener('pageshow',refreshVisibleLimitQuotes);window.addEventListener('online',refreshVisibleLimitQuotes);

let visibleQuoteScrollTimer;document.addEventListener('scroll',()=>{clearTimeout(visibleQuoteScrollTimer);visibleQuoteScrollTimer=setTimeout(()=>{if(typeof taiwanMarketSlot==='function'&&taiwanMarketSlot()!==null)refreshVisibleLimitQuotes()},250)},{capture:true,passive:true});
