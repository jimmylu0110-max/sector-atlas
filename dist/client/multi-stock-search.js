/* Exact multi-stock selection; dots between Taiwan codes are separators, ticker suffixes are not. */
function multiStockTokens(raw){
 let text=String(raw||'').normalize('NFKC').trim();
 if(/^\d{4,6}(?:\.\d{4,6})+$/.test(text))text=text.replaceAll('.',' ');
 return [...new Set(text.split(/[\s,，、;；]+/).filter(Boolean))];
}
let multiStockState={raw:'',symbols:new Set(),groups:new Set(),unmatched:[]};
function resolveMultiStocks(raw){
 const tokens=multiStockTokens(raw),symbols=new Set(),groups=new Set(),unmatched=[];
 if(tokens.length<2)return {raw:'',symbols,groups,unmatched};
 const universe=searchableStockUniverse();
 for(const token of tokens){const key=stockSearchKey(token),matches=universe.filter(co=>[co.symbol,co.yahoo,co.name].some(v=>stockSearchKey(v)===key));if(!matches.length)unmatched.push(token);for(const co of matches)symbols.add(co.yahoo)}
 for(const g of chain)if(parseCompanies(g).some(co=>symbols.has(co.yahoo)))groups.add(g.id);
 return {raw:String(raw).trim(),symbols,groups,unmatched};
}
function multiStocksActive(){return multiStockState.raw&&stockSearchInput.value.trim()===multiStockState.raw}
const singleStockMapGroups=currentMapGroups;
currentMapGroups=function(){const base=singleStockMapGroups();if(!multiStocksActive())return base;const ids=new Set(base.map(g=>g.id));return [...base,...chain.filter(g=>multiStockState.groups.has(g.id)&&!ids.has(g.id))]};
const multiStockSortBase=sortRankingRows;
sortRankingRows=function(rows,scope,sort){if(multiStocksActive()){let n=0;for(const row of rows)if(multiStockState.symbols.has(row.co.yahoo))rows[n++]=row;rows.length=n}return multiStockSortBase(rows,scope,sort)};
function highlightMultiStocks(){
 const enabled=multiStocksActive();
 for(const card of document.querySelectorAll('#cards [data-chain]')){const hit=enabled&&multiStockState.groups.has(card.dataset.chain);card.classList.toggle('multi-stock-hit',!!hit);if(enabled){card.classList.toggle('dim',!hit);card.setAttribute('aria-pressed',String(hit))}}
 for(const row of document.querySelectorAll('.momentum-table tbody tr')){const co=row.querySelector('[data-company],[data-momentum-stock]'),id=co?.dataset.company||co?.dataset.momentumStock;row.classList.toggle('multi-stock-row',!!enabled&&multiStockState.symbols.has(id))}
}
const multiStockPatch=patchMapValues;patchMapValues=function(){multiStockPatch();highlightMultiStocks()};
const multiStockDraw=drawMap;drawMap=function(){multiStockDraw();highlightMultiStocks()};
const multiStockLayout=applyRankingLayout;applyRankingLayout=function(){multiStockLayout();highlightMultiStocks()};
const singleStockSearch=showStockSearch;
showStockSearch=function(loadOnline=true){
 const previous=multiStockState.raw,raw=stockSearchInput.value.trim();multiStockState=resolveMultiStocks(raw);
 if(!multiStockState.raw){singleStockSearch(loadOnline);if(previous)renderMomentumBoard({userAction:true});return}
 query=raw.toLowerCase();clearTimeout(automaticStockImportTimer);stockSearchIndex=-1;
 const names=uniqCompanies().filter(co=>multiStockState.symbols.has(co.yahoo)).map(co=>co.name+' '+co.symbol);
 stockSearchResults.innerHTML=`<div class="multi-stock-summary"><b>已選 ${multiStockState.symbols.size} 檔</b><span>${names.map(esc).join('、')}</span>${multiStockState.unmatched.length?'<small>找不到：'+multiStockState.unmatched.map(esc).join('、')+'</small>':''}<small>排行榜僅顯示所選股票；其他篩選條件仍適用。</small><button type="button" data-clear-multi>清除多檔搜尋</button></div>`;
 stockSearchInput.setAttribute('aria-expanded','true');
 if(loadOnline&&stockDirectoryStatus==='idle')loadStockDirectory();
 // Imported directory companies are included without waiting for another quote round-trip.
 for(const co of searchableStockUniverse())if(multiStockState.symbols.has(co.yahoo)&&!uniqCompanies().some(c=>c.yahoo===co.yahoo))registerImportedStock(co);
 multiStockState=resolveMultiStocks(raw);
 renderMomentumBoard({userAction:true});drawMap();drawLinks();
};
stockSearchInput.placeholder='名稱／代號，多檔如 2330.3037';
stockSearchInput.addEventListener('keydown',e=>{if(e.key==='Enter'&&multiStocksActive()){e.preventDefault();e.stopImmediatePropagation();closeStockSearch()}},true);
stockSearchResults.addEventListener('click',e=>{if(e.target.closest('[data-clear-multi]')){stockSearchInput.value='';query='';multiStockState=resolveMultiStocks('');showStockSearch(false);renderMomentumBoard({userAction:true});drawMap();stockSearchInput.focus()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&multiStockState.raw){stockSearchInput.value='';query='';multiStockState=resolveMultiStocks('');renderMomentumBoard({userAction:true});drawMap()}});
