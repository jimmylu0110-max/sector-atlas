function pairContextText(co,key,date){
 if(!date)return '資料不足';
 if(['foreign','trust'].includes(key)){const c=rankFlowSummary(companyFlow(co,key).filter(r=>r.date<=date),(quoteFor(co)?.bars||[]).filter(r=>r.date<=date));return `淨買超${c.level?.label||'—'} · 週${c.weekMove?.label||'—'} 月${c.move?.label||'—'}`}
 const rows=analysisSeries(co,'chips:'+key).filter(r=>r.date<=date),last=rows.at(-1);if(!last)return '持股— · 週— 月—';
 const history=rows.filter(r=>r.date<last.date&&Date.parse(last.date)-Date.parse(r.date)<=366*86400000),delta=(r,n)=>{const t=Date.parse(r.date)-n*86400000,b=rows.findLast(p=>Date.parse(p.date)<=t);return b&&t-Date.parse(b.date)<=4*86400000?r.value-b.value:null},level=rankContextLevel(last.value,history.map(r=>r.value)),week=rankContextMove(delta(last,7),history.map(r=>delta(r,7))),month=rankContextMove(delta(last,28),history.map(r=>delta(r,28)));
 return `持股${level?.label||'—'} · 週${week?.label||'—'} 月${month?.label||'—'}`;
}
const rawPairContextText=pairContextText,pairContextMemo=new Map();
pairContextText=function(co,key,date){const id=co.yahoo+':'+key+':'+date,old=pairContextMemo.get(id);if(old&&Date.now()-old.time<30000)return old.text;const text=rawPairContextText(co,key,date);if(pairContextMemo.size>512)pairContextMemo.clear();pairContextMemo.set(id,{text,time:Date.now()});return text};
function pairContextColored(text){return esc(text).replace(/大增|小增|持平|小減|大減|極高|偏高|中等|偏低|極低/g,label=>{const tone=({'大增':'up','小增':'up-small','持平':'flat','小減':'down-small','大減':'down','極高':'up','偏高':'up-small','中等':'mid','偏低':'down-small','極低':'down'})[label];return `<b class="chip-${tone}">${label}</b>`})}
function pairContextLine(co,group,date){if(group==='flows')return ['foreign','trust'].map(key=>{const c=holdingStats(holdingRows(co),key,date);return '<span>'+(date&&c.row?.date===date?holdingCaption(c):'')+'</span>'}).join('');return pairedChipGroups[group].keys.map((key,i)=>`<span title="${esc(date||'')}；${esc(pairedChipGroups[group].labels[i])}；高低相對自身歷史，週／月依原分級規則">${pairContextColored(pairContextText(co,key,date))}</span>`).join('')}
const contextPairedCard=pairedChipCard;pairedChipCard=function(co,id,group){const s=analysisState(),bars=s?.all.slice(s.start,s.start+s.count)||[],date=bars[s?.cursor??bars.length-1]?.date;return contextPairedCard(co,id,group).replace(/<div class="paired-chip-date">[\s\S]*?<\/div>/,`<div class="paired-chip-date paired-context-line">${pairContextLine(co,group,date)}</div>`)};
const contextPairedInspect=updateInspection;updateInspection=function(g){contextPairedInspect(g);const root=tradeChartElement(g.id)?.closest('.stock-terminal'),co=analysisCompany(),s=tradeChartStore.get(g.id);if(!root||!co||!s)return;const date=s.all[s.start+(s.cursor??s.count-1)]?.date;for(const node of root.querySelectorAll('[data-chip-pair]')){const line=node.querySelector('.paired-chip-date');if(line)line.innerHTML=pairContextLine(co,node.dataset.chipPair,date)}};
const dailyPeHistory=new Map(),dailyPePending=new Set();
async function loadDailyPeHistory(co){if(co.market!=='TW'||dailyPePending.has(co.yahoo)||Date.now()-(dailyPeHistory.get(co.yahoo)?.attempt||0)<300000)return;dailyPePending.add(co.yahoo);if(!dailyPeHistory.get(co.yahoo)?.rows?.length){try{const a=await fetch('/valuation-series/'+encodeURIComponent(co.yahoo)+'.json');if(a.ok){const seed=await a.json();if(seed.rows?.length){dailyPeHistory.set(co.yahoo,{rows:seed.rows});document.querySelectorAll('.financial-summary').forEach(root=>{if(root.dataset.financialSymbol===co.yahoo)refreshPeInline(root,co)})}}}catch{}}try{const r=await fetch('/api/valuation-history?symbol='+encodeURIComponent(co.yahoo),{signal:AbortSignal.timeout(45000)});const d=await r.json();if(!r.ok||!d.rows?.length)throw Error();dailyPeHistory.set(co.yahoo,{...d,attempt:Date.now()})}catch{dailyPeHistory.set(co.yahoo,{...dailyPeHistory.get(co.yahoo),attempt:Date.now(),refreshStatus:'upstream_unavailable'})}finally{dailyPePending.delete(co.yahoo);document.querySelectorAll('.financial-summary').forEach(root=>{if(root.dataset.financialSymbol===co.yahoo)refreshPeInline(root,co)})}}
function dailyPeSamples(co){const byDate=new Map((quoteFor(co)?.bars||[]).map(b=>[b.date,b.c]));return (dailyPeHistory.get(co.yahoo)?.rows||[]).filter(r=>r.value>0&&(r.price||byDate.get(r.date))>0).map(r=>({...r,price:r.price||byDate.get(r.date),eps:(r.price||byDate.get(r.date))/r.value,basis:'daily'}))}
function historicalValuationPercentile(co){
 const daily=dailyPeSamples(co);if(daily.length>=60)return {current:peRatio(co),samples:daily,percentile:null,basis:'daily'};
 const f=fundamentals[co.yahoo]||{},q=quoteFor(co),current=peRatio(co),rows=[...new Map((f.quarterly?.DilutedEPS||[]).filter(r=>finite(r.value)).map(r=>[r.date,r])).values()].sort((a,b)=>a.date.localeCompare(b.date)),bars=(q?.bars||[]).slice().sort((a,b)=>a.date.localeCompare(b.date)),samples=[];
 for(let i=3;i<rows.length;i++){const four=rows.slice(i-3,i+1),end=rows[i].date;if(four.some((r,j)=>r.currency!==q?.currency||(j&&((Date.parse(r.date)-Date.parse(four[j-1].date))/86400000<60||(Date.parse(r.date)-Date.parse(four[j-1].date))/86400000>120))))continue;const eps=four.reduce((s,r)=>s+r.value,0),price=bars.findLast(b=>b.date<=end);if(eps>0&&price?.c>0&&Date.parse(end)-Date.parse(price.date)<=7*86400000)samples.push({date:end,value:price.c/eps,eps,price:price.c})}
 const p=finite(current)&&current>0&&samples.length>=8?100*(samples.filter(r=>r.value<current).length+samples.filter(r=>r.value===current).length*.5)/samples.length:null;return {current,samples,percentile:p};
}
const peHistoryOpen=new Set(),peHistoryCursor=new Map();
const contextValuationMarkup=valuationMarkup;valuationMarkup=function(co){return contextValuationMarkup(co).replace('<div><small>TTM本益比</small>',`<div role="button" tabindex="0" data-pe-history="${esc(co.yahoo)}" aria-expanded="${peHistoryOpen.has(co.yahoo)}" title="點擊展開估值歷史"><small>TTM本益比</small>`)};
function peHistoricalRows(co){const rows=historicalValuationPercentile(co).samples;return rows.map((r,i)=>{const past=rows.slice(0,i+1),minimum=r.basis==='daily'?60:8;return {...r,count:past.length,percentile:past.length>=minimum?100*(past.filter(x=>x.value<r.value).length+.5*past.filter(x=>x.value===r.value).length)/past.length:null}})}
function peHistoryReadout(row){return row?`${esc(row.date)} · 本益比 <b>${decimal(row.value,2)} 倍</b> · ${finite(row.percentile)?`截至該期 <b>${decimal(row.percentile,1)} 百分位</b>`:`百分位：樣本 ${row.count}/${row.basis==='daily'?60:8} ${row.basis==='daily'?'日':'季'}，尚不足`}（${row.basis==='daily'?'官方每日本益比':'期末回算'}）`:'沒有同幣別、連續四季正 EPS 與期末股價的可比資料。'}
function peRiverMarkup(co,rows,current){
 if(rows.length<8)return '<div class="chart-empty">本益比河流圖：有效歷史至少需 8 季，目前 '+rows.length+' 季；不以預估 EPS 或缺值補畫。</div>';
 const sorted=rows.map(r=>r.value).sort((a,b)=>a-b),quantile=p=>{const n=(sorted.length-1)*p,i=Math.floor(n);return sorted[i]+(sorted[Math.min(i+1,sorted.length-1)]-sorted[i])*(n-i)},multiples=[.1,.3,.5,.7,.9].map(quantile),colors=['#269d8e','#63b5ac','#bda43a','#e69a3e','#e56878'];
 const W=680,L=58,R=28,T=24,H=220,B=28,x=i=>L+i*(W-L-R)/(rows.length-1),max=Math.max(...rows.flatMap(r=>[r.price,r.eps*multiples[4]]))*1.12,y=v=>T+(1-v/max)*(H-T-B),line=fn=>rows.map((r,i)=>(i?'L':'M')+x(i).toFixed(2)+','+y(fn(r)).toFixed(2)).join(' ');
 const bands=multiples.slice(0,-1).map((m,j)=>{const top=line(r=>r.eps*multiples[j+1]),bottom=rows.map((r,i)=>[x(i),y(r.eps*m)]).reverse().map(([a,b])=>'L'+a.toFixed(2)+','+b.toFixed(2)).join(' ');return '<path d="'+top+' '+bottom+' Z" fill="'+colors[j]+'" opacity=".16"/>'}).join('');
 return `<h4>本益比河流圖（財報期末回算）</h4>${riverPosition(rows,current)}<div class="pe-river-legend">${multiples.map((m,j)=>`<span style="color:${colors[j]}">P${[10,30,50,70,90][j]}：${decimal(m,1)} 倍</span>`).join('')}<span>實線：季末股價</span></div><div class="river-inspect-label" style="min-height:2.8em;font-size:.85em;font-variant-numeric:tabular-nums">滑鼠移入或長按後左右滑動，查看估值。</div><svg class="pe-river-chart" style="touch-action:pan-y;user-select:none;-webkit-touch-callout:none;cursor:crosshair" viewBox="0 0 ${W} ${H}" role="group" aria-label="季末股價與五條本益比估值帶">${[0,.5,1].map(t=>`<line class="chart-grid" x1="${L}" x2="${W-R}" y1="${y(max*t)}" y2="${y(max*t)}"/><text x="${L-8}" y="${y(max*t)+4}" text-anchor="end">${decimal(max*t,1)}</text>`).join('')}${bands}${multiples.map((m,j)=>`<path d="${line(r=>r.eps*m)}" stroke="${colors[j]}" fill="none" stroke-width="1.5"/>`).join('')}<path d="${line(r=>r.price)}" stroke="var(--text)" fill="none" stroke-width="2.5"/>${rows.map((r,i)=>`<circle data-pe-point="${i}" data-river-point="${i}" data-details="${esc(r.date)}｜收盤 ${decimal(r.price,2)} · 本益比 ${decimal(r.value,2)} 倍 · 歷史百分位 ${Number.isFinite(r.percentile)?decimal(r.percentile,1)+'%（'+riverTier(r.percentile)+'）':'樣本不足'}" data-bands="${multiples.map((m,j)=>'P'+[10,30,50,70,90][j]+'：'+decimal(r.eps*m,2)).join('　')}" tabindex="0" role="button" aria-label="${esc(r.date)}，季末股價${decimal(r.price,2)}，本益比${decimal(r.value,2)}倍" cx="${x(i)}" cy="${y(r.price)}" r="5" fill="var(--text)"/>`).join('')}<line data-river-guide hidden="" visibility="hidden" pointer-events="none" stroke="currentColor" stroke-dasharray="3 3" y1="${T}" y2="${H-B}"/><text x="${L}" y="${H-3}">${rows[0].date}</text><text x="${W-R}" y="${H-3}" text-anchor="end">${rows.at(-1).date}</text></svg><small>價格單位：${esc(quoteFor(co)?.currency||'原幣')}。估值帶＝各季 TTM EPS × 全部有效季度本益比的 P10／30／50／70／90；固定全區間倍數用於事後比較，不是當時預測或買賣訊號。下方百分位則只採截至該期資料。</small>`;
}
function riverTier(p){return !Number.isFinite(p)?'資料不足':p<10?'很便宜':p<30?'偏便宜':p<=70?'適中':p<=90?'偏貴':'很貴'}
function riverPosition(rows,current){
 const last=rows.at(-1),daily=last?.basis==='daily',useCurrent=!daily&&Number.isFinite(current)&&current>0;
 const p=useCurrent?100*(rows.filter(r=>r.value<current).length+.5*rows.filter(r=>r.value===current).length)/rows.length:last?.percentile;
 if(!Number.isFinite(p))return '';
 const label=riverTier(p),value=useCurrent?current:last.value;
 return `<div class="river-position"><div><small>${useCurrent?'目前估值':'最近有效估值'}</small> <strong>${label}</strong> · ${decimal(value,2)} 倍</div><div class="river-scale" aria-hidden="true"><i style="left:${p}%"></i></div><div class="river-ends"><span>便宜</span><span>適中</span><span>貴</span></div><small>相對本公司歷史：第 ${decimal(p,1)} 百分位 · ${rows.length} ${daily?'日':'季'}，截至 ${esc(last.date)}</small></div>`;
}
function peHistoryChart(co){
 const rows=peHistoricalRows(co),current=historicalValuationPercentile(co),W=680,L=58,R=28,width=W-L-R,x=i=>L+(rows.length===1?.5:i/(rows.length-1))*width;
 const hi=Math.max(1,...rows.map(r=>r.value))*1.12,y=v=>32+(1-v/hi)*132,yp=v=>218+(1-v/100)*82;
 const path=(key,scale)=>{let connected=false;return rows.map((r,i)=>{if(!finite(r[key])){connected=false;return ''}const cmd=connected?'L':'M';connected=true;return cmd+x(i).toFixed(1)+','+scale(r[key]).toFixed(1)}).join(' ')};
 const selected=rows.find(r=>r.date===peHistoryCursor.get(co.yahoo))||rows.at(-1);
 return `<header><b>本益比河流圖與歷史百分位</b><button type="button" data-pe-history-close>收合</button></header><div class="pe-current">目前本益比 ${finite(current.current)&&current.current>0?decimal(current.current,2)+' 倍':'不適用／資料不足'} · ${rows.length} 季有效歷史</div>${peRiverMarkup(co,rows,current.current)}${rows.length?`<svg viewBox="0 0 ${W} 334" class="pe-history-chart" role="group" aria-label="${esc(co.name)}本益比與截至各期歷史百分位"><text x="${L}" y="18">本益比（倍）</text>${[0,.5,1].map(t=>`<line class="chart-grid" x1="${L}" x2="${W-R}" y1="${y(hi*t)}" y2="${y(hi*t)}"/><text x="${L-8}" y="${y(hi*t)+4}" text-anchor="end">${decimal(hi*t,1)}</text>`).join('')}<path d="${path('value',y)}" fill="none" stroke="#38bdf8" stroke-width="2"/><text x="${L}" y="205">截至該期歷史百分位（至少8季）</text>${[0,50,100].map(t=>`<line class="chart-grid" x1="${L}" x2="${W-R}" y1="${yp(t)}" y2="${yp(t)}"/><text x="${L-8}" y="${yp(t)+4}" text-anchor="end">${t}%</text>`).join('')}<path d="${path('percentile',yp)}" fill="none" stroke="#b18aff" stroke-width="2"/>${rows.map((r,i)=>`<circle cx="${x(i)}" cy="${y(r.value)}" r="3" fill="#38bdf8"/>${finite(r.percentile)?`<circle cx="${x(i)}" cy="${yp(r.percentile)}" r="3" fill="#b18aff"/>`:''}<rect data-pe-point="${i}" tabindex="0" role="button" aria-label="${esc(r.date)}，本益比${decimal(r.value,2)}倍，${Number.isFinite(r.percentile)?decimal(r.percentile,1)+'百分位':'百分位資料不足'}" x="${Math.max(L,x(i)-width/Math.max(1,rows.length-1)/2)}" y="25" width="${rows.length===1?width:width/(rows.length-1)*(i===0||i===rows.length-1?.5:1)}" height="280" fill="transparent"/>`).join('')}<text x="${L}" y="328">${rows[0].date}</text>${rows.length>1?`<text x="${W-R}" y="328" text-anchor="end">${rows.at(-1).date}</text>`:''}</svg>`:'<div class="chart-empty">估值歷史資料不足；補齊連續四季 EPS 與對應股價後顯示。</div>'}<div class="pe-history-readout">${peHistoryReadout(selected)}</div><small>財報期末回算：季末收盤價 ÷ 當季及前三季稀釋 EPS。百分位只比較截至該期的有效樣本，同值採中位排名；不使用未來樣本。缺值、虧損與幣別不符不補零。因缺完整公告日歷史，這不是當時已公布資訊的每日估值。</small>`;
}
const quarterlyPeChart=peHistoryChart;peHistoryChart=function(co){let html=quarterlyPeChart(co);if(dailyPeSamples(co).length>=60){html=html.replaceAll('季末股價','同日收盤價').replaceAll('季末收盤價','同日收盤價').replaceAll('財報期末回算','每日歷史本益比').replaceAll('各季 TTM EPS','（同日收盤價÷來源本益比）').replaceAll('全部有效季度本益比','全部有效日資料本益比').replaceAll('季有效歷史','日有效歷史').replaceAll('至少8季','至少60日').replace(/<small>每日歷史本益比：季末[\s\S]*?<\/small>$/,'');html=html.replace(/<small>每日歷史本益比：同日[\s\S]*?<\/small>$/,'');html+='<small>來源：FinMind TaiwanStockPER，與同日原始收盤價對齊；不與季度稀釋 EPS 回算混用。估值帶是全區間事後比較；百分位僅採截至選取日資料。至少60個有效交易日。來源未回傳或無正本益比時不補零。</small>'}else if(co.market==='TW'){html+='<small>'+ (dailyPePending.has(co.yahoo)?'正在補查歷史本益比…':dailyPeHistory.get(co.yahoo)?.refreshStatus==='upstream_unavailable'?'歷史本益比來源未回傳，保留既有資料。':'每日本益比與同日股價尚未滿60筆。')+'</small>'}return html};
function refreshPeInline(root,co){
 let host=root.querySelector('.pe-history-inline');
 if(!peHistoryOpen.has(co.yahoo)){host?.remove();root.querySelector('[data-pe-history]')?.setAttribute('aria-expanded','false');return}
 if(!host){host=document.createElement('section');host.className='pe-history-inline';const anchor=root.querySelector('.financial-inline-detail')||root.querySelector('.operation-metrics');if(anchor)anchor.after(host);else root.append(host)}
 const html=peHistoryChart(co);if(host._markup!==html){host.innerHTML=html;host._markup=html}root.querySelector('[data-pe-history]')?.setAttribute('aria-expanded','true');
}
const peGridBase=financialMetricGrid;financialMetricGrid=function(co){const root=document.createElement('div');root.innerHTML=peGridBase(co);const summary=root.querySelector('.financial-summary');if(summary)refreshPeInline(summary,co);return root.innerHTML};
const peUpdateBase=updateSummaryValuation;updateSummaryValuation=function(root,co){peUpdateBase(root,co);refreshPeInline(root,co)};
function togglePeHistory(target,close=false){const root=target.closest('.financial-summary'),symbol=root?.dataset.financialSymbol,co=companyForSymbol(symbol);if(!root||!co)return;if(close||peHistoryOpen.has(symbol))peHistoryOpen.delete(symbol);else{peHistoryOpen.add(symbol);ensureCompanyFinancialData(co,true);loadDailyPeHistory(co);if(typeof loadWarmPriceHistory==='function')loadWarmPriceHistory(co)}refreshPeInline(root,co)}
document.addEventListener('click',e=>{const target=e.target.closest('[data-pe-history],[data-pe-history-close]');if(!target)return;e.preventDefault();e.stopImmediatePropagation();togglePeHistory(target,target.hasAttribute('data-pe-history-close'))},true);
document.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)&&e.target.matches('[data-pe-history]')){e.preventDefault();togglePeHistory(e.target)}});
function inspectPeHistory(target){const point=target.closest?.('[data-pe-point]'),root=point?.closest('.financial-summary'),co=root&&companyForSymbol(root.dataset.financialSymbol);if(!co)return;const row=peHistoricalRows(co)[Number(point.dataset.pePoint)];if(row){peHistoryCursor.set(co.yahoo,row.date);root.querySelector('.pe-history-readout').innerHTML=peHistoryReadout(row)}}
document.addEventListener('pointerover',e=>inspectPeHistory(e.target));document.addEventListener('focusin',e=>inspectPeHistory(e.target));document.addEventListener('click',e=>inspectPeHistory(e.target));
refreshAnalysisWorkspace();

/* Inspect the rendered samples, including while the finger is between points. */
(()=>{
 let press=null;
 function show(svg,p){
  const guide=svg.querySelector('[data-river-guide]'),label=svg.previousElementSibling;
  if(!p||!guide||!label)return;
  if(guide.dataset.index===p.dataset.riverPoint)return;
  guide.dataset.index=p.dataset.riverPoint;
  guide.removeAttribute('hidden');guide.setAttribute('visibility','visible');
  for(const a of ['x1','x2'])guide.setAttribute(a,p.getAttribute('cx'));
  label.replaceChildren(document.createTextNode(p.dataset.details),document.createElement('br'),document.createTextNode('估值帶價格　'+p.dataset.bands));
 }
 function at(svg,x,y){const m=svg.getScreenCTM();if(!m)return;const pt=svg.createSVGPoint();pt.x=x;pt.y=y;const local=pt.matrixTransform(m.inverse()).x;
  const pts=svg.querySelectorAll('[data-river-point]');if(!pts.length)return;
  const left=+pts[0].getAttribute('cx'),right=+pts[pts.length-1].getAttribute('cx');
  show(svg,pts[Math.max(0,Math.min(pts.length-1,Math.round((local-left)/(right-left)*(pts.length-1))))])
 }
 function end(){if(!press)return;const p=press;press=null;clearTimeout(p.timer);if(p.svg.hasPointerCapture?.(p.id))p.svg.releasePointerCapture(p.id)}
 document.addEventListener('pointerdown',e=>{const svg=e.target.closest?.('.pe-river-chart');if(!svg||e.pointerType==='mouse'||!e.isPrimary)return;end();
  const p=press={svg,id:e.pointerId,x:e.clientX,y:e.clientY,active:false};
  p.timer=setTimeout(()=>{if(press!==p||!svg.isConnected){end();return}p.active=true;svg.setPointerCapture(p.id);at(svg,p.x,p.y)},320)
 });
 document.addEventListener('pointermove',e=>{const p=press;if(p&&p.id===e.pointerId){if(p.active)at(p.svg,e.clientX,e.clientY);else if(Math.hypot(e.clientX-p.x,e.clientY-p.y)>9)end();return}
  const svg=e.target.closest?.('.pe-river-chart');if(svg&&e.pointerType==='mouse')at(svg,e.clientX,e.clientY)
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(type,e=>{if(press?.id===e.pointerId)end()});
 for(const type of ['focusin','click'])document.addEventListener(type,e=>{const p=e.target.closest?.('[data-river-point]');if(p)show(p.ownerSVGElement,p)});
 document.addEventListener('contextmenu',e=>{if(e.target.closest?.('.pe-river-chart'))e.preventDefault()});
})();

/* 本益比河流圖即時化：最新成交價÷TTM EPS 接成最後一點，開啟時每 5 秒自動更新；
   滑鼠停在圖上查看時暫停重畫，避免游標資訊跳掉。官方每日本益比公布後自動以官方值取代。 */
function livePeRow(co,rows){
 if(!rows?.length)return null;const q=quoteFor(co),pe=peRatio(co),price=typeof liveMetric==='function'?liveMetric(co,q).price:q?.price;
 if(!(finite(pe)&&pe>0&&finite(price)&&price>0))return null;
 const live=(typeof marketRankingQuotes==='object'?marketRankingQuotes[co.yahoo]:null)||(typeof intradayVolume==='object'?intradayVolume[co.yahoo]:null),date=live?.sessionDate||q?.date;
 if(!date||rows.at(-1).date>=date)return null;
 return {date,value:pe,price,eps:price/pe,live:true,basis:rows.at(-1).basis};
}
const livePeHistoryBase=historicalValuationPercentile;
historicalValuationPercentile=function(co){const r=livePeHistoryBase(co),row=livePeRow(co,r.samples);if(row)r.samples=[...r.samples,row];return r};
const livePeRefreshBase=refreshPeInline;
refreshPeInline=function(root,co){const host=root.querySelector('.pe-history-inline');if(host&&peHistoryOpen.has(co.yahoo)&&host.matches(':hover'))return;return livePeRefreshBase(root,co)};
setInterval(()=>{if(document.hidden)return;document.querySelectorAll('.financial-summary').forEach(root=>{const co=companyForSymbol(root.dataset.financialSymbol);if(!co||!peHistoryOpen.has(co.yahoo))return;loadDailyPeHistory(co);refreshPeInline(root,co)})},5000);
const livePeChartBase=peHistoryChart;
peHistoryChart=function(co){let html=livePeChartBase(co);const last=historicalValuationPercentile(co).samples.at(-1);if(last?.live){const t=(typeof marketRankingQuotes==='object'?marketRankingQuotes[co.yahoo]?.asOf:null);html=html.replace('<div class="pe-current">','<div class="pe-current"><span class="pe-live-badge">即時</span>')+`<small class="pe-live-note">最後一點為即時估算：最新成交價 ${decimal(last.price,2)} ÷ TTM EPS ${decimal(last.eps,2)} ＝ ${decimal(last.value,2)} 倍；每 5 秒更新，官方每日本益比公布後改用官方值。</small>`}return html};
(()=>{const st=document.createElement('style');st.textContent='.pe-live-badge{display:inline-block;margin-right:6px;padding:0 6px;border-radius:6px;background:var(--accent,#166b69);color:#fff;font-size:11px;font-weight:700;vertical-align:1px}.pe-live-note{display:block;margin-top:4px;opacity:.75}';document.head.append(st)})();
/* 河流圖＋歷史百分位合成一張圖；拿掉重複的本益比走勢圖；股價線變細 */
const peMergeBase=peHistoryChart;
peHistoryChart=function(co){
 let html=peMergeBase(co);
 html=html.replace(/<svg[^>]*class="pe-history-chart"[\s\S]*?<\/svg>/,'');
 html=html.replace(/r="5" fill="var\(--text\)"/g,'r="5" fill="transparent"').replace('stroke="var(--text)" fill="none" stroke-width="2.5"','stroke="var(--text)" fill="none" stroke-width="1.4"');
 const rows=peHistoricalRows(co);
 if(rows.length>=8){const W=680,L=58,R=28,T=24,H=220,B=28,x=i=>L+i*(W-L-R)/(rows.length-1),yp=v=>T+(1-v/100)*(H-T-B);let d='',on=false;rows.forEach((r,i)=>{if(!finite(r.percentile)){on=false;return}d+=(on?'L':'M')+x(i).toFixed(1)+','+yp(r.percentile).toFixed(1);on=true});
  const overlay=`<g class="pe-pct-overlay" pointer-events="none"><path d="${d}" fill="none" stroke="#b18aff" stroke-width="1.3" opacity=".85"/>${[0,50,100].map(v=>`<text x="${W-R-3}" y="${yp(v)+(v===100?10:v===0?-3:4)}" text-anchor="end" fill="#b18aff" style="font-size:10px">${v}%</text>`).join('')}</g>`;
  html=html.replace(/(<svg class="pe-river-chart"[\s\S]*?)(<\/svg>)/,(_,a,b)=>a+overlay+b);
  html=html.replace('<span>實線：同日收盤價</span>','<span>黑線：同日收盤價（左軸）</span><span style="color:#b18aff">紫線：截至當日的歷史百分位（右軸）</span>').replace('<span>實線：季末股價</span>','<span>黑線：季末股價（左軸）</span><span style="color:#b18aff">紫線：截至當期的歷史百分位（右軸）</span>');}
 return html.replace(/來源：FinMind TaiwanStockPER，與同日原始收盤價對齊/,'來源：證交所／櫃買中心官方個股日本益比，與同日收盤價對齊').replace('（官方每日本益比）','（官方每日本益比）');
};
