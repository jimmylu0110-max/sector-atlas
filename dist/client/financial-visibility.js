const forecastValuations=new Map(readSavedMarket('forecasts',[]));
fetch('/forecast-snapshot.json').then(r=>r.ok?r.json():null).then(data=>{for(const [symbol,row] of Object.entries(data?.forecasts||{})){const current=forecastValuations.get(symbol);if(current?.status==='ok'&&current.fetchedAt>row.fetchedAt)continue;forecastValuations.set(symbol,{...row,_attemptAt:0});const co=companyForSymbol(symbol);if(co)refreshForecastCards(co)}}).catch(()=>{});
function loadForecastValuation(co,force=false){
 const prior=forecastValuations.get(co.yahoo),age=Date.now()-(prior?._attemptAt||0);if(prior?.status==='loading'||(!force&&prior&&age<(prior.status==='ok'&&!prior.refreshError?900000:60000)))return;
 forecastValuations.set(co.yahoo,{...(prior||{}),status:'loading',_attemptAt:Date.now()});
 fetch('/api/forecast?symbol='+encodeURIComponent(co.yahoo),{signal:AbortSignal.timeout(30000)}).then(async r=>{if(!r.ok)throw Error('forecast unavailable');return r.json()}).then(data=>{forecastValuations.set(co.yahoo,{...(data.status==='ok'?data:forecastValuations.get(co.yahoo)?.eps!=null?{...forecastValuations.get(co.yahoo),status:'ok',refreshError:true}:data),_attemptAt:Date.now()});refreshForecastCards(co)}).catch(()=>{forecastValuations.set(co.yahoo,{...(forecastValuations.get(co.yahoo)?.eps!=null?{...forecastValuations.get(co.yahoo),status:'ok',refreshError:true}:{status:'unavailable'}),_attemptAt:Date.now()});refreshForecastCards(co)});
}
function refreshForecastCards(co){
 writeSavedMarket('forecasts',[...forecastValuations].filter(([,v])=>v?.status==='ok'));document.querySelectorAll('.financial-summary').forEach(summary=>{if(summary.dataset.financialSymbol===co.yahoo)updateSummaryValuation(summary,co)})}
function ensureCompanyFinancialData(co,force=false){
 if(!co)return;const pending=financialRequestQueue.findIndex(job=>job.symbol===co.yahoo);if(pending>0)financialRequestQueue.unshift(financialRequestQueue.splice(pending,1)[0]);
 if(!fundPending.has(co.yahoo)){if(force&&fundamentals[co.yahoo])fundamentals[co.yahoo]._attemptAt=0;const c=chain.find(c=>c.id===co.groupId);if(c&&needsFundamentals(co))loadFundamentals(c,[co])}
 loadForecastValuation(co,force);
}
/* The same financial cards stay inside the stock terminal in compact and expanded layouts. */
function valuationMarkup(co){
 const f=fundamentals[co.yahoo],e=valuationEps(co),eps=e.value,currency=e.currency,q=quoteFor(co),price=liveMetric(co,q).price;
 const pe=finite(price)&&finite(eps)&&eps>0&&currency===q?.currency?price/eps:null;
 const peers=uniqCompanies().filter(x=>x.groupId===co.groupId&&x.market===co.market).map(peRatio).filter(finite).sort((a,b)=>a-b),median=peers.length?(peers[Math.floor((peers.length-1)/2)]+peers[Math.ceil((peers.length-1)/2)])/2:null;
 if(co.market!=='TW'&&!finite(pe)&&!(finite(eps)&&eps<=0)&&!finite(median))return '';
 return `<div class="valuation-metrics">${co.market!=='TW'&&!finite(pe)&&!(finite(eps)&&eps<=0)?'':`<div><small>TTM本益比</small><strong>${finite(pe)?decimal(pe,1)+'倍':finite(eps)&&eps<=0?'虧損不適用':'—'}</strong></div>`}${co.market!=='TW'&&!finite(median)?'':`<div><small>同板塊中位本益比</small><strong>${finite(median)?decimal(median,1)+'倍':'—'}</strong></div>`}${typeof financialUpdateMarkup==='function'?financialUpdateMarkup(co):''}</div>`;
}
function forecastTileMarkup(co){
 loadForecastValuation(co);const f=forecastValuations.get(co.yahoo),price=liveMetric(co,quoteFor(co)).price,pe=f?.eps>0&&finite(price)&&price>0&&(!f.currency||f.currency===quoteFor(co)?.currency)?price/f.eps:null;
 if(co.market!=='TW'&&!finite(pe))return '';
 return `<div class="financial-tile forward-valuation" data-forecast-tile title="股價除以市場預估年度EPS；與歷史稀釋EPS不同口徑"><small>預估本益比${f?.year?'<span class="financial-date">（'+esc(f.year)+'）</span>':''}</small><strong>${finite(pe)?decimal(pe,1)+'倍':'—'}</strong><small>${f?.eps>0?'預估 EPS '+decimal(f.eps,2)+'元':f?.status==='loading'?'載入預估EPS':'來源未提供預估EPS'}</small><small>${esc(f?.source||'Yahoo Finance 分析師預估')+(f?.fetchedAt?' · 查詢 '+esc(f.fetchedAt.slice(0,10)):'')}</small></div>`;
}
function updateSummaryValuation(summary,co){
 const markup=valuationMarkup(co),existing=summary.querySelector('.valuation-metrics');
 if(summary.cachedValuation!==markup){if(existing)existing.outerHTML=markup;else summary.insertAdjacentHTML('afterbegin',markup);summary.cachedValuation=markup}
 const forecastMarkup=forecastTileMarkup(co),tile=summary.querySelector('[data-forecast-tile]');
 if(summary.cachedForecast!==forecastMarkup){if(tile)tile.outerHTML=forecastMarkup;else summary.querySelector('.operation-metrics')?.insertAdjacentHTML('beforeend',forecastMarkup);summary.cachedForecast=forecastMarkup}
}
const valuationFinancialGrid=financialMetricGrid;
financialMetricGrid=function(co){return valuationFinancialGrid(co).replace('<div class="operation-metrics',valuationMarkup(co)+'<div class="operation-metrics').replace('</div><div id="financial-detail-',forecastTileMarkup(co)+'</div><div id="financial-detail-')};
function placeTerminalFinancialCards(){
 const terminal=document.querySelector('.stock-terminal'),co=analysisCompany(),sidebar=terminal?.querySelector('.broker-finance-pane');if(!co||!sidebar)return;ensureCompanyFinancialData(co);if(typeof loadMonthlyRevenue==='function')loadMonthlyRevenue(co);if(typeof loadWarmPriceHistory==='function')loadWarmPriceHistory(co);
 let external=document.querySelector('.stock-financial-outside');
 if(!external){external=document.createElement('section');external.className='stock-financial-outside';external.innerHTML='<h3>財務數據與估值</h3><div class="external-finance-modules"></div>';const anchor=document.getElementById('terminal-anchor');if(terminalExpanded&&anchor)anchor.after(external);else terminal.after(external)}
 external.hidden=terminalExpanded;const target=terminalExpanded?sidebar:external;
 let summary=Array.from(document.querySelectorAll('.financial-summary')).find(x=>x.dataset.financialSymbol===co.yahoo);
 const payload=fundamentals[co.yahoo];const signature=JSON.stringify({financial:payload?{values:payload.values,quarterly:payload.quarterly,trailing:payload.trailing,report:payload.publishedReport,checkedAt:payload._checkedAt||payload.fetchedAt,error:payload.error}:null,monthly:monthlyRevenueCache[co.symbol]});
 if(!summary||summary.dataset.financialPayload!==signature){const host=document.createElement('div');host.innerHTML=financialMetricGrid(co);const next=host.firstElementChild;next.dataset.financialPayload=signature;if(summary)summary.replaceWith(next);summary=next}
 updateSummaryValuation(summary,co);
 const previousParent=summary.parentElement;
 if(summary.parentElement!==target){if(terminalExpanded)sidebar.prepend(summary);else external.querySelector('h3').after(summary)}
 const modules=external.querySelector('.external-finance-modules');if(modules)modules.remove();
 if(previousParent?.matches('.company-growth-card')&&!previousParent.children.length)previousParent.remove();
}
const financialWorkspaceRefresh=refreshAnalysisWorkspace;refreshAnalysisWorkspace=function(...args){financialWorkspaceRefresh(...args);placeTerminalFinancialCards()};
const financialVisibilityPanel=renderPanel;renderPanel=function(...args){financialVisibilityPanel(...args);placeTerminalFinancialCards()};
placeTerminalFinancialCards();

