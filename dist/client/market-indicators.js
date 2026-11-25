/* Indicators use the selected candle interval and full warm-up history. */
function marketIndicatorData(state){
 const signature=state.all;
 if(state.marketTechnical?.signature!==signature)state.marketTechnical={signature,data:calculateTechnicalHistory(state.all,false)};
 return state.marketTechnical.data;
}
function marketIndicatorPanels(state){
 const series=marketIndicatorData(state),bars=state.all.slice(state.start,state.start+state.count),x=i=>16+(i+.5)*808/bars.length;
 return ['macd','kd'].map(key=>{
  const by=new Map(series[key].map(p=>[p.date,p])),points=bars.map(b=>by.get(b.date)),known=points.filter(Boolean),macd=key==='macd',values=known.flatMap(p=>macd?[p.value,p.dif,p.dea]:[p.value,p.d]),lo=macd?Math.min(0,...values):0,hi=macd?Math.max(0,...values):100,span=hi-lo||1,y=v=>10+(hi-v)/span*78;
  const path=field=>{let d='',started=false;points.forEach((p,i)=>{if(!finite(p?.[field])){started=false;return}d+=(started?'L':'M')+x(i).toFixed(2)+','+y(p[field]).toFixed(2)+' ';started=true});return d};
  return `<section class="market-chip-panel market-indicator-panel" data-market-indicator="${key}"><h3>${macd?'MACD（12／26／9）':'KD（9／3／3）'} <span data-indicator-value></span></h3><small data-indicator-date></small><svg data-market-chip="${key}" viewBox="0 0 900 110" preserveAspectRatio="none" aria-label="${key.toUpperCase()}，與K線日期對齊">${(macd?[lo,0,hi]:[20,50,80]).map(v=>`<line class="chart-grid" x1="16" x2="824" y1="${y(v)}" y2="${y(v)}"/><text x="832" y="${y(v)+4}">${decimal(v,macd?2:0)}</text>`).join('')}${macd?points.map((p,i)=>p?`<rect x="${x(i)-Math.max(.5,808/bars.length*.3)}" y="${Math.min(y(0),y(p.value))}" width="${Math.max(1,808/bars.length*.6)}" height="${Math.max(.5,Math.abs(y(p.value)-y(0)))}" fill="${p.value>=0?'var(--rise)':'var(--fall)'}"/>`:'').join(''):''}<path d="${path(macd?'dif':'value')}" fill="none" stroke="#dca52e" stroke-width="2"/><path d="${path(macd?'dea':'d')}" fill="none" stroke="#a184df" stroke-width="2"/><line class="market-indicator-cursor" y1="8" y2="92" stroke="var(--accent)" stroke-dasharray="4 4"/><text x="16" y="107">${bars[0]?.date||''}</text><text x="824" y="107" text-anchor="end">${bars.at(-1)?.date||''}</text></svg></section>`;
 }).join('');
}
function inspectMarketIndicators(state,root){
 const bars=state.all.slice(state.start,state.start+state.count),index=chartClamp(state.cursor??bars.length-1,0,bars.length-1),date=bars[index]?.date,data=marketIndicatorData(state),x=16+(index+.5)*808/bars.length;
 for(const panel of root.querySelectorAll('[data-market-indicator]')){const key=panel.dataset.marketIndicator,p=data[key].find(p=>p.date===date);panel.querySelector('[data-indicator-value]').textContent=technicalReadout('chips:'+key,p);panel.querySelector('[data-indicator-date]').textContent=(date||'')+(p?'':' · 歷史不足');const line=panel.querySelector('.market-indicator-cursor');line.setAttribute('x1',x);line.setAttribute('x2',x)}
}
const marketTechnicalPaintChips=marketPaintChips;
marketPaintChips=function(market=overviewMarket,host=marketDialog.querySelector('.market-chip-host'),id=overviewChartId){marketTechnicalPaintChips(market,host,id);const state=tradeChartStore.get(id);if(!state)return;host.querySelectorAll('[data-market-indicator]').forEach(n=>n.remove());host.insertAdjacentHTML('beforeend',marketIndicatorPanels(state));inspectMarketIndicators(state,host)};
const marketTechnicalInspect=updateInspection;
updateInspection=function(g){marketTechnicalInspect(g);const state=tradeChartStore.get(g.id);if(!state)return;const root=tradeChartElement(g.id)?.closest('.market-compare-pane,.global-market-detail')||marketDialog;if(root?.contains(tradeChartElement(g.id)))inspectMarketIndicators(state,root)};
function paintGlobalIndicators(){const id=overseasHost.querySelector('[data-trade-chart]')?.dataset.tradeChart,state=tradeChartStore.get(id);if(!state)return;let host=overseasHost.querySelector('.global-indicators');if(!host){host=document.createElement('div');host.className='global-indicators';overseasHost.querySelector('.global-market-chart').after(host)}const key=[state.all,state.start,state.count,state.interval];if(!host.marketSignature||key.some((v,i)=>v!==host.marketSignature[i])){host.innerHTML=marketIndicatorPanels(state);host.marketSignature=key}inspectMarketIndicators(state,host)}
const indicatorBenchmarkPaint=paintBenchmark;
paintBenchmark=function(id){
 const priorId=overseasHost.querySelector('[data-trade-chart]')?.dataset.tradeChart,prior=tradeChartStore.get(priorId);
 if(prior&&(prior.pointers?.size||touchInspection?.id===priorId&&touchInspection.active))return;
 const same=overseasHost.dataset.benchmarkId===id&&prior?.interval===overviewInterval,range=same?{date:prior.all[prior.start]?.date,count:prior.count,right:prior.start+prior.count>=prior.all.length}:null;
 if(same&&benchmarkCache.get(id)?.data){
  const data=benchmarkCache.get(id).data;
  const next=marketAggregateBars(data.bars,overviewInterval);if(prior.all===next)return;prior.all=next;prior.count=Math.min(range.count,prior.all.length);prior.start=range.right?Math.max(0,prior.all.length-prior.count):Math.max(0,prior.all.findIndex(b=>b.date===range.date));
  overseasHost.querySelector('.global-market-quote').outerHTML=benchmarkQuoteMarkup(id,data);
  scheduleTradeChart(priorId);return;
 }
 indicatorBenchmarkPaint(id);overseasHost.dataset.benchmarkId=id;
 const nextId=overseasHost.querySelector('[data-trade-chart]')?.dataset.tradeChart,next=tradeChartStore.get(nextId);
 if(priorId&&priorId!==nextId)tradeChartStore.delete(priorId);
 if(range&&next){next.count=Math.min(range.count,next.all.length);next.start=range.right?Math.max(0,next.all.length-next.count):Math.max(0,next.all.findIndex(b=>b.date===range.date));scheduleTradeChart(nextId)}
 paintGlobalIndicators();
};
const indicatorChartRender=renderTradeChart;
renderTradeChart=function(id){indicatorChartRender(id);if(id===overseasHost.querySelector('[data-trade-chart]')?.dataset.tradeChart)paintGlobalIndicators()};
overseasHost.addEventListener('pointermove',event=>{if(event.pointerType!=='mouse'||event.buttons)return;const svg=event.target.closest('[data-market-chip]'),id=overseasHost.querySelector('[data-trade-chart]')?.dataset.tradeChart;if(svg&&id)updateInspection({id,x:event.clientX,y:event.clientY,chip:svg})});

function visibleMarketReturn(state){
 const bars=state?.all?.slice(state.start,state.start+state.count)||[],first=bars[0],last=bars.at(-1);
 return first&&last&&finite(first.c)&&first.c>0&&finite(last.c)?{value:(last.c/first.c-1)*100,from:first.date,to:last.date}:null;
}
function paintMarketRangeReturn(id){
 const state=tradeChartStore.get(id),chart=tradeChartElement(id);if(!chart||!marketDialog.contains(chart))return;
 const pane=chart.closest('.market-compare-pane,.global-market-detail'),root=pane||marketPinned,quote=root.querySelector('.market-compare-quote,.global-market-quote,.market-quote');if(!quote)return;
 let label=quote.querySelector('.market-range-return');if(!label){label=document.createElement('span');label.className='market-range-return';quote.querySelector('strong')?.after(label)}
 const result=visibleMarketReturn(state);label.className='market-range-return '+(result?tone(result.value):'neutral');label.textContent=result?'區間 '+signed(result.value):'區間 —';label.title=result?`${result.from}～${result.to}：可見第一根收盤至最後一根收盤的漲跌幅`:'此範圍資料不足';
 const daily=[...quote.children].find(n=>n.tagName==='SPAN'&&!n.classList.contains('market-range-return'));if(daily){daily.classList.add('market-daily-return');daily.textContent='當日 '+daily.textContent.replace(/^當日\s*/, '');daily.title='最新交易日漲跌幅（相較前一交易日收盤）'}
}
const rangeMarketRender=renderTradeChart;
renderTradeChart=function(id){rangeMarketRender(id);paintMarketRangeReturn(id)};
