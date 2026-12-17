/* Per-key writes preserve unrelated changes made on another device. */
let accountSyncBusy=false,accountSyncReady=false,accountSyncApplying=false,accountSyncId=null;
try{accountSyncId=localStorage.getItem('atlas-local-account-owner')}catch{}
/* 同帳號同步：每個項目可在欄位設定中開關（存在此裝置）。關閉的項目不上傳、也不套用帳號上的值。 */
const accountSyncGroups=[['tabs','榜單順序與顯示'],['columns','排行榜欄位'],['layout','單排／雙排與展開'],['weights','評分權重'],['filters','篩選條件'],['watch','自選股'],['theme','亮度'],['modules','數據顯示設定']];
let accountSyncOff=new Set();try{accountSyncOff=new Set(JSON.parse(localStorage.getItem('atlas-sync-off-v1')||'[]'))}catch{}
function accountSyncGroup(k){return k.startsWith('watch:')?'watch':k.startsWith('rankWeight:')?'weights':k==='theme'?'theme':['twoRows','rankingExpanded'].includes(k)?'layout':['rankingOrder','rankingHidden'].includes(k)?'columns':['rankingTabOrder','rankingTabHidden'].includes(k)?'tabs':k==='rankFilters'?'filters':['dataModules','financeSpans'].includes(k)?'modules':null}
function accountSyncEnabled(k){const g=accountSyncGroup(k);return !g||!accountSyncOff.has(g)}
function accountLocalSnapshot(g){const o={};if(g==='watch')for(const s of watchlistSymbols)o['watch:'+s]=true;if(g==='theme')o.theme=Number(document.documentElement.dataset.themeLevel)||2;if(g==='layout'){o.twoRows=rankingTwoRows;o.rankingExpanded=expandedRankings.has('momentum-rank')}if(g==='columns'){o.rankingOrder=[...rankOptions.order];o.rankingHidden=[...rankOptions.hidden]}if(g==='tabs'&&typeof personalTabOrder!=='undefined'){o.rankingTabOrder=[...personalTabOrder];o.rankingTabHidden=[...personalTabHidden]}if(g==='weights'&&typeof personalRules!=='undefined')for(const [gg,w]of Object.entries(personalRules))for(const [k,v]of Object.entries(w))o['rankWeight:'+gg+':'+k]=v;if(g==='modules'){const v=accountModulesValue();if(v)o.dataModules=v;o.financeSpans=accountFinanceSpansLocal()}if(g==='filters'&&typeof rankFilters!=='undefined')o.rankFilters=rankFilters.map(f=>({...f}));return o}
/* 數據顯示設定（哪些資料卡顯示、位置、順序、收合）與財務圖時間長度 */
function accountModulesValue(){return typeof analysisLayout==='undefined'?null:{layout:{...analysisLayout},order:[...(terminalModuleOrder||[])],collapsed:[...(terminalCollapsedModules||[])],mf1:true}}
function accountModulesLocalCustom(){try{return !!(localStorage.getItem('atlas-analysis-layout-v2')||localStorage.getItem('atlas-module-arrangement-v1'))}catch{return false}}
function accountFinanceSpansLocal(){return typeof financeSpanPrefs==='undefined'?{}:{...financeSpanPrefs}}
function applyAccountModules(p){let redraw=false;
 const m=p.dataModules;if(m&&typeof analysisLayout!=='undefined'&&JSON.stringify(m)!==JSON.stringify(accountModulesValue())){for(const k of Object.keys(analysisLayout))delete analysisLayout[k];Object.assign(analysisLayout,m.layout||{});if(!m.mf1&&analysisLayout['chips:main']==='hidden')analysisLayout['chips:main']='below';terminalModuleOrder=[...(m.order||[])];try{terminalCollapsedModules.clear();for(const id of m.collapsed||[])terminalCollapsedModules.add(id)}catch{}analysisSave();saveModuleArrangement();redraw=true}
 const f=p.financeSpans;if(f&&typeof financeSpanPrefs!=='undefined'&&JSON.stringify(f)!==JSON.stringify(financeSpanPrefs)){financeSpanPrefs={...f};try{localStorage.setItem('atlas-finance-span-v1',JSON.stringify(financeSpanPrefs))}catch{}try{financeWindows.clear()}catch{}redraw=true}
 if(redraw&&typeof forceTerminalRefresh==='function'&&!(typeof terminalOrderDrag!=='undefined'&&terminalOrderDrag))try{forceTerminalRefresh()}catch{}}
(()=>{let t=null;const queueModules=()=>{if(accountSyncApplying)return;clearTimeout(t);t=setTimeout(()=>{const v=accountModulesValue();if(v)queueAccountPreference('dataModules',v)},400)};
 if(typeof saveModuleArrangement==='function'){const b=saveModuleArrangement;saveModuleArrangement=function(...a){const r=b.apply(this,a);queueModules();return r}}
 if(typeof analysisSave==='function'){const b=analysisSave;analysisSave=function(...a){const r=b.apply(this,a);queueModules();return r}}
 if(typeof saveFinanceSpan==='function'){const b=saveFinanceSpan;saveFinanceSpan=function(...a){const r=b.apply(this,a);if(!accountSyncApplying)queueAccountPreference('financeSpans',accountFinanceSpansLocal());return r}}})();
function accountMaskIncoming(p){for(const g of accountSyncOff){for(const k of Object.keys(p))if(accountSyncGroup(k)===g)delete p[k];Object.assign(p,accountLocalSnapshot(g))}return p}
function setAccountSyncGroup(g,on){on?accountSyncOff.delete(g):accountSyncOff.add(g);try{localStorage.setItem('atlas-sync-off-v1',JSON.stringify([...accountSyncOff]))}catch{}if(on){const snap=accountLocalSnapshot(g);/* 重新開啟時以帳號上的值為準：只在帳號沒有資料時才上傳本機值 */accountSyncSeedGroup=g;syncAccountPreferences()}}
let accountSyncSeedGroup=null;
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
 const order=Array.isArray(p.rankingOrder)?[...new Set([...p.rankingOrder.filter((typeof rankKnownColumn==='function'?rankKnownColumn:k=>rankDefaultOrder.includes(k))),...rankDefaultOrder])]:rankOptions.order;
 const hidden=Array.isArray(p.rankingHidden)?p.rankingHidden.filter((typeof rankKnownColumn==='function'?rankKnownColumn:k=>rankDefaultOrder.includes(k))):rankOptions.hidden;
 if(JSON.stringify([order,hidden])!==JSON.stringify([rankOptions.order,rankOptions.hidden])){rankOptions={order,hidden};saveRankOptions(false)}
}
async function syncAccountPreferences(){
 if(accountSyncBusy||document.hidden)return;accountSyncBusy=true;
 try{
  for(const k of [...accountPending.keys()])if(!accountSyncEnabled(k))accountPending.delete(k);const batch=new Map(accountPending),post=accountSyncReady&&batch.size>0;
  const r=await fetch('/api/preferences',{method:post?'POST':'GET',credentials:'same-origin',cache:'no-store',...(post?{headers:{'content-type':'application/json'},body:JSON.stringify({accountId:accountSyncId,changes:Object.fromEntries(batch)})}:{})});
  if(r.status===401||r.status===409){accountSyncReady=false;saveAccountPending();accountSyncLabel.textContent=r.status===401?'自選股僅存本機':'帳號切換中';return}if(!r.ok)throw Error('sync');
  let {preferences:p,accountId}=await r.json();accountMaskIncoming(p);const switched=accountSyncId&&accountSyncId!==accountId;if(switched){backupAccountWatchlist();accountPending.clear()}accountSyncId=accountId;try{localStorage.setItem('atlas-local-account-owner',accountId)}catch{}
  if(!p.initialized){const changes={theme:Number(document.documentElement.dataset.themeLevel)||2,twoRows:rankingTwoRows,rankingExpanded:expandedRankings.has('momentum-rank')};if(!switched)for(const s of watchlistSymbols)changes['watch:'+s]=true;const init=await fetch('/api/preferences',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({accountId,initialize:true,changes})});if(!init.ok)throw Error('sync');p=(await init.json()).preferences}
  accountSyncReady=true;
  if(post)for(const [k,v]of batch)if(accountPending.get(k)===v)accountPending.delete(k);
  // Absence is not a deletion. Retain local-only entries for this account,
  // but respect explicit false tombstones from another device.
  if(!switched)for(const symbol of watchlistSymbols){const key='watch:'+symbol;if(!Object.prototype.hasOwnProperty.call(p,key)&&!accountPending.has(key))accountPending.set(key,true)}
  // 帳號還沒有這項設定時，只有「這台裝置真的改過」才上傳；全新裝置的預設值絕不覆蓋帳號。
  const isDefault=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  if(!switched)for(const [key,value,def]of [['rankingOrder',rankOptions.order,rankDefaultOrder],['rankingHidden',rankOptions.hidden,[]]])if(!Array.isArray(p[key])&&!accountPending.has(key)&&!isDefault(value,def))accountPending.set(key,[...value]);
  if(!switched&&typeof personalRules!=='undefined'){for(const [g,w]of Object.entries(personalRules))for(const [k,v]of Object.entries(w)){const key='rankWeight:'+g+':'+k;if(p[key]===undefined&&!accountPending.has(key)&&v!==personalDefaults[g]?.[k])accountPending.set(key,v)}for(const [key,value,def]of [['rankingTabOrder',personalTabOrder,personalTabs],['rankingTabHidden',personalTabHidden,[]]])if(!Array.isArray(p[key])&&!accountPending.has(key)&&!isDefault(value,def))accountPending.set(key,[...value]);}
  if(!switched&&accountSyncEnabled('dataModules')){if(!p.dataModules&&!accountPending.has('dataModules')&&accountModulesLocalCustom()){const v=accountModulesValue();if(v)accountPending.set('dataModules',v)}if(!p.financeSpans&&!accountPending.has('financeSpans')&&Object.keys(accountFinanceSpansLocal()).length)accountPending.set('financeSpans',accountFinanceSpansLocal())}
  if(!switched&&typeof rankFilters!=='undefined'&&!Array.isArray(p.rankFilters)&&!accountPending.has('rankFilters')&&accountSyncEnabled('rankFilters'))if(rankFilters.length)accountPending.set('rankFilters',rankFilters.map(f=>({...f})));
  for(const [k,v]of accountPending)p[k]=v;
  saveAccountPending();
  const next=Object.keys(p).filter(k=>k.startsWith('watch:')&&p[k]).map(k=>k.slice(6));const changed=next.length!==watchlistSymbols.size||next.some(s=>!watchlistSymbols.has(s));
  if(changed&&!switched)backupAccountWatchlist();
  accountSyncApplying=true;
  try{if(Array.isArray(p.rankFilters)&&typeof rankFilters!=='undefined'&&JSON.stringify(p.rankFilters)!==JSON.stringify(rankFilters)){rankFilters=cleanRankFilters(p.rankFilters);try{localStorage.setItem(rankFilterKey,JSON.stringify(rankFilters))}catch{}if(typeof refreshRankFilteredViews==='function')refreshRankFilteredViews()}applyAccountRankPreferences(p);try{applyAccountModules(p)}catch{}watchlistSymbols.clear();next.forEach(s=>watchlistSymbols.add(s));accountWatchBaseline=new Set(next);localWatchSave();if([1,2,4,5].includes(p.theme))localThemeSet(p.theme);if(typeof p.twoRows==='boolean'&&rankingTwoRows!==p.twoRows){rankingTwoRows=p.twoRows;localStorage.setItem('atlas-ranking-two-rows',String(p.twoRows));applyRankingLayout()}if(typeof p.rankingExpanded==='boolean'&&p.rankingExpanded!==expandedRankings.has('momentum-rank')){setMainRankingExpansion(p.rankingExpanded);renderMomentumBoard({userAction:true})}if(changed){renderMomentumBoard({userAction:true});if(selectedCompany)renderPanel()}}
  finally{accountSyncApplying=false}
  accountSyncLabel.textContent=accountPending.size?'正在同步…':'自選股已同步';
 }catch{accountSyncLabel.textContent='同步暫停 · 保留本機'}finally{accountSyncBusy=false}
}
setTimeout(syncAccountPreferences,1000);setInterval(syncAccountPreferences,15000);window.addEventListener('online',syncAccountPreferences);window.addEventListener('pageshow',syncAccountPreferences);document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncAccountPreferences()});
