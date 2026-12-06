/* Official listed + OTC institutional history. Failed refreshes retain valid observations. */
function mergeInstitutionalDay(prior={},next={}){const markets={...(prior.markets||{})};for(const [k,v]of Object.entries(next.markets||{}))if(v==='ok'||markets[k]!=='ok')markets[k]=v;return {...prior,...next,rows:{...(prior.rows||{}),...(next.rows||{})},details:{...(prior.details||{}),...(next.details||{})},markets};}
const institutionalCheckedAt=new Map();
for(const [date,day]of Object.entries(readSavedMarket('flows')))if(/^\d{8}$/.test(date))flowDays[date]=mergeInstitutionalDay(flowDays[date],day);
function saveRecentFlows(){writeSavedMarket('flows',Object.fromEntries(Object.entries(flowDays).sort((a,b)=>b[0].localeCompare(a[0])).slice(0,5)))}
const institutionalSeedReady=(window.atlasOpening||Promise.resolve()).then(()=>fetch('/institutional-history.json',{priority:'low'})).then(r=>r.ok?r.json():null).then(d=>{for(const [date,day]of Object.entries(d?.days||{}))if(Object.keys(day.markets||{}).length||Object.keys(day.details||{}).length)flowDays[date]=mergeInstitutionalDay(day,flowDays[date]);drawMap();renderMomentumBoard();refreshAnalysisWorkspace();return d}).catch(()=>null);
let institutionalHistoryBusy=false;
function latestInstitutionalDays(){const recent=[];for(let i=0;i<7;i++){const d=new Date(Date.now()+8*3600000-i*86400000);if(d.getUTCDay()!==0&&d.getUTCDay()!==6)recent.push(d.toISOString().slice(0,10).replaceAll('-',''))}return recent;}
async function refreshInstitutionalDay(date,wait){
 if(Date.now()-(institutionalCheckedAt.get(date)||0)<wait)return false;
 institutionalCheckedAt.set(date,Date.now());
 try{const r=await fetch('/api/flows?date='+date,{cache:'no-store',signal:AbortSignal.timeout(15000)});if(!r.ok)return false;const d=await r.json();if(d.date!==date||!d.markets)return false;const previous=flowDays[date];flowDays[date]=mergeInstitutionalDay(previous,d);return !previous||JSON.stringify(previous.details)!==JSON.stringify(flowDays[date].details)||JSON.stringify(previous.markets)!==JSON.stringify(flowDays[date].markets)}catch{return false}
}
function paintLatestInstitutional(){saveRecentFlows();drawMap();renderRanks();renderMomentumBoard();refreshAnalysisWorkspace();if(selectedCompany&&typeof refreshCompanyReport==='function'){const co=uniqCompanies().find(c=>c.yahoo===selectedCompany);if(co)refreshCompanyReport(co)}if(!screenerDrawer.hidden)renderScreener();}
async function fillInstitutionalHistory(recent){
 if(institutionalHistoryBusy)return;institutionalHistoryBusy=true;
 try{await institutionalSeedReady;const dates=[...new Set([...recent.slice(2),...Object.entries(quotes).filter(([s])=>/\.(TW|TWO)$/.test(s)).flatMap(([,q])=>(q.bars||[]).map(b=>b.date.replaceAll('-','')))])].sort().slice(-65).reverse();
 const missing=dates.filter(date=>!recent.slice(0,2).includes(date)&&['TWSE','TPEX'].some(m=>!['ok','no_data'].includes(flowDays[date]?.markets?.[m]))&&Date.now()-(institutionalCheckedAt.get(date)||0)>=300000).slice(0,4);
 for(const date of missing)if(await refreshInstitutionalDay(date,300000))paintLatestInstitutional();
 }finally{institutionalHistoryBusy=false}
}
loadFlows=async function(){
 if(flowBusy)return;flowBusy=true;
 const recent=latestInstitutionalDays(),today=new Date(Date.now()+8*3600000).toISOString().slice(0,10).replaceAll('-','');
 try{await Promise.all(recent.slice(0,2).map(async date=>{if(await refreshInstitutionalDay(date,date===today?25000:300000))paintLatestInstitutional()}))}
 finally{flowBusy=false;void fillInstitutionalHistory(recent)}
};
setInterval(()=>{if(!document.hidden)loadFlows()},30000);
loadFlows();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)loadFlows()});
window.addEventListener('online',()=>loadFlows());

// Load older daily flows only for the opened Taiwan stock, keeping the page small.
const extendedCompanyFlows=new Map(),extendedFlowPending=new Set(),extendedFlowAttempts=new Map();
const recentCompanyFlow=companyFlow;
companyFlow=function(co,key){if(!extendedCompanyFlows.has(co.symbol))return recentCompanyFlow(co,key);const old=(extendedCompanyFlows.get(co.symbol)||[]).map(r=>({date:r[0].slice(0,4)+'-'+r[0].slice(4,6)+'-'+r[0].slice(6),value:r[key==='foreign'?1:2]}));const by=new Map(old.map(r=>[r.date,r]));for(const r of recentCompanyFlow(co,key))if(finite(r.value)||!by.has(r.date))by.set(r.date,r);return [...by.values()].sort((a,b)=>a.date.localeCompare(b.date))};
async function loadExtendedCompanyFlows(co){if(co?.market!=='TW'||extendedCompanyFlows.has(co.symbol)||extendedFlowPending.has(co.symbol)||Date.now()-(extendedFlowAttempts.get(co.symbol)||0)<300000)return;extendedFlowAttempts.set(co.symbol,Date.now());extendedFlowPending.add(co.symbol);try{const r=await fetch('/api/flows-history?symbol='+co.symbol,{signal:AbortSignal.timeout(15000)});if(!r.ok)return;const data=await r.json();if(data.symbol!==co.symbol||data.unit!=='shares'||!Array.isArray(data.rows))return;const market=co.yahoo.endsWith('.TWO')?'TPEX':'TWSE';extendedCompanyFlows.set(co.symbol,data.rows.filter(r=>/^\d{8}$/.test(r[0])&&r[3]===market));if(selectedCompany===co.yahoo)refreshAnalysisWorkspace()}catch{}finally{extendedFlowPending.delete(co.symbol)}}
function extendedFlowCoverageNote(co,key){if(co.market!=='TW')return '';const rows=companyFlow(co,key).filter(r=>finite(r.value));if(!rows.length)return '';return `<small class="terminal-module-note" title="來源未回傳日保留缺值，不補零。">${rows[0].date}～${rows.at(-1).date} · ${rows.length} 日</small>`}
