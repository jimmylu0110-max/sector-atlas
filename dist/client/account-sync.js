/* Per-key writes preserve unrelated changes made on another device. */
let accountSyncBusy=false,accountSyncReady=false,accountSyncApplying=false,accountSyncId=null;
try{accountSyncId=localStorage.getItem('atlas-local-account-owner')}catch{}
const accountPending=new Map();let accountWatchBaseline=new Set(watchlistSymbols);
function saveAccountPending(){try{localStorage.setItem('atlas-pending-preferences-v1',JSON.stringify({owner:accountSyncId,entries:[...accountPending]}))}catch{}}
try{const saved=JSON.parse(localStorage.getItem('atlas-pending-preferences-v1')||'null');if(saved?.owner===accountSyncId)for(const [k,v]of saved.entries||[])accountPending.set(k,v)}catch{}
function backupAccountWatchlist(){try{localStorage.setItem('atlas-watchlist-last-sync-backup',JSON.stringify({owner:accountSyncId,symbols:[...watchlistSymbols],savedAt:new Date().toISOString()}))}catch{}}

const accountSyncLabel=document.createElement('small');accountSyncLabel.className='account-sync-label';// Keep status internal; account synchronization continues without a header label.
function queueAccountPreference(key,value){if(accountSyncApplying)return;accountPending.set(key,value);saveAccountPending();syncAccountPreferences()}
const localWatchSave=saveWatchlist;saveWatchlist=function(){localWatchSave();for(const s of new Set([...accountWatchBaseline,...watchlistSymbols]))if(accountWatchBaseline.has(s)!==watchlistSymbols.has(s))accountPending.set('watch:'+s,watchlistSymbols.has(s));accountWatchBaseline=new Set(watchlistSymbols);saveAccountPending();syncAccountPreferences()};
const localThemeSet=setThemeLevel;setThemeLevel=function(level,persist=true){localThemeSet(level,persist);if(persist)queueAccountPreference('theme',Number(document.documentElement.dataset.themeLevel))};
document.addEventListener('click',e=>{if(e.target.closest('[data-ranking-layout]'))queueAccountPreference('twoRows',rankingTwoRows)});
function applyAccountRankPreferences(p){
 const order=Array.isArray(p.rankingOrder)?[...new Set([...p.rankingOrder.filter(k=>rankDefaultOrder.includes(k)),...rankDefaultOrder])]:rankOptions.order;
 const hidden=Array.isArray(p.rankingHidden)?p.rankingHidden.filter(k=>rankDefaultOrder.includes(k)):rankOptions.hidden;
 if(JSON.stringify([order,hidden])!==JSON.stringify([rankOptions.order,rankOptions.hidden])){rankOptions={order,hidden};saveRankOptions()}
}
async function syncAccountPreferences(){
 if(accountSyncBusy||document.hidden)return;accountSyncBusy=true;
 try{
  const batch=new Map(accountPending),post=accountSyncReady&&batch.size>0;
  const r=await fetch('/api/preferences',{method:post?'POST':'GET',credentials:'same-origin',cache:'no-store',...(post?{headers:{'content-type':'application/json'},body:JSON.stringify({accountId:accountSyncId,changes:Object.fromEntries(batch)})}:{})});
  if(r.status===401||r.status===409){accountSyncReady=false;saveAccountPending();accountSyncLabel.textContent=r.status===401?'自選股僅存本機':'帳號切換中';return}if(!r.ok)throw Error('sync');
  let {preferences:p,accountId}=await r.json();const switched=accountSyncId&&accountSyncId!==accountId;if(switched){backupAccountWatchlist();accountPending.clear()}accountSyncId=accountId;try{localStorage.setItem('atlas-local-account-owner',accountId)}catch{}
  if(!p.initialized){const changes={theme:Number(document.documentElement.dataset.themeLevel)||2,twoRows:rankingTwoRows,rankingExpanded:expandedRankings.has('momentum-rank')};if(!switched)for(const s of watchlistSymbols)changes['watch:'+s]=true;const init=await fetch('/api/preferences',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({accountId,initialize:true,changes})});if(!init.ok)throw Error('sync');p=(await init.json()).preferences}
  accountSyncReady=true;
  if(post)for(const [k,v]of batch)if(accountPending.get(k)===v)accountPending.delete(k);
  // Absence is not a deletion. Retain local-only entries for this account,
  // but respect explicit false tombstones from another device.
  if(!switched)for(const symbol of watchlistSymbols){const key='watch:'+symbol;if(!Object.prototype.hasOwnProperty.call(p,key)&&!accountPending.has(key))accountPending.set(key,true)}
  if(!switched)for(const [key,value]of [['rankingOrder',rankOptions.order],['rankingHidden',rankOptions.hidden]])if(!Array.isArray(p[key])&&!accountPending.has(key))accountPending.set(key,[...value]);
  if(!switched&&typeof personalRules!=='undefined'){for(const [g,w]of Object.entries(personalRules))for(const [k,v]of Object.entries(w)){const key='rankWeight:'+g+':'+k;if(p[key]===undefined&&!accountPending.has(key))accountPending.set(key,v)}for(const [key,value]of [['rankingTabOrder',personalTabOrder],['rankingTabHidden',personalTabHidden]])if(!Array.isArray(p[key])&&!accountPending.has(key))accountPending.set(key,[...value]);}
  for(const [k,v]of accountPending)p[k]=v;
  saveAccountPending();
  const next=Object.keys(p).filter(k=>k.startsWith('watch:')&&p[k]).map(k=>k.slice(6));const changed=next.length!==watchlistSymbols.size||next.some(s=>!watchlistSymbols.has(s));
  if(changed&&!switched)backupAccountWatchlist();
  accountSyncApplying=true;
  try{applyAccountRankPreferences(p);watchlistSymbols.clear();next.forEach(s=>watchlistSymbols.add(s));accountWatchBaseline=new Set(next);localWatchSave();if([1,2,4,5].includes(p.theme))localThemeSet(p.theme);if(typeof p.twoRows==='boolean'&&rankingTwoRows!==p.twoRows){rankingTwoRows=p.twoRows;localStorage.setItem('atlas-ranking-two-rows',String(p.twoRows));applyRankingLayout()}if(typeof p.rankingExpanded==='boolean'&&p.rankingExpanded!==expandedRankings.has('momentum-rank')){setMainRankingExpansion(p.rankingExpanded);renderMomentumBoard({userAction:true})}if(changed){renderMomentumBoard({userAction:true});if(selectedCompany)renderPanel()}}
  finally{accountSyncApplying=false}
  accountSyncLabel.textContent=accountPending.size?'正在同步…':'自選股已同步';
 }catch{accountSyncLabel.textContent='同步暫停 · 保留本機'}finally{accountSyncBusy=false}
}
setTimeout(syncAccountPreferences,1000);setInterval(syncAccountPreferences,15000);window.addEventListener('online',syncAccountPreferences);window.addEventListener('pageshow',syncAccountPreferences);document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncAccountPreferences()});
