/* Keep canonical DOM cell indices for live quote writers; reorder only CSS tracks. */
const rankHolderQueue=new Map();let rankHolderTimer=null;
function queueRankingHolder(co){if(rankHolderQueue.has(co.symbol)||Date.now()-(holderAttempts.get(co.symbol)||0)<300000)return;rankHolderQueue.set(co.symbol,co);if(rankHolderTimer)return;rankHolderTimer=setTimeout(async()=>{try{while(rankHolderQueue.size){const list=[...rankHolderQueue.values()].slice(0,3);for(const co of list)rankHolderQueue.delete(co.symbol);await Promise.all(list.map(co=>loadOwnershipSeries(co.symbol)))}}finally{rankHolderTimer=null}},500)}
let rankingOwnershipBusy=false;
function mergeRankingOwnership(data){ownership.rows??={};for(const [symbol,row]of Object.entries(data?.rows||{}))if(/^\d{4}-\d{2}-\d{2}$/.test(row.date)&&finite(row.over400)&&finite(row.over1000)&&row.over400>=row.over1000&&row.over1000>=0&&row.over400<=100.02&&(!ownership.rows[symbol]||row.date>=ownership.rows[symbol].date))ownership.rows[symbol]=row;}
mergeRankingOwnership(readSavedMarket('ownership'));
loadOwnership=async function(){if(rankingOwnershipBusy)return;rankingOwnershipBusy=true;try{const r=await fetch('/api/ownership',{cache:'no-store',signal:AbortSignal.timeout(25000)});if(r.ok){const d=await r.json();mergeRankingOwnership(d);writeSavedMarket('ownership',{rows:ownership.rows});renderMomentumBoard();renderRanks();if(selectedCompany)refreshAnalysisWorkspace()}}catch{}finally{rankingOwnershipBusy=false}};
setInterval(()=>{if(!document.hidden)loadOwnership()},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)loadOwnership()});
loadOwnership();
const rankOptionKey='atlas-ranking-fields-v1';
rankingColumns.push(['holder400','400張週變化'],['holder1000','1000張週變化'],['entryDays','趨勢狀態']);
const rankDefaultOrder=['price','change','volume','breakout','branch','foreign','trust','holder400','holder1000','tech','chips','combined','continuity','entryDays','correlation','weightedTotal','currentVolume','currentTurnover'];
let rankOptions={order:[...rankDefaultOrder],hidden:[]};
/* 之後才由其他檔案加入的欄位（財報／營收、估值）：載入時先視為已知，避免使用者排好的位置被丟掉、跑回預設 */
const rankLateColumns=['reportStatus','valuation'];const rankKnownColumn=k=>rankDefaultOrder.includes(k)||rankLateColumns.includes(k);
try{const saved=JSON.parse(localStorage.getItem(rankOptionKey)||'null');if(saved){rankOptions.order=[...new Set([...(saved.order||[]).filter(rankKnownColumn),...rankDefaultOrder])];rankOptions.hidden=(saved.hidden||[]).filter(rankKnownColumn)}}catch{}
function rankingHolder(co,key){
 if(co.market!=='TW')return{};
 const field=key==='holder400'?'over400':'over1000',map=new Map([...(ownership.weeks?.[co.symbol]||[]),...(ownership.series?.[co.symbol]||[])].map(r=>[r.date,r])),current=ownership.rows?.[co.symbol];
 if(current)map.set(current.date,{...map.get(current.date),...current});
 const rows=[...map.values()].filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&finite(r[field])&&r[field]>=0&&r[field]<=100.02).sort((a,b)=>a.date.localeCompare(b.date)),last=rows.at(-1),prior=rows.at(-2),gap=last&&prior?(Date.parse(last.date)-Date.parse(prior.date))/86400000:null;
 return{date:last?.date,previous:prior?.date,holding:last?.[field],value:gap>=4&&gap<=10?last[field]-prior[field]:null};
}
function rankingHolderCell(co,key){const r=rankingHolder(co,key);if(co.market==='TW'&&(!finite(r.value)||Date.now()-Date.parse(r.date)>8*86400000))queueRankingHolder(co);return `<td title="集保持股級距；本期減上期（百分點），非相對增幅。400張含1000張級距，兩者不可相加。${esc(r.previous||'前期未取得')}"><b class="${finite(r.value)?tone(r.value):'neutral'}">${finite(r.value)?(r.value>0?'+':'')+r.value.toFixed(2)+'百分點':'—'}</b><small>${finite(r.holding)?r.holding.toFixed(2)+'% · ':''}${r.date||'無資料'}${finite(r.value)?'':' · 缺相鄰週資料'}</small></td>`}
const holderRankingCells=rankingCells;rankingCells=function(co){return holderRankingCells(co)+rankingHolderCell(co,'holder400')+rankingHolderCell(co,'holder1000')+rankingEntryDaysCell(co)};
const holderSortValue=rankingSortValue;rankingSortValue=function(co,key,item){return key==='entryDays'?rankingEntryDaysValue(co):key==='holder400'||key==='holder1000'?rankingHolder(co,key).value:holderSortValue(co,key,item)};
const optionsBaseLayout=applyRankingLayout;
applyRankingLayout=function(){
 optionsBaseLayout();
 for(const controls of document.querySelectorAll('.momentum-controls,.industry-ranking .section-heading'))if(!controls.querySelector('[data-rank-options]')){const b=document.createElement('button');b.type='button';b.dataset.rankOptions='';b.textContent='欄位設定';controls.append(b)}
 for(const controls of document.querySelectorAll('.momentum-controls,.industry-ranking .section-heading')){
  const settings=controls.querySelector('[data-rank-options]'),layout=controls.querySelector('[data-ranking-layout]');if(!settings||!layout)continue;
  let actions=controls.querySelector('.ranking-display-actions');if(!actions){actions=document.createElement('div');actions.className='ranking-display-actions';controls.append(actions)}
  if(settings.parentElement!==actions||settings.nextElementSibling!==layout)actions.append(settings,layout);
 }
 for(const table of document.querySelectorAll('.momentum-table')){
  const headers=[...table.querySelectorAll('thead th')];if(headers.length<2)continue;
  const keys=headers.map((h,i)=>h.querySelector('[data-sort-key]')?.dataset.sortKey||(i===0?'rank':''));
  const visible=rankOptions.order.filter(k=>keys.includes(k)&&!rankOptions.hidden.includes(k));
  const two=table.classList.contains('ranking-two-rows');table.classList.add('ranking-configured');table.style.setProperty('--configured-columns',String(Math.max(1,two?Math.ceil(visible.length/2):visible.length)));
  for(const row of table.querySelectorAll('thead tr,tbody tr')){
   if(row.children.length!==headers.length)continue;
   [...row.children].forEach((cell,index)=>{const key=keys[index],position=visible.indexOf(key),set=(p,v)=>{if(cell.style[p]!==v)cell.style[p]=v};if(cell.dataset.rankField!==key)cell.dataset.rankField=key;const hide=index>0&&position<0;if(cell.classList.contains('rank-field-hidden')!==hide)cell.classList.toggle('rank-field-hidden',hide);if(index===0){set('gridColumn','1');set('gridRow',two?'1 / span 2':'1');return}set('gridColumn',String(2+(two?Math.floor(position/2):position)));set('gridRow',String(two?1+position%2:1))});
  }
 }
};
const rankOptionsDialog=document.createElement('dialog');rankOptionsDialog.className='ranking-options-dialog';rankOptionsDialog.setAttribute('aria-label','排行榜欄位設定');document.body.append(rankOptionsDialog);
function renderRankOptions(){const names=new Map([...rankingColumns,['currentVolume','當日成交量'],['currentTurnover','當日成交額']]);rankOptionsDialog.innerHTML=`<header><h3>排行榜欄位設定</h3><button data-rank-close>完成</button></header><p>勾選顯示內容，拖曳右側把手調整順序，放開即儲存。此裝置會記住設定。</p><div class="rank-options-list">${rankOptions.order.map((key,i)=>`<div data-option-row="${key}"><label><input type="checkbox" data-rank-visible="${key}" ${rankOptions.hidden.includes(key)?'':'checked'}>${names.get(key)}</label><button type="button" class="rank-drag-handle" data-rank-drag="${key}" aria-label="拖曳調整${names.get(key)}順序；鍵盤可按上下方向鍵" title="拖曳調整順序"><span aria-hidden="true">⠿</span></button></div>`).join('')}</div><span class="rank-drag-status" role="status" aria-live="polite"></span><button data-rank-reset>恢復預設</button>`}
/* sync=false：只存本機，不上傳帳號（程式自動調整、從帳號套用時用，避免新裝置的預設值蓋掉帳號上的排列） */
function saveRankOptions(sync=true){try{localStorage.setItem(rankOptionKey,JSON.stringify(rankOptions))}catch{}if(sync&&typeof queueAccountPreference==='function'){queueAccountPreference('rankingOrder',[...rankOptions.order]);queueAccountPreference('rankingHidden',[...rankOptions.hidden])}applyRankingLayout()}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-rank-options')){renderRankOptions();rankOptionsDialog.showModal()}else if(b.hasAttribute('data-rank-close'))rankOptionsDialog.close();else if(b.dataset.rankMove){const key=b.dataset.rankMove,i=rankOptions.order.indexOf(key),next=i+Number(b.dataset.step);if(next>=0&&next<rankOptions.order.length){[rankOptions.order[i],rankOptions.order[next]]=[rankOptions.order[next],rankOptions.order[i]];saveRankOptions();const top=rankOptionsDialog.scrollTop;renderRankOptions();rankOptionsDialog.scrollTop=top;rankOptionsDialog.querySelector(`[data-rank-move="${key}"][data-step="${b.dataset.step}"]`)?.focus({preventScroll:true})}}else if(b.hasAttribute('data-rank-reset')){rankOptions={order:[...rankDefaultOrder],hidden:[]};saveRankOptions();renderRankOptions()}});
rankOptionsDialog.addEventListener('change',e=>{const key=e.target.dataset.rankVisible;if(!key)return;rankOptions.hidden=rankOptions.hidden.filter(k=>k!==key);if(!e.target.checked)rankOptions.hidden.push(key);saveRankOptions()});
window.addEventListener('storage',e=>{if(e.key!==rankOptionKey)return;try{const s=JSON.parse(e.newValue);rankOptions.order=[...new Set([...(s?.order||[]).filter(k=>rankDefaultOrder.includes(k)),...rankDefaultOrder])];rankOptions.hidden=(s?.hidden||[]).filter(k=>rankDefaultOrder.includes(k));applyRankingLayout()}catch{}});
renderMomentumBoard();applyRankingLayout();
