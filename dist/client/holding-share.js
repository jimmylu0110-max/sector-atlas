// 收盤後（平日 15:30 起）資料若還沒有今天，30 分鐘就重抓；有今天資料或其他時間 1 小時
function holdingTtl(c){if(!c?.rows?.length)return 300000;const tw=new Date(Date.now()+8*3600000),today=tw.toISOString().slice(0,10),mins=tw.getUTCHours()*60+tw.getUTCMinutes(),wk=tw.getUTCDay()>=1&&tw.getUTCDay()<=5;return wk&&mins>=15*60+30&&(c.rows.at(-1)?.date||'')<today?1800000:3600000}
const holdingCache=new Map(),holdingWait=new Set(),holdingQueue=[];let holdingActive=0;
function holdingRows(co){return holdingCache.get(co.yahoo)?.rows||[]}
const holdingMemo=new WeakMap();
function holdingStats(rows,key,date){if(!rows.length)return {};let cache=holdingMemo.get(rows);if(!cache){cache=new Map();holdingMemo.set(rows,cache)}const k=key+(date||"");if(!cache.has(k))cache.set(k,calculateHoldingStats(rows,key,date));return cache.get(k)}
function calculateHoldingStats(rows,key,date){
 const data=rows.filter(r=>(!date||r.date<=date)&&Number.isFinite(r[key])),r=data.at(-1);if(!r)return {};
 const level=rankContextLevel(r[key],data.slice(0,-1).map(a=>a[key]),20);
 const change=(end,n)=>{const target=Date.parse(end.date)-n*86400000,day=new Date(target).toISOString().slice(0,10);let lo=0,hi=data.length;while(lo<hi){const mid=(lo+hi)>>1;if(data[mid].date<=day)lo=mid+1;else hi=mid}const base=data[lo-1];if(!base||target-Date.parse(base.date)>4*86400000)return null;return end[key]-base[key]};
 const active=Number.isFinite(r[key+'Net'])&&r[key+'Net']!==0,w=active?change(r,7):null,m=active?change(r,28):null;
 return {row:r,value:r[key],level,w,m,week:rankContextMove(w,data.slice(0,-1).map(a=>change(a,7))),month:rankContextMove(m,data.slice(0,-1).map(a=>change(a,28)))};
}
function holdingChange(c){return [['週',c.w,c.week],['月',c.m,c.month]].filter(([,n])=>Number.isFinite(n)).map(([k,n,band])=>band?k+rankContextTag(band):k+' <b class="chip-'+(n>0?'up':n<0?'down':'flat')+'">'+(n>0?'+':'')+decimal(n,2)+'pp</b>').join(' · ')}
function holdingCaption(c){const change=holdingChange(c);return change?'持股變動 '+change:''}
const holdingPhase=new Map();
function holdingStateText(symbol){return !/^\d{4}\.(TW|TWO)$/.test(symbol)?'不適用':({queued:'排隊中',loading:'更新中…',failed:'更新失敗',done:'已查無資料'}[holdingPhase.get(symbol)]||'待更新')}
function paintHoldingPhase(symbol){document.querySelectorAll('[data-holding-symbol="'+symbol+'"]').forEach(el=>{el.innerHTML=holdingRankBody(symbol,el.dataset.holdingKey)})}
function queueHolding(symbol,first=false){
 if(!/^\d{4}\.(TW|TWO)$/.test(symbol)||holdingWait.has(symbol)||Date.now()-(holdingCache.get(symbol)?.time||0)<holdingTtl(holdingCache.get(symbol)))return;
 holdingPhase.set(symbol,"queued");paintHoldingPhase(symbol);holdingWait.add(symbol);first?holdingQueue.unshift(symbol):holdingQueue.push(symbol);pumpHolding();
}
async function pumpHolding(){if(holdingActive>=3||!holdingQueue.length)return;const symbol=holdingQueue.shift();holdingActive++;holdingPhase.set(symbol,"loading");paintHoldingPhase(symbol);
 try{const res=await fetch('/api/holding-share?v=est1&symbol='+encodeURIComponent(symbol),{signal:AbortSignal.timeout(18000)}),out=await res.json();holdingPhase.set(symbol,res.ok&&["ok","cached"].includes(out.status)?"done":"failed");holdingCache.set(symbol,{time:Date.now(),rows:out.rows?.length?out.rows:holdingCache.get(symbol)?.rows||[]})}catch{holdingPhase.set(symbol,"failed");holdingCache.set(symbol,{time:Date.now(),rows:holdingCache.get(symbol)?.rows||[]})}
 finally{holdingWait.delete(symbol);holdingActive--;pumpHolding()}
 document.querySelectorAll('[data-holding-symbol="'+symbol+'"]').forEach(el=>{el.innerHTML=holdingRankBody(symbol,el.dataset.holdingKey)});
 const card=document.querySelector('[data-chip-pair="flows"]'),co=analysisCompany();if(card&&co?.yahoo===symbol){const place=document.createElement('template');place.innerHTML=pairedChipCard(co,card.dataset.analysisModule,'flows');card.replaceWith(place.content)}
}
function holdingRankBody(symbol,key){
 const c=holdingStats(holdingCache.get(symbol)?.rows||[],key),tiers=['極低','偏低','中等','偏高','極高'],grade=tiers.indexOf(c.level?.label)+1;
 if(!c.row)return '<strong>—</strong> <small>'+holdingStateText(symbol)+'</small>';
 return `<strong>${decimal(c.value,2)}%${key==="trust"?"（估）":""}</strong> <span class="chip-${c.level?.tone||'flat'}" title="${c.row.date} · 與本檔同一法人歷史持股比例比較，每20百分位一級">${grade?c.level.label:'歷史不足'}</span><small>${holdingPhase.get(symbol)==='failed'?'更新失敗 · 保留 '+c.row.date:holdingWait.has(symbol)?holdingStateText(symbol):holdingChange(c)}</small>`;

}
const holdingObserve=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){queueHolding(e.target.dataset.holdingSymbol);holdingObserve.unobserve(e.target)}});
function watchHolding(){document.querySelectorAll('[data-holding-symbol]:not([data-observed])').forEach(el=>{el.dataset.observed='1';holdingObserve.observe(el)})}
let holdingScan=0;new MutationObserver(changes=>{if(!holdingScan&&changes.some(c=>[...c.addedNodes].some(n=>n.nodeType===1&&(n.matches('[data-holding-symbol]')||n.querySelector('[data-holding-symbol]')))))holdingScan=requestAnimationFrame(()=>{holdingScan=0;watchHolding()})}).observe(document.body,{childList:true,subtree:true});

