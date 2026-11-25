/* Publication dates are never inferred from quarter ends or fetch timestamps. */
function financialReportTime(co,period){
 const data=fundamentals[co.yahoo],report=data?.publishedReport;
 const matches=report?.publishedAt&&report?.date&&(!period||report.date===period);
 return matches?'財報發布：'+String(report.publishedAt).slice(0,10):'財報期間截至：'+(period||data?.latestReportDate||data?.period||'未取得')+'（發布日未提供）';
}
function decorateFinancialReportTimes(root,co){
 for(const tile of root.querySelectorAll('[data-financial-toggle]')){
  const key=tile.dataset.financialToggle,last=financeCardData(co,key).rows.at(-1),line=tile.querySelector(':scope > small:last-child');if(!line)continue;
  line.title=financialReportTime(co,last?.date);
  if(key==='monthlyRevenue'){line.textContent='月營收 '+(last?.date?.slice(0,7)||'未取得');const q=Array.from(tile.children).find(n=>n.tagName==='SMALL'&&n.textContent.startsWith('季營收：'));if(q)q.remove()}else line.hidden=true;
 }
 const forecast=root.querySelector('[data-forecast-tile] > small:last-child');if(forecast){forecast.title=forecast.textContent;forecast.hidden=true}
}
const reportDateFinancialGrid=financialMetricGrid;
financialMetricGrid=function(co){const root=document.createElement('div');root.innerHTML=reportDateFinancialGrid(co);decorateFinancialReportTimes(root,co);return root.innerHTML};
const reportDateValuationUpdate=updateSummaryValuation;
updateSummaryValuation=function(root,co){reportDateValuationUpdate(root,co);decorateFinancialReportTimes(root,co)};
window.addEventListener('focus',scheduleVisibleFinancialRefresh);
