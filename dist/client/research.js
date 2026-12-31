/* Research workspace: all metrics derive from source observations, no demo quotes. */
const fundamentals={},fundPending=new Set(),flowDays=(()=>{try{return JSON.parse(document.getElementById('rankingBootstrap')?.textContent||'{}').days||{}}catch{return {}}})(),intradayVolume=readSavedMarket('live');let chartMarket='TW',flowMode='pressure',chartPeriod=60,stockInterval='day',modelCleanup=null,modelGeneration=0,flowBusy=false,panelKey=null;
try{const saved={...JSON.parse(localStorage.getItem('atlas-finance-cache-v5')||'{}'),...readSavedMarket('finance')};for(const [symbol,value]of Object.entries(saved))if(value&&typeof value==='object')fundamentals[symbol]={...value,_attemptAt:0,status:'partial'}}catch{}
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const decimal=(v,n=1)=>finite(v)?v.toLocaleString('zh-TW',{maximumFractionDigits:n,minimumFractionDigits:n}):'—';
const ratio=(a,b)=>finite(a)&&finite(b)&&b!==0?a/b*100:null;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const compactMoney=(v,c='')=>finite(v)?`${c} ${decimal(v/1e8,2)} 億`:'—';
const avgLast=(a,n)=>a.length>=n&&a.slice(-n).every(finite)?a.slice(-n).reduce((s,v)=>s+v,0)/n:null;
const fval=(co,key)=>fundamentals[co.yahoo]?.values?.[key]?.reportedValue?.raw??null;
function margin(co,key){const f=fundamentals[co.yahoo],r=f?.values?.TotalRevenue,v=f?.values?.[key];return r&&v&&r.asOfDate===v.asOfDate&&r.currencyCode===v.currencyCode?ratio(v.reportedValue.raw,r.reportedValue.raw):null}
function valuationEps(co){
 const f=fundamentals[co.yahoo]||{},rows=(f.quarterly?.DilutedEPS||[]).filter(r=>finite(r.value)).slice().sort((a,b)=>a.date.localeCompare(b.date)),last=rows.at(-1),reported=f.values?.DilutedEPS,latest=[f.latestReportDate,f.publishedReport?.date,last?.date].filter(Boolean).sort().at(-1);
 if(last&&last.date===latest&&rows.length>=4){const four=rows.slice(-4),currency=four[0].currency,continuous=four.every((r,i)=>r.currency===currency&&(!i||(Date.parse(r.date)-Date.parse(four[i-1].date))/86400000>=60&&(Date.parse(r.date)-Date.parse(four[i-1].date))/86400000<=120));if(continuous)return {value:four.reduce((a,r)=>a+r.value,0),date:last.date,currency,basis:'最近四季稀釋EPS合計'};}
 if(reported?.asOfDate>=latest&&finite(reported?.reportedValue?.raw))return {value:reported.reportedValue.raw,date:reported.asOfDate,currency:reported.currencyCode,basis:'來源TTM稀釋EPS'};
 return {value:null,date:reported?.asOfDate||null,currency:reported?.currencyCode,basis:'最新四季EPS待補齊'};
}
function peRatio(co){const e=valuationEps(co),q=quoteFor(co),price=typeof liveMetric==='function'?liveMetric(co,q).price:q?.price;return finite(e.value)&&e.value>0&&q&&e.currency===q.currency?price/e.value:null}
function technical(co){return technicalDetail(co).score}
// A selected-stock refresh must not discard valid history or replace a newer quote.
function mergeQuoteObservation(symbol,incoming){
 const prior=quotes[symbol]=tradingQuoteOnly(symbol,quotes[symbol]);incoming=tradingQuoteOnly(symbol,incoming);if(!incoming)return prior;
 // Quote freshness and historical coverage are independent. An older snapshot
 // can fill a missing session without rolling back the latest price.
 const older=prior&&((incoming.date||'')<(prior.date||'')||incoming.date===prior.date&&(incoming.asOf||0)<(prior.asOf||0));
 const latest=older?prior:incoming,byDate=new Map();
 // 證交所／櫃買官方日資料（伺服器標 official）一旦有，就不再被即時或 Yahoo 的同日數字蓋掉。
 for(const q of older?[incoming,prior]:[prior,incoming])for(const bar of q?.bars||[])if(bar.date&&finite(bar.c)&&bar.c>0){const cur=byDate.get(bar.date);if(cur?.official&&!bar.official)continue;byDate.set(bar.date,bar)}
 const bars=[...byDate.values()].sort((a,b)=>a.date.localeCompare(b.date));
 if(older&&bars.length===prior.bars?.length&&bars.every((bar,i)=>bar===prior.bars[i]))return prior;
 const next={...latest,bars,series:bars.slice(-90).map(b=>b.c)};
 if(!finite(next.rvol)){const mean=avgLast(bars.slice(0,-1).map(b=>b.v),20);next.rvol=mean>0&&finite(bars.at(-1)?.v)?bars.at(-1).v/mean:null}
 quotes[symbol]=next;if(typeof scheduleMarketCheckpoint==='function')scheduleMarketCheckpoint();return next;
}
// Merge actual session observations immediately; unknown OHLC stays unknown.
function mergeIntradayCandle(symbol,row){
 if(!row||row.currentVolume===0||row.status==='no_trade'||row.status==='preopen'||row.preopen||!/^\d{4}-\d{2}-\d{2}$/.test(row.sessionDate)||!finite(row.price)||row.price<=0)return false;
 const q=quotes[symbol],date=row.sessionDate;if(q&&(date<q.date||date===q.date&&(row.asOf||0)<(q.asOf||0)))return false;
 const old=q?.bars?.find(b=>b.date===date),positive=v=>finite(v)&&v>0;if(old?.official)return false;
 const bar={date,t:row.asOf,o:positive(row.sessionOpen)?row.sessionOpen:old?.o??null,h:positive(row.sessionHigh)?row.sessionHigh:old?.h??null,l:positive(row.sessionLow)?row.sessionLow:old?.l??null,c:row.price,v:finite(row.currentVolume)?row.currentVolume:old?.v??null,referencePrice:row.previousClose??row.referencePrice??old?.referencePrice??null,partial:row.status!=='closed',source:row.source};
 if(positive(bar.h))bar.h=Math.max(bar.h,bar.c);if(positive(bar.l))bar.l=Math.min(bar.l,bar.c);
 mergeQuoteObservation(symbol,{...q,symbol,currency:q?.currency||'TWD',date,asOf:row.asOf,price:row.price,r1:row.changePct??null,rvol:row.relativeVolume??null,partial:bar.partial,bars:[bar]});return true;
}
function mergeQuoteObservations(data){for(const [symbol,q]of Object.entries(data||{}))mergeQuoteObservation(symbol,q)}
const technicalDetailCache=new Map();
function technicalDetail(co){const q=quoteFor(co),live=(typeof marketRankingQuotes==='object'?marketRankingQuotes[co.yahoo]:null)||intradayVolume[co.yahoo],bars=q?.bars,last=bars?.at(-1),signature=[q?.date,live?.sessionDate,q?.price,q?.rvol,bars?.length,last?.c,last?.h,last?.v,live?.status,live?.price,live?.relativeVolume].join('|'),cached=technicalDetailCache.get(co.yahoo);if(cached&&cached.q===q&&cached.bars===bars&&cached.signature===signature)return cached.detail;const detail=technicalQuoteDetail(q,live);technicalDetailCache.set(co.yahoo,{q,bars,signature,detail});return detail}
function lastTradingDate(bars){return bars.at(-1)?.date||''}
function technicalQuoteDetail(q,live){const bars=q?.bars||[],a=bars.map(b=>b.c),useLive=['open','closed','stale'].includes(live?.status)&&live.currentVolume!==0&&finite(live.price)&&live.sessionDate>=(q?.date||''),price=useLive?live.price:q?.price;let rv=useLive?live.relativeVolume:q?.rvol;
 if(!finite(rv)&&bars.length>=21){const avgVol=list=>{const v=list.map(b=>b.v).filter(x=>finite(x)&&x>0);return v.length>=10?v.reduce((s,x)=>s+x,0)/v.length:null};if(useLive&&finite(live.currentVolume)&&live.currentVolume>0){const base=avgVol(bars.filter(b=>b.date<live.sessionDate).slice(-20));if(base)rv=live.currentVolume/base}else{const base=avgVol(bars.slice(-21,-1)),last=bars.at(-1)?.v;if(base&&finite(last))rv=last/base}}
 if(!finite(price)||a.length<65||!finite(rv))return{score:null,reason:'需要65根K線及量比'};const newSession=useLive&&live.sessionDate&&lastTradingDate(bars)<live.sessionDate;if(newSession)a.push(price);else a[a.length-1]=price;
 const ma=n=>avgLast(a,n),m5=ma(5),m20=ma(20),m60=ma(60),p20=avgLast(a.slice(0,-5),20),p60=avgLast(a.slice(0,-5),60),clamp=v=>Math.max(0,Math.min(1,v)),r5=price/a[a.length-6]-1,r20=price/a[a.length-21]-1,previous=a[a.length-2],high=Math.max(...(newSession?bars.slice(-20):bars.slice(-21,-1)).map(b=>b.h).filter(finite));
 if(![m5,m20,m60,p20,p60,high,r5,r20,previous].every(finite)||[m5,m20,m60,p20,p60,high,previous].some(v=>v<=0))return{score:null,reason:'均線資料不足'};
 const rows=[
  ['價格／5MA',10,10*clamp((price/m5-1+.01)/.02),`乖離 ${((price/m5-1)*100).toFixed(2)}%；−1%至＋1%漸進計分`],
  ['5MA／20MA',10,10*clamp((m5/m20-1+.015)/.03),`乖離 ${((m5/m20-1)*100).toFixed(2)}%；−1.5%至＋1.5%漸進計分`],
  ['20MA／60MA',10,10*clamp((m20/m60-1+.02)/.04),`乖離 ${((m20/m60-1)*100).toFixed(2)}%；−2%至＋2%漸進計分`],
  ['20MA上升斜率',10,10*clamp((m20/p20-1)/.03),`近5日 ${(100*(m20/p20-1)).toFixed(2)}%；3%滿分`],
  ['60MA上升斜率',10,10*clamp((m60/p60-1)/.015),`近5日 ${(100*(m60/p60-1)).toFixed(2)}%；1.5%滿分`],
  ['5日價格動能',10,10*clamp(r5/.06),`近5日 ${(r5*100).toFixed(2)}%；6%滿分`],
  ['20日價格動能',10,10*clamp(r20/.15),`近20日 ${(r20*100).toFixed(2)}%；15%滿分`],
  ['20日箱頂接近度',10,10*clamp((price/high-.9)/.1),`箱頂 ${high.toFixed(2)}；相距 ${(100*(price/high-1)).toFixed(2)}%`],
  ['收盤突破箱頂',5,price>high?5:0,price>high?'高於前20日最高價':'尚未高於前20日最高價'],
  ['量能參與',10,(rv<.8?10*clamp((rv-.4)/.4):rv<=2?10:rv<=4?10-7.5*(rv-2)/2:Math.max(-5,2.5-7.5*(rv-4)/4)),`量比 ${rv.toFixed(2)}×；0.8至2倍滿分，2倍以上遞減，4倍以上爆量扣分（最多−5）`],
  ['上漲量能確認',5,(price>previous&&rv>=1&&rv<=3?5:0),`相對前收 ${(100*(price/previous-1)).toFixed(2)}%；上漲且量比1至3倍得分`]
 ].map(([name,max,value,evidence])=>({name,max,value,evidence})),parts=Object.fromEntries(rows.map(r=>[r.name,r.value])),raw=rows.reduce((s,r)=>s+r.value,0),weak=price<m60;
 return{score:Math.round(Math.max(0,Math.min(weak?25:100,raw))*10)/10,raw:Math.round(raw*10)/10,parts,rows,weak,date:useLive?live.sessionDate:q?.date,reason:weak?'跌破60MA：技術最高25分，排除進攻':'11項細分技術規則；不等同買進訊號'};}
function quality(co){return basicFinancialPoint(fundamentals[co.yahoo])?.score??null}
function scoreCard(co){return typeof companyReportScore==='function'?companyReportScore(co):''}
function moving(bars,n,key='c'){let sum=0,missing=0;return bars.map((b,i)=>{if(finite(b[key]))sum+=b[key];else missing++;if(i>=n){const old=bars[i-n][key];if(finite(old))sum-=old;else missing--}return i>=n-1&&missing===0?sum/n:null})}
let chartMAPeriods=[5,10,20,60,120];
try{const a=JSON.parse(localStorage.getItem('atlas-ma-periods-v1'));if(Array.isArray(a))chartMAPeriods=[...new Set(a.filter(n=>Number.isInteger(n)&&n>=1&&n<=500))].sort((a,b)=>a-b)}catch{}
function chartMAColor(n){return ({5:'#edaa45',10:'#43b5c9',20:'#b89d34',60:'#9580df',120:'#e56f9d',240:'#6fb589'})[n]||['#edaa45','#43b5c9','#9580df','#e56f9d'][n%4]}
let marketPeriods=[5,10,20,60,120];
try{const p=JSON.parse(localStorage.getItem('atlas-market-ma'));if(Array.isArray(p)&&p.every(n=>Number.isInteger(n)&&n>=1&&n<=500))marketPeriods=p}catch{}
function periodsForChart(state){return /^(market-|benchmark-)/.test(state.viewportKey)?marketPeriods:chartMAPeriods}
function selectedMoving(state){return periodsForChart(state).map(n=>({n,color:chartMAColor(n),values:moving(state.all,n).slice(state.start,state.start+state.count)}))}
function aggregateBars(input,interval){if(interval==='day')return input;const groups=new Map();for(const bar of input){const dt=new Date(`${bar.date}T00:00:00Z`);if(!Number.isFinite(dt.getTime()))continue;let key;if(interval==='week'){const day=(dt.getUTCDay()+6)%7;dt.setUTCDate(dt.getUTCDate()-day);key=dt.toISOString().slice(0,10)}else key=bar.date.slice(0,7);let g=groups.get(key);if(!g){g={date:bar.date,o:bar.o,h:bar.h,l:bar.l,c:bar.c,v:finite(bar.v)?bar.v:null,_volumeComplete:finite(bar.v)};groups.set(key,g)}else{g.date=bar.date;if(finite(bar.h))g.h=finite(g.h)?Math.max(g.h,bar.h):bar.h;if(finite(bar.l))g.l=finite(g.l)?Math.min(g.l,bar.l):bar.l;g.c=bar.c;if(finite(g.v)&&finite(bar.v))g.v+=bar.v;else{g.v=null;g._volumeComplete=false}}}return [...groups.values()].map(({_volumeComplete,...bar})=>bar)}
const tradeChartStore=new Map(),tradePointerOwners=new Map(),tradeViewportStore=new Map();let tradeChartSeq=0;
const chartClamp=(v,min,max)=>Math.max(min,Math.min(max,v));
let sharedPriceRange=null;
try{const p=JSON.parse(localStorage.getItem('atlas-price-range-v1'));if(p&&(['year','ytd'].includes(p.mode)||p.mode==='days'&&Number.isFinite(p.days)&&p.days>0))sharedPriceRange=p}catch{}
function applySharedPriceRange(state){
 const p=sharedPriceRange;if(!p||!state.all.length)return;
 let range;if(p.mode==='ytd')range=yearToDateRange(state.all);
 else{const end=new Date(state.all.at(-1).date+'T00:00:00Z'),start=new Date(end);if(p.mode==='year')start.setUTCFullYear(start.getUTCFullYear()-1);else start.setUTCDate(start.getUTCDate()-p.days);const first=state.all.findIndex(b=>b.date>=start.toISOString().slice(0,10));range={start:Math.max(0,first),count:state.all.length-Math.max(0,first)}}
 if(range)Object.assign(state,range,{cursor:range.count-1,yearToDate:p.mode==='ytd'});
}
function rememberPriceRange(state,mode='days'){
 const bars=state.all.slice(state.start,state.start+state.count);if(!bars.length)return;
 sharedPriceRange=mode==='days'?{mode,days:Math.max(1,Math.round((Date.parse(bars.at(-1).date)-Date.parse(bars[0].date))/86400000))}:{mode};
 try{localStorage.setItem('atlas-price-range-v1',JSON.stringify(sharedPriceRange))}catch{}
 tradeViewportStore.clear();
 for(const [id,other]of tradeChartStore)if(other!==state){applySharedPriceRange(other);scheduleTradeChart(id)}
}
function showOneYear(id){const state=tradeChartStore.get(id);if(!state)return;rememberPriceRange(state,'year');applySharedPriceRange(state);scheduleTradeChart(id)}
function cursorPriceLabel(v){return finite(v)?String(Number(v.toFixed(2))):'—'}
function compactVolumeCursor(v,state){if(state&&chartVolumeIsMoney(state)&&v>=1e8)return decimal(v/1e8,0)+'億';return v>=1e8?decimal(v/1e8,1)+'億':v>=1e4?decimal(v/1e4,0)+'萬':decimal(v,0)}
function compactChartVolume(v){return v>=1e8?decimal(v/1e8,1)+'億':v>=1e4?decimal(v/1e4,1)+'萬':decimal(v,0)}
// 大盤圖的量是成交金額（元），個股與海外指數是成交股數
function chartVolumeIsMoney(state){return /^market-/.test(state?.viewportKey||'')}
function chartVolumeTitle(state,v,bar){const ok=finite(v)&&v>0;return chartVolumeIsMoney(state)?'成交金額 '+(ok?decimal(v/1e8,0)+' 億':'—')+(ok&&bar?.vEst>0?`（盤中，預估全日 ${decimal(bar.vEst/1e8,0)} 億）`:''):'成交量 '+(ok?decimal(v,0)+' 股':'—')}
function chartVolumeAverage(state,v){return chartVolumeIsMoney(state)?finite(v)?decimal(v/1e8,0)+' 億':'—':decimal(v,0)}
function volumeActivity(value){return !finite(value)?'—':value===0?'無成交':value>=3?'爆大量':value>=2?'明顯量增':value>=1.3?'量增':value<=.3?'極致量縮':value<.8?'量縮':'量平'}
function chartVolumeColor(state,index){
 const bar=state.all[index],previous=finite(bar?.referencePrice)?bar.referencePrice:state.all[index-1]?.c;
 if(!finite(bar?.c)||!finite(previous))return 'var(--muted)';
 return bar.c>previous?'var(--rise)':bar.c<previous?'var(--fall)':'var(--muted)';
}
function chartVolumeActivity(state,index){
 const co=typeof analysisCompany==='function'?analysisCompany():null,bar=state.all[index],latest=index===state.all.length-1&&state.interval==='day'&&!state.isComposite;
 if(latest&&co&&typeof liveMetric==='function'){const q=quoteFor(co);if(bar?.date===q?.bars?.at(-1)?.date){const live=liveMetric(co,q);return {ratio:live.volume,label:volumeActivity(live.volume),basis:live.label+'；與排行榜使用相同量比'}}}
 const previous=state.all.slice(Math.max(0,index-20),index),valid=previous.filter(b=>finite(b.v)),base=valid.length===20?valid.reduce((n,b)=>n+b.v,0)/20:null,now=bar?.vEst>0?bar.vEst:bar?.v,ratio=finite(now)&&base>0?now/base:null;
 return {ratio,label:volumeActivity(ratio),basis:'此根成交量 ÷ 前20根平均成交量（不含此根）；歷史日／週／月依目前K線週期。'};
}
function tradeChartInner(state){
 const total=state.all.length,count=chartClamp(Math.round(state.count),Math.min(state.yearToDate?1:12,total),total),start=chartClamp(Math.round(state.start),0,Math.max(0,total-count)),bars=state.all.slice(start,start+count);
 if(bars.length<2)return '<div class="chart-empty">等待完整日期與價格資料，暫不繪製走勢。</div>';
 state.count=count;state.start=start;const ma5=moving(state.all,5).slice(start,start+count),ma10=moving(state.all,10).slice(start,start+count),ma20=moving(state.all,20).slice(start,start+count),ma60=moving(state.all,60).slice(start,start+count),ma120=moving(state.all,120).slice(start,start+count),W=900,H=300,L=16,R=76,T=16,B=44,w=W-L-R,h=H-T-B;
 const selectedMA=selectedMoving(state),vals=bars.flatMap(b=>state.isComposite?[b.c]:[b.o,b.h,b.l,b.c]).concat(...selectedMA.map(s=>s.values),state.overlayValues||[]).filter(finite),lo=Math.min(...vals),hi=Math.max(...vals),pad=(hi-lo||Math.abs(hi)*.01||1)*.1,min=lo-pad,max=hi+pad,x=i=>L+(i+.5)*w/bars.length,y=v=>T+(max-v)/(max-min)*h;
 state.plotGeometry={min,max,x,y,maxVolume:Math.max(...bars.map(b=>b.v).filter(finite),1)};
 const path=arr=>{let begun=false;return arr.map((v,i)=>{if(!finite(v)){begun=false;return''}const d=`${begun?'L':'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;begun=true;return d}).join(' ')};
 const grid=Array.from({length:5},(_,i)=>{const v=min+(max-min)*i/4;return `<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" class="chart-grid"/><text class="price-axis-value" x="${W-R+10}" y="${y(v)+4}">${decimal(v)}</text>`}).join('');
 const candleWidth=chartClamp(w/bars.length*.62,2,18),marks=state.isComposite?`<path d="${path(bars.map(b=>b.c))}" class="index-line"/>`:bars.map((bar,i)=>{if(![bar.o,bar.h,bar.l,bar.c].every(finite))return finite(bar.c)?`<circle cx="${x(i)}" cy="${y(bar.c)}" r="3" fill="var(--accent)"><title>${bar.date} 最新成交價；開高低尚未取得</title></circle>`:'';const col=bar.c>=bar.o?'var(--rise)':'var(--fall)';return `<g><line x1="${x(i)}" x2="${x(i)}" y1="${y(bar.h)}" y2="${y(bar.l)}" stroke="${col}"/><rect x="${x(i)-candleWidth/2}" y="${Math.min(y(bar.o),y(bar.c))}" width="${candleWidth}" height="${Math.max(1,Math.abs(y(bar.o)-y(bar.c)))}" fill="${col}"/></g>`}).join('');
 const dateIndexes=[...new Set([0,Math.floor((bars.length-1)/3),Math.floor((bars.length-1)*2/3),bars.length-1])],dates=dateIndexes.map(i=>`<text x="${x(i)}" y="${H-14}" text-anchor="${i===0?'start':i===bars.length-1?'end':'middle'}">${bars[i].date.slice(5)}</text>`).join('');
 const cursor=chartClamp(Number.isFinite(state.cursor)?state.cursor:bars.length-1,0,bars.length-1),focus=bars[cursor],previousClose=finite(focus.referencePrice)?focus.referencePrice:state.all[start+cursor-1]?.c,change=finite(previousClose)?focus.c-previousClose:null,changePct=finite(previousClose)&&previousClose!==0?change/previousClose*100:null,crossY=y(focus.c),cross=`<g class="trade-crosshair"><line x1="${x(cursor)}" x2="${x(cursor)}" y1="${T}" y2="${H-B}"/><line x1="${L}" x2="${W-R}" y1="${crossY}" y2="${crossY}"/><circle cx="${x(cursor)}" cy="${crossY}" r="4"/><rect class="cursor-price-badge" x="${W-R+2}" y="${crossY-11}" width="70" height="22" rx="4"/><text class="cursor-price-text" x="${W-R+37}" y="${crossY+4}" text-anchor="middle">${cursorPriceLabel(focus.c)}</text></g>`,highIndex=state.isComposite?0:bars.reduce((best,b,i)=>finite(b.h)&&b.h>bars[best].h?i:best,0),lowIndex=state.isComposite?0:bars.reduce((best,b,i)=>finite(b.l)&&b.l<bars[best].l?i:best,0),extremes=state.isComposite?'':`<g class="price-extremes"><line x1="${x(highIndex)}" x2="${Math.min(W-R-48,x(highIndex)+38)}" y1="${y(bars[highIndex].h)}" y2="${y(bars[highIndex].h)}"/><text x="${Math.min(W-R-45,x(highIndex)+41)}" y="${y(bars[highIndex].h)+4}">${decimal(bars[highIndex].h,2)}</text><line x1="${x(lowIndex)}" x2="${Math.min(W-R-48,x(lowIndex)+38)}" y1="${y(bars[lowIndex].l)}" y2="${y(bars[lowIndex].l)}"/><text x="${Math.min(W-R-45,x(lowIndex)+41)}" y="${y(bars[lowIndex].l)+4}">${decimal(bars[lowIndex].l,2)}</text></g>`;
 const maxVolume=Math.max(...bars.map(bar=>bar.v).filter(finite),1),volAll=state.all.at(-1)?.vEst>0?[...state.all.slice(0,-1),{...state.all.at(-1),v:state.all.at(-1).vEst}]:state.all,vma5=moving(volAll,5,'v').slice(start,start+count),vma10=moving(volAll,10,'v').slice(start,start+count),vy=v=>78-v/maxVolume*66,vpath=arr=>{let begun=false;return arr.map((v,i)=>{if(!finite(v)){begun=false;return''}const d=`${begun?'L':'M'}${x(i).toFixed(1)},${vy(v).toFixed(1)}`;begun=true;return d}).join(' ')},activity=chartVolumeActivity(state,start+cursor),volume=state.isComposite?'':`<div class="volume-head"><b>${chartVolumeTitle(state,focus.v,focus)}</b><span class="vma5">量MA5 ${chartVolumeAverage(state,vma5[cursor])}</span><span class="vma10">量MA10 ${chartVolumeAverage(state,vma10[cursor])}</span><span class="volume-activity" title="${activity.basis}">${focus.date} · 量比 ${activity.ratio==null?'—':decimal(activity.ratio,2)+'×'} · ${activity.label}</span></div><svg class="volume-chart" viewBox="0 0 900 92" role="img" aria-label="成交量；收盤較前期漲紅跌綠、持平或缺比較價為灰色；游標同步量比">${[0,.5,1].map(t=>`<line class="chart-grid" x1="${L}" x2="${W-R}" y1="${vy(maxVolume*t)}" y2="${vy(maxVolume*t)}"/><text class="volume-axis-value" x="${W-R+7}" y="${vy(maxVolume*t)+3}">${compactChartVolume(maxVolume*t)}</text>`).join('')}${bars.map((bar,i)=>finite(bar.v)?`<rect x="${x(i)-candleWidth/2}" y="${vy(bar.v)}" width="${candleWidth}" height="${bar.v/maxVolume*66}" fill="${chartVolumeColor(state,start+i)}" opacity=".55"/>`:'').join('')}<path d="${vpath(vma5)}" class="volume-ma vma5"/><path d="${vpath(vma10)}" class="volume-ma vma10"/><line class="sync-crosshair" x1="${x(cursor)}" x2="${x(cursor)}" y1="4" y2="78"/>${bars.some(b=>b.v>0)?`<g class="volume-cursor"${focus.v>0?'':' style="display:none"'} aria-label="${chartVolumeTitle(state,focus.v)}"><line class="volume-cursor-line" x1="${L}" x2="${W-R}" y1="${vy(focus.v||0)}" y2="${vy(focus.v||0)}"/><rect x="${W-R+2}" y="${vy(focus.v||0)-8}" width="72" height="16" rx="3"/><text x="${W-R+38}" y="${vy(focus.v||0)+3}" text-anchor="middle">${focus.v>0?compactVolumeCursor(focus.v,state):''}</text></g>`:''}</svg>`;
 const focusStats=state.isComposite?`<span>收 ${decimal(focus.c,2)}</span>`:`<span class="${change==null?'neutral':change>=0?'positive':'negative'}">漲跌 ${change==null?'—':`${changePct>=0?'+':''}${decimal(changePct,2)}% (${change>=0?'+':''}${decimal(change,2)})`}</span><span>開 ${decimal(focus.o,2)}</span><span>高 ${decimal(focus.h,2)}</span><span>低 ${decimal(focus.l,2)}</span><span>收 ${decimal(focus.c,2)}</span>`;
return `<div class="trade-chart-head"><div class="chart-summary"><b>${esc(state.label)}</b><span>${focus.date}${focus.partial?' · 盤中未定稿':''}</span>${focusStats}</div></div><div class="trade-chart-stage"><svg class="market-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(state.label)}，可拖曳及縮放的${state.isComposite?'走勢':'K線'}圖">${grid}${marks}${extremes}${selectedMA.map(s=>`<path d="${path(s.values)}" class="ma-line" style="stroke:${s.color}"/>`).join('')}${cross}${dates}</svg>${volume}</div><div class="trade-chart-actions">${state.viewportKey?.startsWith('company-')?`<span class="stock-k-periods" style="display:inline-flex;gap:3px;margin-right:auto">${[['day','日'],['week','週'],['month','月']].map(([key,label])=>`<button type="button" data-stock-interval="${key}" aria-pressed="${state.interval===key}" class="${state.interval===key?'active':''}">${label}K</button>`).join('')}</span>`:''}<button type="button" data-chart-action="one-year" aria-label="顯示最近一年股價走勢">一年</button><button type="button" data-chart-action="year" aria-label="顯示今年至今股價走勢" ${yearToDateRange(state.all)?'':'disabled'}>今年</button><button type="button" data-chart-action="out" aria-label="縮小時間軸">−</button><button type="button" data-chart-action="reset">${count}${state.interval==='week'?'週':state.interval==='month'?'月':'日'}</button><button type="button" data-chart-action="in" aria-label="放大時間軸">＋</button></div><p class="trade-chart-help">左右拖曳看歷史 · 上下拖曳看資料 · ＋／−或雙指縮放 · 點圖對齊數值</p>`;
}
function priceChart(all,label,isComposite=false,chartKey='',interval='day'){
 all=aggregateBars(all,interval);
 if(all.length<2)return '<div class="chart-empty">等待完整日期與價格資料，暫不繪製走勢。</div>';
 if(tradeChartStore.size>80)for(const id of tradeChartStore.keys())if(!document.querySelector(`[data-trade-chart="${id}"]`))tradeChartStore.delete(id);
 const viewportKey=(chartKey||label+'|'+isComposite)+'|'+interval+'|'+chartPeriod,saved=tradeViewportStore.get(viewportKey),count=chartClamp(saved?.count??Math.min(chartPeriod,all.length),Math.min(12,all.length),all.length),rightOffset=chartClamp(saved?.rightOffset??0,0,Math.max(0,all.length-count)),id=`trade-${++tradeChartSeq}`,state={all,label,isComposite,interval,viewportKey,count,defaultCount:Math.min(chartPeriod,all.length),start:Math.max(0,all.length-count-rightOffset),cursor:count-1,pointers:new Map(),drag:null,pinch:null};if(saved?.cursorDate){const i=all.slice(state.start,state.start+count).findIndex(b=>b.date===saved.cursorDate);if(i>=0)state.cursor=i}applySharedPriceRange(state);tradeChartStore.set(id,state);
 return `<div class="trade-chart" data-trade-chart="${id}" tabindex="0">${tradeChartInner(state)}</div>`;
}
function tradeChartElement(id){return document.querySelector(`[data-trade-chart="${id}"]`)}
function renderTradeChart(id){const el=tradeChartElement(id),state=tradeChartStore.get(id);if(el&&state){el.classList.remove('inspecting');el.innerHTML=tradeChartInner(state);tradeViewportStore.set(state.viewportKey,{count:state.count,rightOffset:Math.max(0,state.all.length-state.start-state.count),cursorDate:state.all[state.start+state.cursor]?.date})}}
function scheduleTradeChart(id){const state=tradeChartStore.get(id);if(!state||state.frame)return;state.frame=requestAnimationFrame(()=>{state.frame=0;renderTradeChart(id)})}
function chartPosition(el,clientX,clientY){const svg=el.matches?.('svg')?el:el.querySelector('.market-chart');const matrix=svg?.getScreenCTM?.();if(matrix){const p=svg.createSVGPoint();p.x=clientX;p.y=clientY??svg.getBoundingClientRect().top;return chartClamp((p.matrixTransform(matrix.inverse()).x-16)/808,0,1)}const r=(svg||el).getBoundingClientRect();return chartClamp(((clientX-r.left)/Math.max(r.width,1)*900-16)/808,0,1)}
function yearToDateRange(bars,now=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(p=>[p.type,p.value])),first=parts.year+'-01-01',end=parts.year+'-'+parts.month+'-'+parts.day;
 const start=bars.findIndex(b=>b.date>=first&&b.date<=end);if(start<0)return null;
 let stop=start;while(stop<bars.length&&bars[stop].date<=end)stop++;
 return {start,count:stop-start,cursor:stop-start-1};
}
function showYearToDate(id){const state=tradeChartStore.get(id),range=state&&yearToDateRange(state.all);if(!range)return;Object.assign(state,range,{yearToDate:true});rememberPriceRange(state,'ytd');scheduleTradeChart(id)}
function zoomTradeChart(id,factor,anchor=.5){const state=tradeChartStore.get(id);if(!state)return;state.yearToDate=false;const old=state.count,next=chartClamp(Math.round(old*factor),Math.min(12,state.all.length),state.all.length),point=state.start+anchor*old;state.count=next;state.start=chartClamp(Math.round(point-anchor*next),0,Math.max(0,state.all.length-next));state.cursor=chartClamp(Math.round(anchor*(next-1)),0,next-1);rememberPriceRange(state);scheduleTradeChart(id)}
document.addEventListener('wheel',event=>{const el=event.target.closest?.('.trade-chart');if(!el||event.deltaY===0)return;event.preventDefault();zoomTradeChart(el.dataset.tradeChart,event.deltaY>0?1.14:.88,chartPosition(el,event.clientX,event.clientY))},{passive:false});
// Pass vertical drag through scrollable ancestors without nested scroll traps.
function dragScrollFrom(el,delta){let remaining=delta;const modal=el.closest?.('.stock-terminal.expanded');for(let node=el;node&&Math.abs(remaining)>.1;node=node.parentElement){if(node.scrollHeight>node.clientHeight&&/(auto|scroll)/.test(getComputedStyle(node).overflowY)){const before=node.scrollTop;node.scrollTop+=remaining;remaining-=node.scrollTop-before}if(node===modal)break}if(!modal&&Math.abs(remaining)>.1)document.scrollingElement.scrollTop+=remaining}
function chartDragStart(x,y,state){return{x,y,lastY:y,start:state.start,count:state.count,axis:null}}
document.addEventListener('pointerdown',event=>{const el=event.target.closest?.('.trade-chart');if(!el||event.button!==0||event.target.closest('button,a,input,label,select,textarea,summary,[role="button"],.target-controls'))return;const id=el.dataset.tradeChart,state=tradeChartStore.get(id);if(!state)return;event.preventDefault();el.setPointerCapture?.(event.pointerId);tradePointerOwners.set(event.pointerId,id);state.pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});const ratio=chartPosition(el,event.clientX,event.clientY);state.cursor=chartClamp(Math.floor(ratio*state.count),0,state.count-1);if(state.pointers.size===1)state.drag=chartDragStart(event.clientX,event.clientY,state);if(state.pointers.size===2){const pts=[...state.pointers.values()],distance=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);state.pinch={distance,count:state.count,start:state.start,anchor:chartPosition(el,(pts[0].x+pts[1].x)/2)};state.drag=null}scheduleTradeChart(id)});
document.addEventListener('pointermove',event=>{const id=tradePointerOwners.get(event.pointerId);if(!id)return;const state=tradeChartStore.get(id),el=tradeChartElement(id),point=state?.pointers.get(event.pointerId);if(!state||!el||!point)return;state.yearToDate=false;const before=[state.start,state.count,state.cursor].join('|');event.preventDefault();point.x=event.clientX;point.y=event.clientY;if(state.pointers.size>=2&&state.pinch){const pts=[...state.pointers.values()],distance=Math.max(12,Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y)),next=chartClamp(Math.round(state.pinch.count*state.pinch.distance/distance),Math.min(12,state.all.length),state.all.length),fixed=state.pinch.start+state.pinch.anchor*state.pinch.count;state.count=next;state.start=chartClamp(Math.round(fixed-state.pinch.anchor*next),0,Math.max(0,state.all.length-next));state.cursor=chartClamp(Math.round(state.pinch.anchor*(next-1)),0,next-1)}else if(state.drag){const drag=state.drag,dx=event.clientX-drag.x,dy=event.clientY-drag.y;if(!drag.axis&&Math.hypot(dx,dy)>4)drag.axis=Math.abs(dy)>Math.abs(dx)?'vertical':'horizontal';if(drag.axis==='vertical'){dragScrollFrom(el,drag.lastY-event.clientY);drag.lastY=event.clientY;return}if(!drag.axis)return;const width=Math.max(Math.abs(el.querySelector('.market-chart')?.getScreenCTM?.()?.a||1)*808,1),shift=Math.round((state.drag.x-event.clientX)/width*state.drag.count);state.start=chartClamp(state.drag.start+shift,0,Math.max(0,state.all.length-state.count));state.cursor=chartClamp(Math.floor(chartPosition(el,event.clientX,event.clientY)*state.count),0,state.count-1)}if(before!==[state.start,state.count,state.cursor].join('|'))scheduleTradeChart(id)},{passive:false});
function endTradePointer(event){const id=tradePointerOwners.get(event.pointerId);if(!id)return;tradePointerOwners.delete(event.pointerId);const state=tradeChartStore.get(id),el=tradeChartElement(id);state?.pointers.delete(event.pointerId);if(state){if(state.pinch&&state.count!==state.pinch.count)rememberPriceRange(state);state.pinch=null;const remaining=[...state.pointers.values()][0];state.drag=remaining?chartDragStart(remaining.x,remaining.y,state):null}try{el?.releasePointerCapture?.(event.pointerId)}catch{}}
document.addEventListener('pointerup',endTradePointer);document.addEventListener('pointercancel',endTradePointer);
document.addEventListener('click',event=>{const button=event.target.closest?.('[data-chart-action]'),el=button?.closest('.trade-chart');if(!button||!el)return;event.preventDefault();event.stopPropagation();const id=el.dataset.tradeChart,state=tradeChartStore.get(id);if(button.dataset.chartAction==='one-year')showOneYear(id);else if(button.dataset.chartAction==='year')showYearToDate(id);else if(button.dataset.chartAction==='in')zoomTradeChart(id,.75);else if(button.dataset.chartAction==='out')zoomTradeChart(id,1.34);else if(state){state.yearToDate=false;state.count=state.defaultCount;state.start=Math.max(0,state.all.length-state.count);state.cursor=state.count-1;rememberPriceRange(state);scheduleTradeChart(id)}});
document.addEventListener('keydown',event=>{const el=event.target.closest?.('.trade-chart');if(!el)return;const id=el.dataset.tradeChart,state=tradeChartStore.get(id);if(!state)return;if(event.key==='+'||event.key==='='){event.preventDefault();zoomTradeChart(id,.75)}else if(event.key==='-'){event.preventDefault();zoomTradeChart(id,1.34)}else if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();state.start=chartClamp(state.start+(event.key==='ArrowLeft'?-1:1),0,Math.max(0,state.all.length-state.count));scheduleTradeChart(id)}});

function groupRows(c){return parseCompanies(c).filter(co=>co.market===chartMarket).map(co=>({co,q:quoteFor(co)})).filter(r=>r.q?.bars?.length>1)}
function groupSeries(c){
 const rows=groupRows(c);if(!rows.length)return [];
 const maps=rows.map(r=>new Map(r.q.bars.map(b=>[b.date,b]))),dates=[...maps[0].keys()].filter(d=>maps.every(m=>m.has(d))).sort();let index=1000;
 return dates.map((date,i)=>{if(i){const returns=maps.map(m=>{const a=m.get(dates[i-1]),b=m.get(date);return (b.adj??b.c)/(a.adj??a.c)-1});index*=1+mean(returns)}const bs=maps.map(m=>m.get(date));return{date,c:index,pressure:bs.every(b=>[b.h,b.l,b.c,b.v].every(finite))?mean(bs.map(b=>finite(b.h)&&finite(b.l)&&finite(b.v)&&b.h>b.l?((2*b.c-b.h-b.l)/(b.h-b.l))*b.c*b.v:finite(b.v)&&b.h===b.l?0:null)):null,count:rows.length}});
}
function flowFor(c){
 if(flowMode==='pressure')return groupSeries(c).slice(-20).map(b=>({date:b.date,value:b.pressure==null?null:b.pressure*b.count/1e8}));
 if(chartMarket!=='TW')return [];
 const rows=parseCompanies(c).filter(co=>co.market==='TW'&&co.yahoo.endsWith('.TW'));if(!rows.length)return [];
 return Object.keys(flowDays).sort().slice(-20).map(date=>{const d=flowDays[date],v=rows.map(co=>d.rows?.[co.symbol]);return{date:date.slice(0,4)+'-'+date.slice(4,6)+'-'+date.slice(6),value:d.status==='ok'&&v.every(finite)?v.reduce((a,b)=>a+b,0)/1000:null}});
}
function flowSpark(items){const values=items.map(x=>x.value),known=values.filter(finite);if(!known.length)return '<span class="missing-flow">尚無可用資料</span>';let acc=0;const sums=values.map(v=>finite(v)?(acc+=v):null),max=Math.max(...known.map(Math.abs),1),cm=Math.max(...sums.filter(finite).map(Math.abs),1),n=items.length;
 return `<svg viewBox="0 0 620 72" class="flow-spark" role="img" aria-label="每日柱狀及累計線"><line x1="0" x2="620" y1="36" y2="36" class="chart-grid"/>${items.map((b,i)=>finite(b.value)?`<rect x="${i*620/n+2}" y="${b.value>=0?36-b.value/max*29:36}" width="${620/n-4}" height="${Math.max(1,Math.abs(b.value)/max*29)}" fill="${b.value>=0?'var(--rise)':'var(--fall)'}"><title>${b.date}：${decimal(b.value,2)}；累計 ${decimal(sums[i],2)}</title></rect>`:`<text x="${i*620/n+5}" y="40">×</text>`).join('')}<path d="${sums.map((v,i)=>finite(v)?`${i&&finite(sums[i-1])?'L':'M'}${(i+.5)*620/n},${36-v/cm*30}`:'').join(' ')}" class="flow-line"/></svg>`;
}
function renderResearch(){
 const root=$('#research');if(root){root.replaceChildren();root.hidden=true}
}
async function loadFlows(){if(flowBusy)return;flowBusy=true;renderResearch();let dates=[...new Set(Object.entries(quotes).filter(([s])=>s.endsWith('.TW')).flatMap(([,q])=>(q.bars||[]).map(b=>b.date)))].sort().slice(-20).map(d=>d.replaceAll('-',''));
 for(let i=0;i<dates.length;i+=3){await Promise.all(dates.slice(i,i+3).map(async date=>{if(flowDays[date]?.status==='ok')return;try{const r=await fetch('/api/flows?date='+date);flowDays[date]=await r.json()}catch{flowDays[date]={status:'unavailable',rows:{}}}}));if(flowMode==='institutional')renderResearch()}
 flowBusy=false;renderResearch();
}
function needsFundamentals(co){const f=fundamentals[co.yahoo];return !fundPending.has(co.yahoo)&&(!f||Date.now()-(f._attemptAt||0)>=60000)}
function mergeFinancialPayload(prior={},incoming={}){
 const out={...prior,...incoming,values:{...(prior.values||{})}};
 for(const [key,value]of Object.entries(incoming.values||{})){const old=out.values[key];if(finite(value?.reportedValue?.raw)&&(!old||value.asOfDate>=old.asOfDate))out.values[key]=value}
 for(const group of ['quarterly','trailing']){out[group]={};for(const key of new Set([...Object.keys(prior[group]||{}),...Object.keys(incoming[group]||{})])){const byDate=new Map();for(const r of [...(prior[group]?.[key]||[]),...(incoming[group]?.[key]||[])])if(r?.date&&finite(r.value)){const k=r.date+'|'+(r.currency||''),old=byDate.get(k);if(!old?.sourceUrl||r.sourceUrl)byDate.set(k,r)};out[group][key]=[...byDate.values()].sort((a,b)=>a.date.localeCompare(b.date)).slice(-24)}}
 if(prior.publishedReport?.date&&(!incoming.publishedReport?.date||prior.publishedReport.date>incoming.publishedReport.date))out.publishedReport=prior.publishedReport;
 out.latestReportDate=Object.values(out.quarterly).flat().map(r=>r.date).sort().at(-1)||prior.latestReportDate||incoming.latestReportDate;
 out.period=out.values.TotalRevenue?.asOfDate||prior.period||incoming.period;out.currency=out.values.TotalRevenue?.currencyCode||prior.currency||incoming.currency;return out;
}
function refreshFinancialSummaryCards(co){
 if(selectedCompany===co.yahoo&&typeof placeTerminalFinancialCards==='function'){placeTerminalFinancialCards();return}
 for(const summary of document.querySelectorAll('.financial-summary'))if(summary.dataset.financialSymbol===co.yahoo){const host=document.createElement('div');host.innerHTML=financialMetricGrid(co);const next=host.firstElementChild;if(next){next.title='財務來源檢查：'+(fundamentals[co.yahoo]?.fetchedAt||'未成功取得')+'；各項報表期間依數據標示';summary.replaceWith(next)}}
}
let financialRequestsRunning=0;const financialRequestQueue=[];
function queueFinancialRequest(task,options={}){return new Promise((resolve,reject)=>{const job={task,resolve,reject,symbol:options.symbol};options.priority?financialRequestQueue.unshift(job):financialRequestQueue.push(job);pumpFinancialQueue()})}
function pumpFinancialQueue(){while(financialRequestsRunning<2&&financialRequestQueue.length){const job=financialRequestQueue.shift();financialRequestsRunning++;Promise.resolve().then(job.task).then(job.resolve,job.reject).finally(()=>{financialRequestsRunning--;pumpFinancialQueue()})}}
const financialSeedRequests=new Set();
function loadFinancialSeed(co){if(financialSeedRequests.has(co.yahoo))return;financialSeedRequests.add(co.yahoo);fetch('/financial-cache/'+encodeURIComponent(co.yahoo)+'.json').then(r=>{if(!r.ok)throw Error('no seed');return r.json()}).then(data=>{fundamentals[co.yahoo]=mergeFinancialPayload(data,fundamentals[co.yahoo]||{});saveFinancialCheckpoint();refreshFinancialSummaryCards(co)}).catch(()=>{})}
async function loadFundamentals(c,selectedRows=null){
 const candidates=selectedRows||(c.external?(selectedCompany?visibleCompanies(c).filter(co=>co.yahoo===selectedCompany):visibleCompanies(c).slice(0,12)):visibleCompanies(c));const rows=candidates.filter(needsFundamentals);if(!rows.length)return;rows.forEach(co=>{fundPending.add(co.yahoo);loadFinancialSeed(co)});
 await Promise.all(rows.map(co=>queueFinancialRequest(async()=>{
  try{const r=await fetch('/api/fundamentals?symbol='+encodeURIComponent(co.yahoo),{cache:'no-store',signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error('upstream unavailable');const d=await r.json();if(d.error||d.refreshStatus==='upstream_unavailable'||!Object.values(d.quarterly||{}).some(rows=>rows.some(row=>finite(row.value)))&&!Object.values(d.values||{}).some(row=>finite(row?.reportedValue?.raw)))throw Error('no financial observations');fundamentals[co.yahoo]={...mergeFinancialPayload(fundamentals[co.yahoo],d),_checkedAt:new Date().toISOString(),_attemptAt:Date.now(),error:null};saveFinancialCheckpoint();}
  catch{fundamentals[co.yahoo]={...(fundamentals[co.yahoo]||{values:{}}),error:'最新財務暫時無法取得，保留已取得資料',_attemptAt:Date.now()}}
  finally{fundPending.delete(co.yahoo);if(typeof scheduleWeightedRankingRefresh==='function')scheduleWeightedRankingRefresh();if(typeof refreshCompanyReport==='function'){refreshCompanyReport(co);refreshInlineCompanyScores(co)};if(typeof document!=='undefined')refreshFinancialSummaryCards(co);else if(selectedCompany===co.yahoo&&typeof placeTerminalFinancialCards==='function')placeTerminalFinancialCards()}
 } ,{symbol:co.yahoo,priority:!!selectedRows})));
 if(selectedRows&&typeof refreshCompanyReport==='function'){for(const co of selectedRows){refreshCompanyReport(co);refreshInlineCompanyScores(co)}};
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-retry-finance]');if(!b)return;const co=uniqCompanies().find(x=>x.yahoo===b.dataset.retryFinance);if(!co||fundPending.has(co.yahoo))return;if(fundamentals[co.yahoo])fundamentals[co.yahoo]._attemptAt=0;const c=chain.find(x=>x.id===co.groupId);loadFundamentals(c);b.textContent='重新取得中…';b.disabled=true});
function quantifiedCompanyFactors(co,q,bars){
 const out=[],add=(category,good,head,body,date,critical=false)=>out.push({category,good,head,body,date,critical});
 const closes=bars.map(b=>b.c),ma60=closes.length>=60?avgLast(closes,60):null,ma5=closes.length>=5?avgLast(closes,5):null,ma20=closes.length>=20?avgLast(closes,20):null;
 if(q&&finite(ma60)&&ma60>0)add('technical',q.price>=ma60,q.price>=ma60?'季線支撐仍在':'跌破季線，進攻條件失效',`股價 ${decimal(q.price,2)}；60MA ${decimal(ma60,2)}，距離 ${signed((q.price/ma60-1)*100)}。跌破季線列為避開，不能由其他高分抵銷。`,q.date,q.price<ma60);
 if(q&&[ma5,ma20,ma60].every(finite)){const bull=q.price>ma5&&ma5>ma20&&ma20>ma60,bear=ma5<ma20&&ma20<ma60;if(bull||bear)add('technical',bull,bull?'價格與均線多頭排列':'均線空頭排列',`5MA ${decimal(ma5,2)}／20MA ${decimal(ma20,2)}／60MA ${decimal(ma60,2)}。${bull?'排列成立；仍須核對均線斜率與突破量能。':'短中長期成本向下排列，排除進攻梯隊。'}`,q.date,bear)}
 if(typeof financeCardData==='function'&&typeof financeChange==='function')for(const [key,label,kind]of [['revenue','營收','growth'],['eps','EPS','growth'],['grossMargin','毛利率','margin'],['operatingMargin','營益率','margin'],['netMargin','淨利率','margin']]){
  const data=financeCardData(co,key),rows=data.rows,last=rows.at(-1);if(!last)continue;const year=financeChange(rows,4,kind),quarter=financeChange(rows,1,kind);if(!finite(year)||year===0)continue;
  const unit=kind==='margin'?'個百分點':'%',change=n=>finite(n)?`${n>0?'+':''}${decimal(n,2)}${unit}`:'無同口徑可比期';
  add('basic',year>0,label+(year>0?'年增改善':'年增轉弱'),`${data.basis} ${decimal(last.value,2)}${financeMetricDefs[key].unit}；年變動 ${change(year)}，季變動 ${change(quarter)}。${kind==='margin'?'比率變化以百分點表示。':'成長須和獲利率、基期一併核對。'}`,last.date,Math.abs(year)>=(kind==='margin'?5:key==='eps'?50:30));
 }
 return out;
}
function factorGroups(facts){return '<div class="factor-groups">'+Object.entries({basic:'基本',theme:'題材',chips:'籌碼',technical:'技術'}).filter(([key])=>facts.some(f=>f.category===key)).map(([key,label])=>`<section class="factor-category"><h3>${label}</h3><div class="factor-columns">${[true,false].map(good=>`<div><h4 class="${good?'positive':'negative'}">${good?'正向因素':'負向因素／風險'}</h4>${facts.filter(f=>f.category===key&&f.good===good).map(f=>`<article class="factor-item"><div class="factor-title"><span class="factor-tag">${label}</span><b>${esc(f.head)}</b>${f.critical?'<strong class="factor-critical">重要</strong>':''}</div><p>${esc(f.body)}</p><small class="factor-date">資料截至 ${esc(f.date||'未提供日期')}</small></article>`).join('')||'<p class="data-note">此分類尚無可核實的'+(good?'正向':'負向')+'訊號。</p>'}</div>`).join('')}</div></section>`).join('')+'</div>'}
function financialTable(c){return `<div class="section-heading"><h3>多公司數字比較</h3><span>TTM＝近12個月；股價為最新取得日期</span></div><div class="comparison-wrap"><table class="comparison"><thead><tr><th>公司／財務期間</th><th>技術分數</th><th>20日</th><th>量比</th><th>TTM營收</th><th>毛利率</th><th>營益率</th><th>淨利率</th><th>營運現金流</th><th>資本支出</th><th>稀釋EPS</th><th>TTM本益比</th><th>庫存</th><th>現金及約當現金</th><th>總負債（有息）</th></tr></thead><tbody>${visibleCompanies(c).map(co=>{const f=fundamentals[co.yahoo],q=quoteFor(co);return `<tr><td><button data-company="${co.yahoo}">${co.name} · ${co.symbol}</button><small>${f?.period|| (fundPending.has(co.yahoo)?'財務載入中':'財務未取得')} · ${f?.currency||'—'}</small></td><td>${decimal(technical(co),0)}</td><td class="${tone(q?.r20)}">${signed(q?.r20)}</td><td>${decimal(q?.rvol,2)}×</td><td>${compactMoney(fval(co,'TotalRevenue'),f?.currency||'')}</td><td>${decimal(margin(co,'GrossProfit'))}%</td><td>${decimal(margin(co,'OperatingIncome'))}%</td><td>${decimal(margin(co,'NetIncome'))}%</td><td>${compactMoney(fval(co,'OperatingCashFlow'),f?.values?.OperatingCashFlow?.currencyCode||'')}<small>${f?.values?.OperatingCashFlow?.asOfDate||''}</small></td><td>${compactMoney(fval(co,'CapitalExpenditure'),f?.values?.CapitalExpenditure?.currencyCode||'')}<small>${f?.values?.CapitalExpenditure?.asOfDate||''}</small></td><td>${decimal(fval(co,'DilutedEPS'),2)}<small>${f?.values?.DilutedEPS?.asOfDate||''}</small></td><td>${decimal(peRatio(co),1)} 倍</td>${['Inventory','CashAndCashEquivalents','TotalDebt'].map(key=>`<td>${compactMoney(fval(co,key),f?.values?.[key]?.currencyCode||'')}<small>${f?.values?.[key]?.asOfDate||''}</small></td>`).join('')}</tr>`}).join('')}</tbody></table></div><p class="data-note">來源：Yahoo Finance 財務時間序列。每列各公司財務截止日可能不同；利潤率只使用同期間、同幣別分子與營收。金額保留原幣，不直接跨幣別比較規模。資本支出負值代表現金流出。— 代表未取得，不代表零。</p>`}
function decisionMetrics(c){const rows=visibleCompanies(c);return `<section class="decision-metrics"><div class="section-heading"><h3>投資決策數字</h3><span>自動更新 · 公司整體代理指標</span></div><div class="decision-grid">${rows.map(co=>{const f=fundamentals[co.yahoo],rev=fval(co,'TotalRevenue'),inventory=fval(co,'Inventory'),capex=fval(co,'CapitalExpenditure');return `<article><b>${co.name}（${co.symbol}）</b><div><span>毛利率<strong>${decimal(margin(co,'GrossProfit'))}%</strong></span><span>營益率<strong>${decimal(margin(co,'OperatingIncome'))}%</strong></span><span>庫存／營收<strong>${decimal(ratio(inventory,rev))}%</strong></span><span>資本支出／營收<strong>${decimal(ratio(Math.abs(capex),rev))}%</strong></span></div><small>${f?.period|| (fundPending.has(co.yahoo)?'財務載入中':'財務未取得')}</small></article>`}).join('')}</div><p class="data-note">判讀：毛利率反映產品組合、定價與良率的綜合結果；庫存／營收觀察去化壓力；資本支出／營收觀察擴產強度。它們不是特定產品良率、ASP或高階產能的直接數字，後三者仍以公司法說揭露為準。</p></section>`}
function operatingMetrics(c){return `<div class="industry-observations"><h3>產業原始KPI</h3>${c.metrics.split('、').map(k=>`<div><span>${k}</span><b>法說揭露時更新</b></div>`).join('')}<p class="data-note">這些指標對投資重要，但公司口徑與產品分類不一致，不能自動橫向比較。上方「投資決策數字」先以可重算的財務代理指標比較，不把缺值當成零。</p></div>`}
const rackTargets={materials:['design','晶片材料關聯'],equipment:['design','晶片製程關聯'],boardmat:['pcb','高速基板關聯'],optmat:['network','光通訊材料關聯'],design:['design','GPU／ASIC運算托盤'],foundry:['design','晶片製造關聯'],pcb:['pcb','主機板／IC載板'],optics:['network','光通訊互聯'],memory:['memory','HBM記憶體托盤'],packaging:['memory','晶片封裝／HBM整合'],thermal:['thermal','液冷迴路'],network:['network','高速網路托盤'],server:['server','伺服器系統'],power:['power','電源架／BBU'],cloud:['server','資料中心伺服器'],applications:['server','AI運算系統']};
// The 3D rack has been removed from every industry and company view.
function modelBlock(){return ''}
async function startModel(){}
const originalRenderPanel=renderPanel,originalRenderAll=renderAll;
renderPanel=function(){const nextKey=active+'|'+selectedCompany,changed=nextKey!==panelKey;panelKey=nextKey;if(modelCleanup){modelCleanup();modelCleanup=null}modelGeneration++;originalRenderPanel();if(changed)$('#panel').scrollTop=0};
renderIndustry=function(c){const stats=groupStats(c),up=edges.filter(e=>e[1]===c.id),down=edges.filter(e=>e[0]===c.id);$('#panel').innerHTML=`<div class="paneltop"><span>產業研究</span><button data-close-panel>收合詳情</button></div><h2 class="panel-title">${c.name}</h2><p class="business">${c.products}</p>${modelBlock(c)}<div class="analysisblock"><h3>產品如何運作</h3><p>${c.role}</p></div><div class="connections">${[['上游',up,0],['下游',down,1]].map(([label,rows,idx])=>`<h3>${label}</h3><div>${rows.map(e=>`<button data-jump="${e[idx]}">${chain.find(c=>c.id===e[idx]).name}<small>${e[2]}</small></button>`).join('')||'本圖範圍之外'}</div>`).join('')}</div><div class="insight"><strong>需求如何傳導</strong><p>${c.demand}</p></div>${financialTable(c)}${operatingMetrics(c)}<div class="analysisblock"><h3>風險</h3><p>${c.risk}</p></div>`;startModel(c);if(visibleCompanies(c).some(co=>!fundamentals[co.yahoo]&&!fundPending.has(co.yahoo)))loadFundamentals(c)};
function buildCompanyFacts(co){const q=quoteFor(co),c=chain.find(c=>c.id===co.groupId),bars=q?.bars||[],a=bars.map(b=>b.c),m20=avgLast(a,20),m60=avgLast(a,60),peers=visibleCompanies(c).map(co=>({co,s:technical(co)})).sort((a,b)=>(b.s??-1)-(a.s??-1)),facts=[];
 if(q){if(finite(m20))facts.push({category:'technical',date:q.date,good:q.price>=m20,head:q.price>=m20?'股價站上20日線':'股價低於20日線',body:`股價 ${decimal(q.price,2)}；20MA ${decimal(m20,2)}；差距 ${signed((q.price/m20-1)*100)}。`});if(finite(m60)&&finite(m20))facts.push({category:'technical',date:q.date,good:m20>=m60,head:m20>=m60?'短中期均線順向':'短期均線仍低於中期',body:`20MA ${decimal(m20,2)}；60MA ${decimal(m60,2)}。`});if(finite(q.r20))facts.push({category:'technical',date:q.date,good:q.r20>=0,head:'20日價格動能',body:`20日 ${signed(q.r20)}；5日 ${signed(q.r5)}。`})}
 const valuation=peRatio(co),peerValuations=visibleCompanies(c).map(peRatio).filter(finite).sort((a,b)=>a-b),mid=peerValuations.length?peerValuations.length%2?peerValuations[Math.floor(peerValuations.length/2)]:(peerValuations[peerValuations.length/2-1]+peerValuations[peerValuations.length/2])/2:null;if(finite(valuation)&&finite(mid)&&peerValuations.length>1)facts.push({category:'basic',date:fundamentals[co.yahoo]?.period,good:valuation<=mid,head:valuation<=mid?'本益比未高於同組中位数':'本益比高於同組中位數',body:`TTM本益比 ${decimal(valuation)}倍；同組中位數 ${decimal(mid)}倍（${peerValuations.length}檔）。僅比較正EPS，產品組合與成長差異仍需核對。`});
 // Profitability has no universal 15% cutoff. Compare like-period peers only;
 // when coverage is thin, leave the figure in the financial card without a verdict.
 const op=margin(co,'OperatingIncome'),opPeriod=fundamentals[co.yahoo]?.values?.TotalRevenue?.asOfDate;
 if(finite(op)&&opPeriod&&c){
  const members=visibleCompanies(c).filter(p=>p.market===co.market),values=members.filter(p=>fundamentals[p.yahoo]?.values?.TotalRevenue?.asOfDate===opPeriod).map(p=>margin(p,'OperatingIncome')).filter(finite).sort((a,b)=>a-b);
  if(values.length>=Math.max(5,Math.ceil(members.length/2))){
   const half=Math.floor(values.length/2),median=values.length%2?values[half]:(values[half-1]+values[half])/2;
   const relation=op<median?'低於':op>median?'高於':'等於';
   facts.push({category:'basic',date:opPeriod,good:op>=median,head:`營益率${relation}同業`,body:`營益率 ${decimal(op,2)}%，${relation}同業中位數 ${decimal(median,2)}%（同板塊、同期間 ${values.length} 檔）。`});
  }
 }
 if(typeof companyFlow==='function'&&co.market==='TW'){
  for(const [key,label] of [['foreign','外資'],['trust','投信']]){const window=companyFlow(co,key).slice(-20);if(window.length<5||!window.every(x=>finite(x.value)))continue;const sum=window.reduce((n,x)=>n+x.value,0);if(!sum)continue;facts.push({category:'chips',date:window.at(-1).date,good:sum>0,head:label+'近'+window.length+'個已取得交易日'+(sum>0?'買超':'賣超'),body:`${window[0].date}～${window.at(-1).date}，合計 ${decimal(sum/1000,1)} 張；其中 ${window.filter(x=>x.value>0).length}/${window.length} 日買超。這是買賣超，不是持股比例。`})}
  const rows=(ownership.series?.[co.symbol]||[]).filter(x=>finite(x.over1000)).slice().sort((a,b)=>a.date.localeCompare(b.date)),latest=rows.at(-1),prior=rows.at(-2);
  if(latest&&prior&&latest.over1000!==prior.over1000){const delta=latest.over1000-prior.over1000;facts.push({category:'chips',date:latest.date,good:delta>0,head:'千張大戶持股'+(delta>0?'增加':'減少'),body:`${prior.date} ${decimal(prior.over1000,2)}% → ${latest.date} ${decimal(latest.over1000,2)}%，變化 ${delta>0?'+':''}${decimal(delta,2)} 個百分點（最近兩期快照）。`})}
 }

 if(co.market==='TW'){const rows=(ownership.series?.[co.symbol]||[]).filter(x=>finite(x.over400)).slice().sort((a,b)=>a.date.localeCompare(b.date)),latest=rows.at(-1),prior=rows.at(-2);if(latest&&prior&&latest.over400!==prior.over400){const delta=latest.over400-prior.over400;facts.push({category:'chips',date:latest.date,good:delta>0,critical:Math.abs(delta)>=1,head:'400張以上大戶持股'+(delta>0?'上升':'下降'),body:`${prior.date} ${decimal(prior.over400,2)}% → ${latest.date} ${decimal(latest.over400,2)}%，變化 ${delta>0?'+':''}${decimal(delta,2)} 個百分點。400張級距含千張大戶，兩者不可相加；持股比例不等於實際資金流入。`})}}
 facts.push(...quantifiedCompanyFactors(co,q,bars));
 return facts;
}
renderCompany=function(co){const q=quoteFor(co),c=chain.find(c=>c.id===co.groupId),bars=q?.bars||[],peers=visibleCompanies(c).map(co=>({co,s:technical(co)})).sort((a,b)=>(b.s??-1)-(a.s??-1)),facts=buildCompanyFacts(co);
 $('#panel').innerHTML=`<nav class="company-panel-actions" aria-label="個股頁面操作"><button data-back="${c.id}">← ${c.name}</button><button type="button" data-close-panel aria-label="收合個股詳情">收合</button></nav><div class="company-head"><div><h2>${co.name}</h2><p>${co.symbol} · ${marketLabel(co)} · ${c.name}</p></div></div><div class="price-row"><strong>${money(q?.price,q?.currency)}</strong><span class="${tone(q?.r1)}">${signed(q?.r1)}</span></div><p class="data-note">行情時間 ${q?.asOf?new Date(q.asOf*1000).toLocaleString('zh-TW',{timeZone:marketTimeZone(co)}):'未取得'}（${marketTimeZone(co)}）${q?.partial?' · 當日未收盤':''}</p><section class="research-chart"><h3>日線價格與均線</h3>${priceChart(bars,co.symbol,false,`company-${co.yahoo}`,stockInterval)}</section>${factorGroups(facts,co)}<h3>同族群個股</h3><div class="peer-list">${peers.map((r,i)=>`${companyTextLink(r.co)}`).join('')}</div>`;if(needsFundamentals(co))loadFundamentals(c);
};
renderAll=function(){originalRenderAll();renderResearch()};
let quoteSweepBusy=false;
loadQuotes=async function(){if(quoteSweepBusy||document.hidden)return;quoteSweepBusy=true;try{
 // 先等每日底稿（全市場日 K）載入，才知道哪些股票已是最新、不必重抓（最多等 10 秒）
 for(let w=0;w<40&&typeof marketUniverseCoverage!=='undefined'&&marketUniverseCoverage?.stage!=='full';w++)await new Promise(r=>setTimeout(r,250));
 $('#dataStatus').textContent='正在取得日期對齊行情…';$('#refresh').classList.add('spinning');let symbols=typeof monitoredQuoteSymbols==='function'?monitoredQuoteSymbols():uniqCompanies().filter(c=>!c.groupId.startsWith('official-')).map(c=>c.yahoo);let received=0;
 // 收盤後與假日：每日底稿已是最新收盤的股票不必再抓（盤中照常更新）
 {const tw=new Date(Date.now()+8*3600e3),mins=tw.getUTCHours()*60+tw.getUTCMinutes(),open=tw.getUTCDay()%6!==0&&mins>=8*60+30&&mins<=14*60+10;if(!open){const latest=Object.values(quotes).filter(q=>/\.TWO?$/.test(q?.symbol||'')).map(q=>q.date||'').sort().at(-1)||'';if(latest)symbols=symbols.filter(s=>!/\.TWO?$/.test(s)||!(quotes[s]?.date>=latest&&!quotes[s]?.partial&&(quotes[s]?.bars?.length||0)>=65))}}
 try{for(let i=0;i<symbols.length;i+=12){const r=await fetch('/api/quotes?recent=130&symbols='+encodeURIComponent(symbols.slice(i,i+12).join(',')));if(!r.ok)continue;const d=await r.json();mergeQuoteObservations(d.quotes);received+=Object.keys(d.quotes||{}).length;$('#dataStatus').textContent=`${received}/${symbols.length} 檔 · 日線資料`;if((i/12)%5===4){drawMap();renderRanks();renderResearch();if(active)renderPanel()}}
 $('#dataStatus').textContent=`${received}/${symbols.length} 檔新取得 · ${Object.keys(quotes).length-received} 檔保留先前資料`;lastUpdate=Date.now();
 }catch{$('#dataStatus').textContent='行情連線失敗 · 已取得資料保留'}finally{$('#refresh').classList.remove('spinning');renderAll()}
 }finally{quoteSweepBusy=false}
};
const themeLevels=[1,2,4,5],themeLabels=['最暗','暗','柔亮','最亮'];
function setThemeLevel(level,persist=true){level=Number(level);if(!themeLevels.includes(level))level=2;const index=themeLevels.indexOf(level);document.documentElement.dataset.theme=`level-${level}`;document.documentElement.dataset.themeLevel=String(level);const button=$('[data-theme-cycle]');if(button){button.innerHTML=`<span>亮度 ${index+1}/4</span><i aria-hidden="true">${themeLabels.map((_,i)=>`<b class="${i<=index?'on':''}"></b>`).join('')}</i>`;button.title=`目前：${themeLabels[index]}；按下切換下一段`;button.setAttribute('aria-label',`畫面亮度 ${index+1}/4，${themeLabels[index]}。按下切換下一段`)}if(persist)try{localStorage.setItem('atlas-theme-level',String(level))}catch{}}
const themeSelect=document.createElement('div');themeSelect.className='theme-switch';themeSelect.setAttribute('aria-label','四段畫面亮度');themeSelect.innerHTML='<button type="button" data-theme-cycle></button>';document.querySelector('.search').after(themeSelect);
function restoreThemePreference(){let level=2;try{const saved=Number(localStorage.getItem('atlas-theme-level'));if(themeLevels.includes(saved))level=saved;else{const legacy=localStorage.getItem('atlas-theme');level=legacy==='light'?5:legacy==='cool'?2:legacy==='warm'?4:2}}catch{return}setThemeLevel(level,false)}
restoreThemePreference();
window.addEventListener('pageshow',restoreThemePreference);
window.addEventListener('storage',e=>{if(e.key===null||e.key==='atlas-theme-level'||e.key==='atlas-theme')restoreThemePreference()});
/* Desktop split-pane handle: drag to resize the industry map and its detail panel. */
const paneSplitter=document.createElement('div');paneSplitter.className='pane-splitter';paneSplitter.id='paneSplitter';paneSplitter.setAttribute('role','separator');paneSplitter.setAttribute('aria-orientation','vertical');paneSplitter.setAttribute('aria-label','拖曳調整產業地圖與資訊欄寬度');paneSplitter.setAttribute('aria-valuemin','320');paneSplitter.setAttribute('aria-valuemax','760');paneSplitter.tabIndex=0;paneSplitter.title='拖曳調整地圖與資訊欄寬度';
const mainLayout=document.querySelector('main'),panelLayout=document.querySelector('#panel');mainLayout.insertBefore(paneSplitter,panelLayout);
let paneRatio=null,savedPaneWidth=0;
try{const v=Number(localStorage.getItem('atlas-panel-ratio-v1'));if(v>=.15&&v<=.85)paneRatio=v;savedPaneWidth=Number(localStorage.getItem('atlas-panel-width'))}catch{}
function applyPaneRatio(){
 const width=mainLayout.getBoundingClientRect().width-16;if(width<=0)return;
 if(paneRatio===null){paneRatio=Math.max(.15,Math.min(.85,(savedPaneWidth>0?savedPaneWidth:460)/width))}
 mainLayout.style.setProperty('--workspace-share',(1-paneRatio)+'fr');mainLayout.style.setProperty('--panel-share',paneRatio+'fr');
 paneSplitter.setAttribute('aria-valuemin','15');paneSplitter.setAttribute('aria-valuemax','85');paneSplitter.setAttribute('aria-valuenow',String(Math.round(paneRatio*100)));paneSplitter.setAttribute('aria-valuetext','左 '+Math.round((1-paneRatio)*100)+'%、右 '+Math.round(paneRatio*100)+'%');
}
function savePaneRatio(){try{localStorage.setItem('atlas-panel-ratio-v1',String(paneRatio))}catch{}}
function setPaneWidth(clientX){const rect=mainLayout.getBoundingClientRect(),width=rect.width-16;if(width<=0)return;paneRatio=Math.max(.15,Math.min(.85,(rect.right-clientX)/width));applyPaneRatio();savePaneRatio()}
applyPaneRatio();
let paneDrag=null;
paneSplitter.addEventListener('pointerdown',e=>{
 if(e.button!==0||paneDrag||matchMedia('(max-width:600px), (min-width:601px) and (max-width:1100px) and (orientation:portrait) and (pointer:coarse)').matches)return;
 const width=mainLayout.getBoundingClientRect().width-16;if(width<=0)return;
 e.preventDefault();e.stopPropagation();paneDrag={id:e.pointerId,x:e.clientX,width,ratio:paneRatio??.4};paneSplitter.setPointerCapture(e.pointerId);paneSplitter.classList.add('dragging');
});
paneSplitter.addEventListener('pointermove',e=>{
 const d=paneDrag;if(!d||e.pointerId!==d.id)return;
 if(e.pointerType==='mouse'&&!(e.buttons&1)){endPaneDrag(e);return}
 e.preventDefault();e.stopPropagation();paneRatio=Math.max(.15,Math.min(.85,d.ratio-(e.clientX-d.x)/d.width));applyPaneRatio();
});
function endPaneDrag(e={}){const d=paneDrag;if(!d||(e.pointerId!=null&&e.pointerId!==d.id))return;paneDrag=null;paneSplitter.classList.remove('dragging');if(paneSplitter.hasPointerCapture(d.id))paneSplitter.releasePointerCapture(d.id);savePaneRatio()}
paneSplitter.addEventListener('pointerup',endPaneDrag);paneSplitter.addEventListener('pointercancel',endPaneDrag);paneSplitter.addEventListener('lostpointercapture',endPaneDrag);
window.addEventListener('blur',()=>endPaneDrag());document.addEventListener('visibilitychange',()=>{if(document.hidden)endPaneDrag()});
paneSplitter.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();paneRatio=Math.max(.15,Math.min(.85,(paneRatio??.4)+(e.key==='ArrowLeft'?.02:-.02)));applyPaneRatio();savePaneRatio()}});
window.addEventListener('resize',()=>{endPaneDrag();applyPaneRatio()});
if(typeof ResizeObserver==='function')new ResizeObserver(applyPaneRatio).observe(mainLayout);

document.addEventListener('click',e=>{const theme=e.target.closest('[data-theme-cycle]');if(theme)setThemeLevel(themeLevels[(themeLevels.indexOf(Number(document.documentElement.dataset.themeLevel))+1)%themeLevels.length]);const cm=e.target.closest('[data-chart-market]');if(cm){chartMarket=cm.dataset.chartMarket;renderResearch()}const gm=e.target.closest('[data-market]');if(gm&&gm.dataset.market!=='all'){chartMarket=gm.dataset.market;renderResearch()}const cp=e.target.closest('[data-chart-period]');if(cp){chartPeriod=+cp.dataset.chartPeriod;sharedPriceRange={mode:'days',days:Math.round(chartPeriod*7/5)};try{localStorage.setItem('atlas-price-range-v1',JSON.stringify(sharedPriceRange))}catch{}tradeViewportStore.clear();renderResearch();if(selectedCompany)renderPanel()}if(e.target.closest('[data-close-panel]')){active=null;selectedCompany=null;renderAll()}if(matchMedia('(max-width:600px), (min-width:601px) and (max-width:1100px) and (orientation:portrait) and (pointer:coarse)').matches){if(e.target.closest('[data-company]'))requestAnimationFrame(()=>$('.stock-terminal')?.scrollIntoView({behavior:'instant',block:'start'}));else if(e.target.closest('[data-chain],[data-jump],[data-back]'))$('#panel').scrollIntoView({behavior:'smooth',block:'start'})}});
active='memory';renderAll();
(async()=>{try{const r=await (window.atlasOpening||Promise.resolve()).then(()=>bootJson('snapshot',{priority:'low'}));{const d=r;mergeQuoteObservations(unpackBootQuotes(d));for(const [k,v] of Object.entries(d.fundamentals||{})){if(Object.keys(v.values||{}).length)fundamentals[k]=mergeFinancialPayload(v,fundamentals[k]||{})}renderAll()}}catch{}})();
setTimeout(()=>loadQuotes(),0);
