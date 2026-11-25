/* Refresh the financial view on entry, while visible, and as cards scroll into view. */
let visibleFinancialRefreshRunning=false,visibleFinancialFrame=0;
async function refreshVisibleFinancialData(){
 if(document.hidden||visibleFinancialRefreshRunning||!active)return;
 if(matchMedia('(max-width:600px), (min-width:601px) and (max-width:1100px) and (orientation:portrait) and (pointer:coarse)').matches&&typeof mobileDestination!=='undefined'&&mobileDestination!=='industry')return;
 const group=chain.find(g=>g.id===active);if(!group)return;
 let rows;
 if(selectedCompany)rows=[companyForSymbol(selectedCompany,active)].filter(Boolean);
 else{const symbols=new Set([...document.querySelectorAll('#panel [data-financial-symbol]')].filter(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.bottom>0&&r.top<innerHeight+200}).map(el=>el.dataset.financialSymbol));rows=parseCompanies(group).filter(co=>symbols.has(co.yahoo));}
 if(!rows.length)return;visibleFinancialRefreshRunning=true;
 try{rows.forEach(co=>{loadForecastValuation(co);refreshForecastCards(co)});await loadFundamentals(group,rows);if(selectedCompany){const co=companyForSymbol(selectedCompany,active);if(co?.market==='TW')loadMonthlyRevenue(co);if(co)loadExtendedCompanyFlows(co)}}finally{visibleFinancialRefreshRunning=false}
}
function scheduleVisibleFinancialRefresh(){if(visibleFinancialFrame)return;visibleFinancialFrame=setTimeout(()=>{visibleFinancialFrame=0;refreshVisibleFinancialData()},150)}
setInterval(refreshVisibleFinancialData,30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleVisibleFinancialRefresh()});
window.addEventListener('online',scheduleVisibleFinancialRefresh);
document.addEventListener('scroll',scheduleVisibleFinancialRefresh,{capture:true,passive:true});
const financialAutoRenderPanel=renderPanel;
renderPanel=function(...args){const result=financialAutoRenderPanel(...args);const co=selectedCompany&&companyForSymbol(selectedCompany,active);if(co)loadExtendedCompanyFlows(co);scheduleVisibleFinancialRefresh();return result};
scheduleVisibleFinancialRefresh();
