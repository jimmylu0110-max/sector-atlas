/* Reuse the stock chart engine so zoom, touch inspection and range memory agree. */
const marketOverview={TWSE:{bars:[],days:[]},TPEX:{bars:[],days:[]}},marketDayPending=new Set(),marketDayAttempts=new Map();
let overviewMarket='TWSE',overviewInterval='day',overviewChartId=null,overviewBusy=false,overviewLiveAttempt=0;
const marketDialog=document.createElement('dialog');marketDialog.className='market-dialog';marketDialog.setAttribute('aria-label','大盤指數與籌碼');marketDialog.innerHTML='<header><h2>大盤</h2><button data-market-close>關閉</button></header><nav><button data-overview-market="TWSE">加權指數</button><button data-overview-market="TPEX">櫃買指數</button></nav><div class="market-quote" aria-live="polite"></div><nav><button data-overview-interval="day">日</button><button data-overview-interval="week">週</button><button data-overview-interval="month">月</button></nav><div class="market-price-host"></div><div class="market-chip-host"></div><p class="market-source-note">指數：TWSE MIS／FinMind 歷史。外資、投信：各交易所市場買賣超；融資：市場融資金額餘額及增減。盤後自動補抓最近交易日，資料未公布會重試；缺值不補零。近三年歷史預先載入，未取得日期自動補抓。</p><button data-market-more>補較早籌碼資料</button><span class="market-load-status" role="status"></span>';document.body.append(marketDialog);
const marketEntry=document.createElement('button');marketEntry.type='button';marketEntry.className='market-entry';marketEntry.dataset.marketOpen='';marketEntry.textContent='大盤';marketEntry.setAttribute('aria-haspopup','dialog');document.querySelector('.topbar')?.prepend(marketEntry);
const marketPinned=document.createElement('div');marketPinned.className='market-pinned';
const marketChipScroll=document.createElement('div');marketChipScroll.className='market-chip-scroll';marketChipScroll.setAttribute('aria-label','大盤籌碼資料，可上下捲動');marketChipScroll.tabIndex=0;
for(const child of [...marketDialog.children]){if(child.matches('header,nav,.market-quote,.market-price-host'))marketPinned.append(child);else marketChipScroll.append(child)}
marketDialog.append(marketPinned,marketChipScroll);
// Keep the index selector above the chart and the interval selector after volume, as on stocks.
const marketIntervalNav=marketPinned.querySelector('[data-overview-interval]')?.closest('nav');
if(marketIntervalNav){marketIntervalNav.classList.add('market-interval-nav');marketPinned.append(marketIntervalNav)}
let marketFitFrame=0;
function fitMarketOverview(){if(marketFitFrame)return;marketFitFrame=requestAnimationFrame(()=>{marketFitFrame=0;if(!marketDialog.open)return;const height=marketChipScroll.clientHeight;if(height)marketDialog.style.setProperty('--market-chip-height',Math.max(84,Math.floor((height-6)/2))+'px');if(typeof sizeMobilePlotText==='function')sizeMobilePlotText()})}
if(typeof ResizeObserver!=='undefined')new ResizeObserver(fitMarketOverview).observe(marketChipScroll);
window.addEventListener('resize',fitMarketOverview);
marketDialog.addEventListener('close',()=>{if(overviewChartId)cancelTouchInspection(overviewChartId);if(touchInspection?.id===overviewChartId){clearTimeout(touchInspection.timer);touchInspection=null}});
function overviewName(){return overviewMarket==='TWSE'?'加權指數':'櫃買指數'}
function marketMergeRows(old,next){
 const map=new Map(old.map(r=>[r.date,r]));let changed=false;
 for(const r of next){const prior=map.get(r.date),patch=Object.fromEntries(Object.entries(r).filter(([k,v])=>k==='date'||finite(v)||typeof v==='string'||typeof v==='boolean'));
 if(prior&&Object.keys(patch).every(k=>Object.is(prior[k],patch[k])))continue;
 map.set(r.date,{...prior,...patch});changed=true}
 return changed?[...map.values()].sort((a,b)=>a.date.localeCompare(b.date)):old;
}
const marketAggregateCache=new WeakMap();
function marketAggregateBars(bars,interval){let cache=marketAggregateCache.get(bars);if(!cache){cache=new Map();marketAggregateCache.set(bars,cache)}if(!cache.has(interval))cache.set(interval,aggregateBars(bars,interval));return cache.get(interval)}

function marketUpdateQuote(){const data=marketOverview[overviewMarket],last=data.live||data.bars.at(-1),prior=data.live?.reference||data.bars.at(-2)?.c,change=last&&prior?(last.c/prior-1)*100:null;marketDialog.querySelector('.market-quote').innerHTML=last?`<strong>${overviewName()} ${decimal(last.c,2)}</strong> <span class="${finite(change)?tone(change):'neutral'}">${finite(change)?signed(change):'—'}</span><small>${esc(last.date)} ${esc(last.time||'收盤')} · 指數報價可能延遲</small>`:'正在取得指數資料…'}
function marketPaintChart(){
 if(!marketDialog.open)return;marketUpdateQuote();
 const host=marketDialog.querySelector('.market-price-host'),bars=marketOverview[overviewMarket].bars;
 if(overviewChartId){tradeChartStore.delete(overviewChartId);overviewChartId=null}
 host.innerHTML=bars.length>1?priceChart(bars,overviewName(),false,'market-'+overviewMarket,overviewInterval):'<p>指數歷史載入中；若來源暫時無回應，請稍後重試。</p>';
 overviewChartId=host.querySelector('[data-trade-chart]')?.dataset.tradeChart||null;
 for(const b of marketDialog.querySelectorAll('[data-overview-market]'))b.classList.toggle('active',b.dataset.overviewMarket===overviewMarket);
 for(const b of marketDialog.querySelectorAll('[data-overview-interval]'))b.classList.toggle('active',b.dataset.overviewInterval===overviewInterval);
 marketPaintChips();
 fitMarketOverview();
}
function marketChipPoints(state,key,market=overviewMarket){
 const data=marketOverview[market],by=new Map(data.days.map(r=>[r.date,r]));
 return state.all.map((bar,i)=>{
  if(state.interval==='day')return{date:bar.date,value:by.get(bar.date)?.[key]??null};
  const first=state.all[i-1]?.date||'',dates=data.bars.filter(b=>b.date>first&&b.date<=bar.date).map(b=>b.date),rows=dates.map(d=>by.get(d)?.[key]);
  return{date:bar.date,value:rows.length&&rows.every(finite)?key==='margin'?rows.at(-1):rows.reduce((a,b)=>a+b,0):null};
 }).slice(state.start,state.start+state.count);
}
function marketQuickTotals(market){
 /* 跟券商一樣用「最近 N 個交易日」與「今年以來」累計，不受圖的範圍影響；有缺資料時直接標出來 */
 const days=(marketOverview[market]?.days||[]).filter(r=>r.date).sort((a,b)=>a.date.localeCompare(b.date)),bars=(marketOverview[market]?.bars||[]).map(b=>b.date).filter(Boolean).sort(),last=bars.at(-1)||days.at(-1)?.date;if(!last)return '';
 const by=new Map(days.map(r=>[r.date,r])),sum=(dates,k)=>{let t=0,miss=0;for(const d of dates){const v=by.get(d)?.[k];if(finite(v))t+=v;else miss++}return {t,miss}};
 const sessions=bars.filter(d=>d<=last),year=last.slice(0,4),win=[['近5日',sessions.slice(-5)],['近20日',sessions.slice(-20)],['今年',sessions.filter(d=>d.startsWith(year))]];
 const f=v=>(v>0?'+':'')+decimal(v/1e8,0)+'億';
 return '累計（外資／投信）'+win.map(([n,ds])=>{const a=sum(ds,'foreign'),b=sum(ds,'trust'),miss=Math.max(a.miss,b.miss);return `${n} ${f(a.t)}／${f(b.t)}${miss?`（缺${miss}天）`:''}`}).join(' · ')+'　外資＝外資及陸資，不含外資自營商';
}
function marketCumulativePoints(points){let sum=0,missing=0;return points.map(p=>{if(!finite(p.value)){missing++;return{date:p.date,value:null,total:sum,missing}}sum+=p.value;return{date:p.date,value:sum,total:sum,missing}})}
function marketInspectChips(state,market=state.marketKey||overviewMarket,root=state.marketChipHost||marketDialog.querySelector('.market-chip-host')){
 const i=chartClamp(state.cursor??state.count-1,0,state.count-1),x=16+(i+.5)*808/state.count;
 for(const panel of root.querySelectorAll('[data-market-chip-panel]')){
  if(panel.dataset.marketChipPanel==='flows'){const F=marketChipPoints(state,'foreign',market),T=marketChipPoints(state,'trust',market),f=F[i],t=T[i],cf=marketCumulativePoints(F)[i],ct=marketCumulativePoints(T)[i],val=panel.querySelector('[data-chip-value]'),dt=panel.querySelector('[data-chip-date]'),fmt=v=>finite(v)?(v>0?'+':'')+decimal(v/1e8,2)+'億':'—';
   val.innerHTML=`<span class="${finite(f?.value)?tone(f.value):'neutral'}">外資 ${fmt(f?.value)}</span>　<span class="${finite(t?.value)?tone(t.value):'neutral'}">投信 ${fmt(t?.value)}</span>`;
   const period=state.interval==='day'?'當日':state.interval==='week'?'當週':'當月',miss=Math.max(cf?.missing||0,ct?.missing||0);
   dt.textContent=`${f?.date||''} · ${period} · 圖上累計 外資 ${fmt(cf?.total)}／投信 ${fmt(ct?.total)}${miss?`（缺${miss}期資料，累計偏小）`:''}`;
   const line=panel.querySelector('.market-chip-cursor');line?.setAttribute('x1',x);line?.setAttribute('x2',x);continue}
  const key=panel.dataset.marketChipPanel,points=marketChipPoints(state,key,market),point=points[i],value=panel.querySelector('[data-chip-value]'),date=panel.querySelector('[data-chip-date]');
  value.textContent=finite(point?.value)?decimal(point.value/1e8,2)+'億':'—';value.className=finite(point?.value)?tone(key==='margin'?marketChipPoints(state,'marginChange',market)[i]?.value:point.value):'neutral';
  const period=state.interval==='day'?'當日':state.interval==='week'?'當週':'當月';
  const change=key==='margin'?marketChipPoints(state,'marginChange',market)[i]?.value:null;
  date.textContent=(point?.date||'')+' · '+period+(key==='margin'?'期末餘額':'合計')+(finite(point?.value)?'':' · 尚未公布／資料未齊')+(key==='margin'?' · '+period+'增減 '+(finite(change)?(change>0?'+':'')+decimal(change/1e8,2)+'億':'—'): '');
  const cumulative=panel.querySelector('[data-chip-cumulative]');if(cumulative){const item=marketCumulativePoints(points)[i];cumulative.textContent=item?`${item.missing?'已取得':'窗內'}累計 ${decimal(item.total/1e8,2)}億${item.missing?'（缺'+item.missing+'期）':''}`:'—'}
  const line=panel.querySelector('.market-chip-cursor');line?.setAttribute('x1',x);line?.setAttribute('x2',x);
 }
}
function marketMarginPlot(points,changes,selected){
 const W=900,H=160,L=16,R=824,top=24,bottom=136,zero=80,x=i=>L+(i+.5)*(R-L)/points.length;
 const values=points.map(p=>p.value).filter(finite),lo=values.length?Math.min(...values):0,hi=values.length?Math.max(...values):1,pad=(hi-lo||Math.abs(hi)*.02||1)*.1,min=Math.max(0,lo-pad),max=hi+pad,span=max-min||1,y=v=>top+(max-v)/span*(bottom-top);
 const bound=Math.max(1,...changes.map(p=>Math.abs(p.value)).filter(finite)),dy=v=>zero-v/bound*56,bw=Math.max(1,Math.min(20,808/points.length*.85));
 let path='',connected=false;points.forEach((p,i)=>{if(!finite(p.value)){connected=false;return}path+=(connected?'L':'M')+x(i).toFixed(2)+','+y(p.value).toFixed(2)+' ';connected=true});
 const ticks=[top,zero,bottom];
 return `<svg data-market-chip="margin" viewBox="0 0 ${W} ${H}" role="img" aria-label="融資：左側增減、右側餘額，單位億元，獨立刻度">${ticks.map(py=>`<line x1="16" x2="824" y1="${py}" y2="${py}" class="chart-grid" ${py===zero?'stroke-dasharray="4 4"':''}/>`).join('')}${changes.map((p,i)=>finite(p.value)?`<rect class="market-margin-change-bar" data-date="${p.date}" x="${x(i)-bw/2}" y="${Math.min(zero,dy(p.value))}" width="${bw}" height="${Math.abs(p.value)/bound*56}" fill="${p.value>=0?'var(--rise,#cf4e62)':'var(--fall,#25806d)'}" opacity=".6"/>`:'').join('')}<path class="market-margin-balance-line" d="${path}" fill="none" stroke="var(--accent,#187c7a)" stroke-width="2" vector-effect="non-scaling-stroke"/>${ticks.map((py,i)=>`<text class="market-margin-delta-tick" x="18" y="${py+4}" paint-order="stroke" stroke="var(--card)" stroke-width="4">${i===0?'+':i===2?'−':''}${i===1?'0':decimal(bound/1e8,2)}</text><text x="832" y="${py+4}">${decimal((max-i*span/2)/1e8,1)}</text>`).join('')}<line class="market-chip-cursor" x1="${x(selected)}" x2="${x(selected)}" y1="24" y2="136" stroke="var(--accent,#187c7a)" stroke-dasharray="4 4"/><text x="16" y="157">${points[0]?.date||''}</text><text x="824" y="157" text-anchor="end">${points.at(-1)?.date||''}</text></svg>`;
}
function marketPaintChips(market=overviewMarket,host=marketDialog.querySelector('.market-chip-host'),chartId=overviewChartId){
 if(touchInspection?.id===chartId&&touchInspection.active)return;
 const state=tradeChartStore.get(chartId);if(!state){host.innerHTML='';return}
 const selected=chartClamp(state.cursor??state.count-1,0,state.count-1),x=i=>16+(i+.5)*808/state.count;
 host.innerHTML=[['flows','外資／投信買賣超'],['margin','融資餘額']].map(([key,label])=>{
  if(key==='flows'){
   /* 外資、投信畫在同一張圖（跟個股一樣）：柱＝每期買賣超（共用刻度），線＝從圖上第一天起的累計 */
   const F=marketChipPoints(state,'foreign',market),T=marketChipPoints(state,'trust',market),vals=[...F,...T].map(p=>p.value).filter(finite);
   const mx=vals.length?Math.max(...vals,0):1,mn=vals.length?Math.min(...vals,0):-1,sp=mx-mn||1,yy=v=>12+(mx-v)/sp*78,z=yy(0),bw=Math.max(1,Math.min(9,808/F.length*.36));
   const bars=F.map((p,i)=>[[p,-.55,'#30b99b'],[T[i],.55,'#e0aa1a']].map(([q,off,col])=>finite(q?.value)?`<rect x="${(x(i)+off*bw-bw/2).toFixed(2)}" y="${Math.min(z,yy(q.value)).toFixed(2)}" width="${bw.toFixed(2)}" height="${Math.max(.6,Math.abs(yy(q.value)-z)).toFixed(2)}" fill="${col}" opacity=".8"/>`:'').join('')).join('');
   const cF=marketCumulativePoints(F),cT=marketCumulativePoints(T),cv=[...cF,...cT].map(p=>p.value).filter(finite),clo=Math.min(0,...cv),chi=Math.max(0,...cv),cr=chi-clo||1,cy=v=>12+(chi-v)/cr*78;
   const line=(c,col)=>{let d='',on=false;c.forEach((p,i)=>{if(!finite(p.value)){on=false;return}d+=(on?'L':'M')+x(i).toFixed(2)+','+cy(p.value).toFixed(2)+' ';on=true});return `<path d="${d}" fill="none" stroke="${col}" stroke-width="2.5" vector-effect="non-scaling-stroke"/>`};
   const period=state.interval==='day'?'每日':state.interval==='week'?'每週':'每月';
   return `<section class="market-chip-panel" data-market-chip-panel="flows"><h3>${label} <span data-chip-value></span></h3><small data-chip-date></small><small class="market-cumulative-note"><b style="color:#169e87">■ 外資</b>　<b style="color:#c48a00">■ 投信</b>　柱：${period}買賣超（左軸）· 線：從圖上第一天累計（右軸 ${decimal(clo/1e8,0)}～${decimal(chi/1e8,0)}億）</small><small class="market-cumulative-note" data-chip-quick>${marketQuickTotals(market)}</small><svg data-market-chip="flows" viewBox="0 0 900 110" role="img" aria-label="外資與投信買賣超，柱為${period}買賣超、線為累計，與指數日期對齊">${[mn,0,mx].map(v=>`<line x1="16" x2="824" y1="${yy(v)}" y2="${yy(v)}" class="chart-grid"/><text x="832" y="${yy(v)+5}">${decimal(v/1e8,0)}億</text>`).join('')}${bars}${line(cF,'#169e87')}${line(cT,'#c48a00')}<line class="market-chip-cursor" x1="${x(selected)}" x2="${x(selected)}" y1="8" y2="92" stroke="var(--accent,#187c7a)" stroke-dasharray="4 4"/><text x="16" y="107">${F[0]?.date||''}</text><text x="824" y="107" text-anchor="end">${F.at(-1)?.date||''}</text></svg></section>`;
  }
  const points=marketChipPoints(state,key,market),values=points.map(p=>p.value).filter(finite),max=values.length?Math.max(...values,0):1,min=key==='margin'&&values.length?Math.min(...values):Math.min(...values,0),span=max-min||Math.abs(max)*.01||1,y=v=>key==='margin'?8+(max-v)/span*24:12+(max-v)/span*75,zero=y(0),changePoints=key==='margin'?marketChipPoints(state,'marginChange',market):null;
  if(key==='margin')return `<section class="market-chip-panel" data-market-chip-panel="margin"><h3>${label} <span data-chip-value></span></h3><small data-chip-date></small><small class="market-margin-note">線：餘額（右軸）｜柱：增減（左軸），單位億元</small>${marketMarginPlot(points,changePoints,selected)}</section>`;
  let path='',started=false;for(let i=0;i<points.length;i++){if(!finite(points[i].value)){started=false;continue}path+=(started?'L':'M')+x(i).toFixed(2)+','+y(points[i].value).toFixed(2)+' ';started=true}
  const barWidth=Math.max(1,Math.min(key==='margin'?20:16,808/points.length*(key==='margin'?.85:.6)));
  const changeMax=key==='margin'?Math.max(...changePoints.map(p=>Math.abs(p.value)).filter(finite),1):1;
  const marks=key==='margin'?`<line x1="16" x2="824" y1="66" y2="66" class="chart-grid"/><text x="832" y="48">+${decimal(changeMax/1e8,2)}億</text><text x="832" y="70">0</text><text x="832" y="98">−${decimal(changeMax/1e8,2)}億</text><path class="market-margin-balance-line" d="${path}" fill="none" stroke="var(--accent,#187c7a)" stroke-width="2" vector-effect="non-scaling-stroke"/>${changePoints.map((p,i)=>finite(p.value)?`<rect class="market-margin-change-bar" data-date="${p.date}" x="${x(i)-barWidth/2}" y="${Math.min(66,66-p.value/changeMax*29)}" width="${barWidth}" height="${Math.abs(p.value)/changeMax*29}" fill="${p.value>=0?'var(--rise,#cf4e62)':'var(--fall,#25806d)'}"/>`:'').join('')}`:points.map((p,i)=>finite(p.value)?`<rect x="${x(i)-barWidth/2}" y="${Math.min(y(p.value),zero)}" width="${barWidth}" height="${Math.max(1,Math.abs(y(p.value)-zero))}" fill="${p.value>=0?'var(--rise,#cf4e62)':'var(--fall,#25806d)'}"/>`:'').join('');
  let cumulativeLine='',legend='';if(key!=='margin'){
   const cumulative=marketCumulativePoints(points),known=cumulative.map(p=>p.value).filter(finite),lo=Math.min(0,...known),hi=Math.max(0,...known),range=hi-lo||1;let d='',connected=false;
   for(let i=0;i<cumulative.length;i++){const value=cumulative[i].value;if(!finite(value)){connected=false;continue}d+=(connected?'L':'M')+x(i).toFixed(2)+','+(12+(hi-value)/range*75).toFixed(2)+' ';connected=true}
   cumulativeLine=`<path class="market-cumulative-line" d="${d}" fill="none" stroke="${key==='foreign'?'#30b99b':'#dba513'}" stroke-width="2.5" vector-effect="non-scaling-stroke"/>`;
   legend=`<small class="market-cumulative-note"><span data-chip-cumulative></span> · 線：累計，獨立刻度 ${decimal(lo/1e8,1)}～${decimal(hi/1e8,1)}億</small>`;
  }
  return `<section class="market-chip-panel" data-market-chip-panel="${key}"><h3>${label} <span data-chip-value></span></h3><small data-chip-date></small>${key==='margin'?'<small class="market-margin-note">上：融資餘額線 · 下：增減柱（依日／週／月，獨立刻度）</small>':legend}<svg data-market-chip="${key}" viewBox="0 0 900 110" role="img" aria-label="${label}，${key==='margin'?'線為餘額、柱為每日增減，紅增綠減':'柱為買賣超、線為已取得資料累計'}，與指數日期對齊">${[min,max].map(v=>`<line x1="16" x2="824" y1="${y(v)}" y2="${y(v)}" class="chart-grid"/><text x="832" y="${y(v)+5}">${decimal(v/1e8,1)}億</text>`).join('')}${marks}${cumulativeLine}<line class="market-chip-cursor" x1="${x(selected)}" x2="${x(selected)}" y1="8" y2="92" stroke="var(--accent,#187c7a)" stroke-dasharray="4 4"/><text x="16" y="107">${points[0]?.date||''}</text><text x="824" y="107" text-anchor="end">${points.at(-1)?.date||''}</text></svg></section>`;
 }).join('');
 state.marketKey=market;state.marketChipHost=host;marketInspectChips(state,market,host);if(typeof sizeMobilePlotText==='function')sizeMobilePlotText();
}
// 大盤 K 線縮放／拖動時連續重畫：下方外資投信、融資圖停手 0.15 秒後再一次重畫（每格都重建很慢）
let marketChipsPrevAt=0,marketChipsTimer=0;
const marketOriginalChartRender=renderTradeChart;renderTradeChart=function(id){marketOriginalChartRender(id);if(id!==overviewChartId||!marketDialog.open)return;const now=performance.now(),busy=now-marketChipsPrevAt<150;marketChipsPrevAt=now;clearTimeout(marketChipsTimer);if(busy)marketChipsTimer=setTimeout(()=>{if(marketDialog.open)marketPaintChips()},150);else marketPaintChips()};
// 大盤的量一律用「成交金額」（元，交易所官方）；來源只有股數時不拿來畫，避免和新聞講的幾千億對不上
const marketTurnover={};
function marketMoneyBar({v,a,...bar}){return finite(a)&&a>0?{...bar,v:a,vEst:0,vLive:false}:bar}
function marketAttachTurnover(market){const t=marketTurnover[market],data=marketOverview[market],b=t&&data.bars.find(x=>x.date===t.date);if(b&&(!finite(b.v)||b.vLive))data.bars=marketMergeRows(data.bars,[{date:t.date,v:t.v,vEst:t.est,vLive:true}])}
// 每日官方檔還沒更新前，先用首頁卡片同一份成交值；盤中 v＝目前累計、vEst＝預估全日（量比與均量用它，才不會早上全都變「量縮」）
function marketSetTurnover(d){for(const [m,r]of Object.entries(d?.rows||{}))if(marketOverview[m]&&r.turnover?.value>0){marketTurnover[m]={date:d.date,v:r.turnover.value*1e6,est:!r.turnover.closed&&r.turnover.est>0?r.turnover.est*1e6:0};marketApplyBars(m,[])}}
function marketApplyBars(market,bars){const data=marketOverview[market];data.bars=marketMergeRows(data.bars,bars.map(marketMoneyBar));if(data.live?.date<data.bars.at(-1)?.date)delete data.live;if(data.live)data.bars=marketMergeRows(data.bars,[data.live]);marketAttachTurnover(market);if(!marketDialog.open||market!==overviewMarket||typeof benchmarkSelection!=='undefined'&&(benchmarkSelection!=='TW'||matchMedia('(min-width:1101px)').matches))return;const state=tradeChartStore.get(overviewChartId);if(!state){marketPaintChart();return}if(state.pointers.size||(touchInspection?.id===overviewChartId&&touchInspection.active))return;const right=state.start+state.count>=state.all.length,oldDate=state.all[state.start]?.date;const next=marketAggregateBars(data.bars,overviewInterval);if(state.all===next){marketUpdateQuote();return}state.all=next;if(right)state.start=Math.max(0,state.all.length-state.count);else{const i=state.all.findIndex(b=>b.date===oldDate);if(i>=0)state.start=i}marketUpdateQuote();scheduleTradeChart(overviewChartId)}
async function refreshMarketLive(force=false){if(document.hidden||overviewBusy||Date.now()-overviewLiveAttempt<(force?4500:29000))return;overviewBusy=true;overviewLiveAttempt=Date.now();try{const r=await fetch('/api/market-live',{cache:'no-store',signal:AbortSignal.timeout(10000)});if(!r.ok)return;const d=await r.json();for(const [m,bar]of Object.entries(d.rows||{})){if(!marketOverview[m]||!finite(bar.c)||bar.date<(marketOverview[m].bars.at(-1)?.date||''))continue;if(marketOverview[m].live?.date===bar.date&&marketOverview[m].live.time>bar.time)continue;marketOverview[m].live={...bar,partial:bar.time<'13:30:00'};marketApplyBars(m,[marketOverview[m].live])}}catch{}finally{overviewBusy=false}}
function recentTaipeiSessions(count=5){
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
 const start=new Date(today+'T00:00:00Z'),dates=[];
 // Today's market-wide margin is a post-close report. Missing reports retry later.
 for(let back=clock>='15:30'?0:1;dates.length<count&&back<12;back++){
  const day=new Date(start.getTime()-back*86400000),weekday=day.getUTCDay();
  if(weekday!==0&&weekday!==6)dates.push(day.toISOString().slice(0,10));
 }
 return dates;
}
function marketRefreshDates(market,count=5){
 const bars=marketOverview[market].bars.slice(-count).map(b=>b.date);
 return [...new Set([...bars,...recentTaipeiSessions(count)])].sort().slice(-count);
}
function refreshPublishedMarketDays(){
 if(document.hidden)return;
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 if(recentTaipeiSessions(1)[0]!==today)return;
 for(const market of ['TWSE','TPEX'])refreshMarketDays(market,marketRefreshDates(market,3));
}
async function refreshMarketDays(market,dates){let next=0;const todo=dates.filter(date=>!marketDayPending.has(market+date)&&Date.now()-(marketDayAttempts.get(market+date)||0)>30000);await Promise.all(Array.from({length:Math.min(3,todo.length)},async()=>{while(next<todo.length){const date=todo[next++],key=market+date;marketDayPending.add(key);marketDayAttempts.set(key,Date.now());try{const r=await fetch(`/api/market-day?market=${market}&date=${date}`,{cache:'no-store',signal:AbortSignal.timeout(16000)});if(r.ok){const d=await r.json();if(d.row?.date===date){marketOverview[market].days=marketMergeRows(marketOverview[market].days,[d.row]);if(marketDialog.open&&overviewMarket===market)marketPaintChips()}}}catch{}finally{marketDayPending.delete(key)}}}))}
async function openMarketOverview(){if(!marketDialog.open)marketDialog.showModal();marketPaintChart();refreshMarketLive(true);const market=overviewMarket;refreshMarketDays(market,marketRefreshDates(market));try{const r=await fetch('/api/market-index?market='+market,{signal:AbortSignal.timeout(24000)});if(r.ok){const d=await r.json();marketApplyBars(market,d.bars||[])}}catch{}await refreshMarketDays(market,marketRefreshDates(market))}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-market-open'))openMarketOverview();else if(b.hasAttribute('data-market-close'))marketDialog.close();else if(b.dataset.overviewMarket){overviewMarket=b.dataset.overviewMarket;marketPaintChart();openMarketOverview()}else if(b.dataset.overviewInterval){overviewInterval=b.dataset.overviewInterval;marketPaintChart()}else if(b.hasAttribute('data-market-more')){const market=overviewMarket,have=new Set(marketOverview[market].days.filter(r=>['foreign','trust','margin'].every(k=>finite(r[k]))).map(r=>r.date)),dates=marketOverview[market].bars.map(r=>r.date).filter(d=>!have.has(d)).slice(-20);b.disabled=true;marketDialog.querySelector('.market-load-status').textContent='補抓中…';refreshMarketDays(market,dates).finally(()=>{b.disabled=false;marketDialog.querySelector('.market-load-status').textContent='本次查詢完成；來源未回傳的日期保留空白'})}});
marketDialog.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||e.buttons)return;const svg=e.target.closest('.market-chart,.volume-chart,[data-market-chip]');if(!svg||svg.closest('.market-compare,.global-market-detail')||!tradeChartStore.has(overviewChartId))return;tradeChartElement(overviewChartId)?.classList.add('inspecting');updateInspection({id:overviewChartId,x:e.clientX,y:e.clientY,chip:svg.matches('.market-chart')?null:svg})});
setInterval(()=>{if(marketDialog.open&&!document.hidden){const m=overviewMarket;refreshMarketDays(m,marketRefreshDates(m,3))}},30000);
setInterval(refreshPublishedMarketDays,300000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshMarketLive(true);refreshPublishedMarketDays()}});
refreshMarketLive();
fetch('/market-overview-snapshot.json').then(r=>r.ok?r.json():null).then(d=>{if(!d)return;for(const m of ['TWSE','TPEX']){marketOverview[m].days=marketMergeRows(d[m]?.days||[],marketOverview[m].days);marketApplyBars(m,(d[m]?.bars||[]).filter(b=>!marketOverview[m].bars.some(old=>old.date===b.date)))}if(marketDialog.open)marketPaintChips();refreshPublishedMarketDays()}).catch(()=>{});
/* 成交量圖補上與K線、籌碼圖同一位置的直虛線（游標日期） */
(()=>{const base=marketInspectChips;marketInspectChips=function(state,market,root){const out=base.apply(this,arguments);try{const host=root||state?.marketChipHost||marketDialog.querySelector('.market-chip-host');let el=host;while(el&&el!==document.body&&!el.querySelector('svg.volume-chart'))el=el.parentElement;const vol=el?.querySelector?.('svg.volume-chart');if(vol&&state?.count){const i=chartClamp(state.cursor??state.count-1,0,state.count-1),x=16+(i+.5)*808/state.count,h=Number((vol.getAttribute('viewBox')||'0 0 900 92').split(/\s+/)[3])||92;let line=vol.querySelector('.volume-cursor-vline');if(!line){line=document.createElementNS('http://www.w3.org/2000/svg','line');line.setAttribute('class','volume-cursor-vline');line.setAttribute('stroke','currentColor');line.setAttribute('stroke-dasharray','3 3');line.setAttribute('opacity','.5');line.setAttribute('y1','0');vol.append(line)}line.setAttribute('y2',String(h));line.setAttribute('x1',x);line.setAttribute('x2',x)}}catch{}return out}})();
