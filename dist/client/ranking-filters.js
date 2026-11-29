/* Apply conditions to the complete ranking before pagination; never coerce missing to zero. */
const rankFilterKey='atlas-ranking-filters-v1';
const rankFilterFields=[['name','股票名稱／代號','text'],['price','股價','number'],['change','漲跌幅（%）','number'],['volume','量比（倍）','number'],['foreign','外資連買天數（賣為負）','number'],['trust','投信連買天數（賣為負）','number'],['branch','主力（張）','number'],['holder400','400張週變化（百分點）','number'],['holder1000','1000張週變化（百分點）','number'],['tech','技術分','number'],['chips','籌碼分','number'],['combined','綜合評分','number'],['weightedTotal','加權總分','number'],['continuity','延續性（分）','number'],['correlation','族群連動（分）','number'],['currentVolume','當日成交量（股）','number'],['currentTurnover','當日成交額（元）','number'],['breakout','突破狀態','state']];
function cleanRankFilters(value){return Array.isArray(value)?value.filter(r=>r&&rankFilterFields.some(f=>f[0]===r.key)&&['gte','lte','eq','contains'].includes(r.op)&&String(r.value??'').trim()!=='').slice(0,20).map(r=>({key:r.key,op:r.op,value:String(r.value).slice(0,100)})):[]}
let rankFilters=[];try{rankFilters=cleanRankFilters(JSON.parse(localStorage.getItem(rankFilterKey)||'[]'))}catch{}
function rankFilterValue(item,key){
 const co=item.co;
 if(key==='name')return `${co.name} ${co.symbol} ${co.yahoo}`;
 if(key==='breakout')return technicalBreakout(quoteFor(co)).key;
 if(key==='currentVolume'||key==='currentTurnover'){const a=rankingTradingActivity(co);return key==='currentVolume'?a.volume:a.turnover}
 const n=rankingSortValue(co,key,item);return key==='correlation'&&finite(n)?n*100:n;
}
function matchesRankFilters(item,filters=rankFilters){return filters.every(r=>{
 const v=rankFilterValue(item,r.key);
 if(r.key==='name')return String(v).toLocaleLowerCase().includes(r.value.trim().toLocaleLowerCase());
 if(r.key==='breakout')return v===r.value;
 const target=Number(r.value);if(!finite(v)||!Number.isFinite(target))return false;
 return r.op==='gte'?v>=target:r.op==='lte'?v<=target:v===target;
})}
const unfilteredSortRankingRows=sortRankingRows;
sortRankingRows=function(rows,scope,defaultSort){if(rankFilters.length&&scope!=='momentum-watch'){const keep=scope==='momentum-peers'?(selectedCompany||momentumSourceSymbol):null;let n=0;for(const row of rows)if(row.co?.yahoo===keep||matchesRankFilters(row))rows[n++]=row;rows.length=n}return unfilteredSortRankingRows(rows,scope,defaultSort)};
function rankFilterRow(r={key:'combined',op:'gte',value:''}){
 const type=rankFilterFields.find(f=>f[0]===r.key)?.[2]||'number';
 return `<div class="rank-filter-row"><select data-filter-field aria-label="篩選欄位">${rankFilterFields.map(([key,label])=>`<option value="${key}" ${r.key===key?'selected':''}>${label}</option>`).join('')}</select><select data-filter-op aria-label="比較條件" ${type!=='number'?'hidden':''}>${[['gte','≥'],['lte','≤'],['eq','=']].map(([key,label])=>`<option value="${key}" ${r.op===key?'selected':''}>${label}</option>`).join('')}</select>${type==='state'?`<select data-filter-value aria-label="突破狀態">${[['breakout','突破'],['pending-up','待突破'],['none','無'],['pending-down','待跌破'],['breakdown','跌破']].map(([key,label])=>`<option value="${key}" ${r.value===key?'selected':''}>${label}</option>`).join('')}</select>`:`<input data-filter-value type="${type==='number'?'number':'text'}" ${type==='number'?'step="any"':''} value="${esc(r.value)}" placeholder="${type==='number'?'輸入數值':'名稱或代號'}" aria-label="篩選值">`}<button type="button" data-filter-remove aria-label="刪除此條件">×</button></div>`;
}
const baseRenderRankOptions=renderRankOptions;
/* 篩選股票：與「排行榜欄位」相同的方塊列，點方塊即可設定該欄條件 */
let rankFilterEditing=null;
const rankFilterOps=[['gte','≥'],['lte','≤'],['eq','=']];
const rankBreakoutStates=[['breakout','突破'],['pending-up','待突破'],['none','無'],['pending-down','待跌破'],['breakdown','跌破']];
function rankFilterShort(label){return label.replace(/（.*?）/g,'')}
function rankFilterUnit(label){return (label.match(/（(.*?)）/)||[])[1]||''}
function rankFilterText(r){const f=rankFilterFields.find(x=>x[0]===r.key);if(!f)return '';if(f[2]==='text')return '含「'+r.value+'」';if(f[2]==='state')return (rankBreakoutStates.find(x=>x[0]===r.value)||[0,r.value])[1];return (rankFilterOps.find(x=>x[0]===r.op)||[0,'≥'])[1]+' '+r.value}
function rankFilterEditor(key){
 const f=rankFilterFields.find(x=>x[0]===key);if(!f)return '';const r=rankFilters.find(x=>x.key===key)||{key,op:'gte',value:''},unit=rankFilterUnit(f[1]);
 const input=f[2]==='state'?`<select data-filter-value aria-label="突破狀態">${rankBreakoutStates.map(([k,l])=>`<option value="${k}" ${r.value===k?'selected':''}>${l}</option>`).join('')}</select>`:f[2]==='text'?`<input data-filter-value type="text" value="${esc(r.value)}" placeholder="名稱或代號" aria-label="篩選值">`:`<select data-filter-op aria-label="比較條件">${rankFilterOps.map(([k,l])=>`<option value="${k}" ${r.op===k?'selected':''}>${l}</option>`).join('')}</select><input data-filter-value type="number" step="any" value="${esc(r.value)}" placeholder="輸入數值" aria-label="篩選值">${unit?`<small>${esc(unit)}</small>`:''}`;
 return `<div class="filter-editor" data-filter-key="${key}"><b>${esc(rankFilterShort(f[1]))}</b>${input}<button type="button" data-filter-save>套用</button>${rankFilters.some(x=>x.key===key)?'<button type="button" data-filter-drop>移除條件</button>':''}<button type="button" data-filter-cancel aria-label="收起">取消</button></div>`;
}
function rankFilterSectionHTML(){
 const boxes=rankFilterFields.map(([key,label])=>{const r=rankFilters.find(x=>x.key===key),on=!!r;return `<div class="frame-box filter-box${rankFilterEditing===key?' filter-editing':''}" data-filter-box="${key}" data-active="${on}"><input type="checkbox" data-filter-toggle="${key}" ${on?'checked':''} aria-label="啟用${esc(rankFilterShort(label))}篩選"><button type="button" class="frame-tab" data-filter-edit="${key}">${esc(rankFilterShort(label))}${on?`<small>${esc(rankFilterText(r))}</small>`:''}</button></div>`}).join('');
 return `<h4>篩選股票</h4><p>點方塊設定條件，勾選代表啟用；同時符合所有條件才列入，缺數據的股票不列入。自選股不套用。</p><div class="frame-strip filter-strip" data-strip="filters">${boxes}</div>${rankFilterEditing?rankFilterEditor(rankFilterEditing):''}<div class="rank-filter-actions"><button type="button" data-filter-clear ${rankFilters.length?'':'disabled'}>清除全部篩選</button><span data-filter-message role="status">${rankFilters.length?'已啟用 '+rankFilters.length+' 個條件':'未設定篩選'}</span></div>`;
}
function paintRankFilterSection(message){const sec=rankOptionsDialog.querySelector('.rank-filter-section');if(!sec)return;const strip=sec.querySelector('.filter-strip'),left=strip?.scrollLeft||0;sec.innerHTML=rankFilterSectionHTML();const ns=sec.querySelector('.filter-strip');if(ns)ns.scrollLeft=left;if(message)sec.querySelector('[data-filter-message]').textContent=message;sec.querySelector('.filter-editor [data-filter-value]')?.focus()}
renderRankOptions=function(){baseRenderRankOptions();rankOptionsDialog.querySelector('header').insertAdjacentHTML('afterend',`<section class="rank-filter-section">${rankFilterSectionHTML()}</section>`)};
function refreshRankFilteredViews(){renderMomentumBoard();if(typeof active!=='undefined'&&active&&!selectedCompany)renderPanel();applyRankingLayout()}
function persistRankFilters(){try{localStorage.setItem(rankFilterKey,JSON.stringify(rankFilters))}catch{}if(typeof queueAccountPreference==='function')queueAccountPreference('rankFilters',rankFilters.map(f=>({...f})));refreshRankFilteredViews()}
function saveRankFilterEditor(){
 const ed=rankOptionsDialog.querySelector('.filter-editor');if(!ed)return;const key=ed.dataset.filterKey,f=rankFilterFields.find(x=>x[0]===key),value=ed.querySelector('[data-filter-value]').value.trim(),op=ed.querySelector('[data-filter-op]')?.value||(f[2]==='text'?'contains':'eq');
 if(!value||(f[2]==='number'&&!Number.isFinite(Number(value)))){paintRankFilterSection('請輸入'+(f[2]==='number'?'數值':'文字')+'再套用。');return}
 rankFilters=cleanRankFilters([...rankFilters.filter(x=>x.key!==key),{key,op,value}]);rankFilterEditing=null;persistRankFilters();paintRankFilterSection('已套用：'+rankFilterShort(f[1])+' '+rankFilterText({key,op,value}));
}
rankOptionsDialog.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||!b.closest('.rank-filter-section'))return;
 if(b.dataset.filterEdit){rankFilterEditing=rankFilterEditing===b.dataset.filterEdit?null:b.dataset.filterEdit;paintRankFilterSection();return}
 if(b.hasAttribute('data-filter-save'))saveRankFilterEditor();
 if(b.hasAttribute('data-filter-cancel')){rankFilterEditing=null;paintRankFilterSection()}
 if(b.hasAttribute('data-filter-drop')){const key=b.closest('.filter-editor').dataset.filterKey;rankFilters=rankFilters.filter(x=>x.key!==key);rankFilterEditing=null;persistRankFilters();paintRankFilterSection('已移除條件')}
 if(b.hasAttribute('data-filter-clear')){rankFilters=[];rankFilterEditing=null;persistRankFilters();paintRankFilterSection('已清除篩選')}
});
rankOptionsDialog.addEventListener('change',e=>{const t=e.target;if(!t.matches?.('[data-filter-toggle]'))return;const key=t.dataset.filterToggle;
 if(t.checked){t.checked=false;rankFilterEditing=key;paintRankFilterSection()}
 else{rankFilters=rankFilters.filter(x=>x.key!==key);if(rankFilterEditing===key)rankFilterEditing=null;persistRankFilters();paintRankFilterSection('已移除條件')}});
rankOptionsDialog.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.closest?.('.filter-editor')){e.preventDefault();saveRankFilterEditor()}});
const baseFilterLayout=applyRankingLayout;
applyRankingLayout=function(){baseFilterLayout();for(const b of document.querySelectorAll('[data-rank-options]')){b.textContent=rankFilters.length?`欄位設定 · 篩選${rankFilters.length}`:'欄位設定';b.title=rankFilters.length?'已套用股票篩選，點開可修改或清除':'設定顯示欄位及篩選股票'}};
window.addEventListener('storage',e=>{if(e.key===rankFilterKey){try{rankFilters=cleanRankFilters(JSON.parse(e.newValue||'[]'));refreshRankFilteredViews()}catch{}}});
refreshRankFilteredViews();
/* 欄位設定最下方：「同帳號同步」開關 */
const syncSectionBase=renderRankOptions;
renderRankOptions=function(){syncSectionBase();if(typeof accountSyncGroups==='undefined')return;rankOptionsDialog.querySelector('.rank-sync-section')?.remove();const sec=document.createElement('section');sec.className='rank-sync-section';sec.innerHTML=`<h4>同帳號同步</h4><p>勾選的項目會在同一個 Google 帳號的所有裝置間同步；取消勾選＝這台裝置自己保留，不跟帳號互相覆蓋。此開關只存在這台裝置。</p><div class="frame-strip sync-strip" data-strip="sync">${accountSyncGroups.map(([g,l])=>`<label class="frame-box sync-box" data-on="${!accountSyncOff.has(g)}"><input type="checkbox" data-sync-group="${g}" ${accountSyncOff.has(g)?'':'checked'}><span>${l}</span></label>`).join('')}</div><small class="sync-status">${accountSyncReady?'已登入，同步中':'登入 Google 後生效'}</small>`;rankOptionsDialog.append(sec)};
rankOptionsDialog.addEventListener('change',e=>{const t=e.target;if(!t.matches?.('[data-sync-group]'))return;setAccountSyncGroup(t.dataset.syncGroup,t.checked);t.closest('.sync-box').dataset.on=String(t.checked);t.blur()});
