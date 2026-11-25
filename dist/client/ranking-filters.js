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
sortRankingRows=function(rows,scope,defaultSort){if(rankFilters.length&&scope!=='momentum-watch'){let n=0;for(const row of rows)if(matchesRankFilters(row))rows[n++]=row;rows.length=n}return unfilteredSortRankingRows(rows,scope,defaultSort)};
function rankFilterRow(r={key:'combined',op:'gte',value:''}){
 const type=rankFilterFields.find(f=>f[0]===r.key)?.[2]||'number';
 return `<div class="rank-filter-row"><select data-filter-field aria-label="篩選欄位">${rankFilterFields.map(([key,label])=>`<option value="${key}" ${r.key===key?'selected':''}>${label}</option>`).join('')}</select><select data-filter-op aria-label="比較條件" ${type!=='number'?'hidden':''}>${[['gte','≥'],['lte','≤'],['eq','=']].map(([key,label])=>`<option value="${key}" ${r.op===key?'selected':''}>${label}</option>`).join('')}</select>${type==='state'?`<select data-filter-value aria-label="突破狀態">${[['breakout','突破'],['pending-up','待突破'],['none','無'],['pending-down','待跌破'],['breakdown','跌破']].map(([key,label])=>`<option value="${key}" ${r.value===key?'selected':''}>${label}</option>`).join('')}</select>`:`<input data-filter-value type="${type==='number'?'number':'text'}" ${type==='number'?'step="any"':''} value="${esc(r.value)}" placeholder="${type==='number'?'輸入數值':'名稱或代號'}" aria-label="篩選值">`}<button type="button" data-filter-remove aria-label="刪除此條件">×</button></div>`;
}
const baseRenderRankOptions=renderRankOptions;
renderRankOptions=function(){baseRenderRankOptions();rankOptionsDialog.querySelector('header').insertAdjacentHTML('afterend',`<section class="rank-filter-section"><h4>篩選股票</h4><p>同時符合所有條件；先篩選全部股票，再顯示前50／100檔。缺少條件所需數據的股票不列入。適用排行榜及產業內排行；自選股不套用，保留完整清單。</p><div data-filter-rows>${rankFilters.map(rankFilterRow).join('')}</div><div class="rank-filter-actions"><button type="button" data-filter-add>＋條件</button><button type="button" data-filter-apply>套用篩選</button><button type="button" data-filter-clear>清除篩選</button></div><p data-filter-message role="status">${rankFilters.length?'已啟用 '+rankFilters.length+' 個條件':'未設定篩選'}</p></section>`)};
function refreshRankFilteredViews(){renderMomentumBoard();if(typeof active!=='undefined'&&active&&!selectedCompany)renderPanel();applyRankingLayout()}
function persistRankFilters(){try{localStorage.setItem(rankFilterKey,JSON.stringify(rankFilters))}catch{}refreshRankFilteredViews()}
function collectRankFilterDraft(){return [...rankOptionsDialog.querySelectorAll('.rank-filter-row')].map(row=>({key:row.querySelector('[data-filter-field]').value,op:row.querySelector('[data-filter-op]').value,value:row.querySelector('[data-filter-value]').value.trim()}))}
// Apply explicitly so partial input cannot repeatedly move the ranking.
rankOptionsDialog.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.hasAttribute('data-filter-add')){if(rankOptionsDialog.querySelectorAll('.rank-filter-row').length<20)rankOptionsDialog.querySelector('[data-filter-rows]').insertAdjacentHTML('beforeend',rankFilterRow());}
 if(b.hasAttribute('data-filter-remove'))b.closest('.rank-filter-row').remove();
 if(b.hasAttribute('data-filter-clear')){rankFilters=[];persistRankFilters();renderRankOptions()}
 if(b.hasAttribute('data-filter-apply')){
  const draft=collectRankFilterDraft(),message=rankOptionsDialog.querySelector('[data-filter-message]');
  if(draft.some(r=>!r.value||(rankFilterFields.find(f=>f[0]===r.key)[2]==='number'&&!Number.isFinite(Number(r.value))))){message.textContent='請填入每個條件的數值或文字，或刪除空白條件。';return}
  rankFilters=cleanRankFilters(draft);persistRankFilters();message.textContent=rankFilters.length?'已套用 '+rankFilters.length+' 個條件；此裝置已記住。':'已清除篩選';
 }
});
rankOptionsDialog.addEventListener('change',e=>{if(!e.target.matches('[data-filter-field]'))return;const row=e.target.closest('.rank-filter-row');row.outerHTML=rankFilterRow({key:e.target.value,op:'gte',value:''})});
const baseFilterLayout=applyRankingLayout;
applyRankingLayout=function(){baseFilterLayout();for(const b of document.querySelectorAll('[data-rank-options]')){b.textContent=rankFilters.length?`欄位設定 · 篩選${rankFilters.length}`:'欄位設定';b.title=rankFilters.length?'已套用股票篩選，點開可修改或清除':'設定顯示欄位及篩選股票'}};
window.addEventListener('storage',e=>{if(e.key===rankFilterKey){try{rankFilters=cleanRankFilters(JSON.parse(e.newValue||'[]'));refreshRankFilteredViews()}catch{}}});
refreshRankFilteredViews();
