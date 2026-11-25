/* Stock-first search, with explicit near-name suggestions and IME-safe input. */
function stockSearchKey(value){
 const variants={'臺':'台','双':'雙','鸿':'鴻','联':'聯','华':'華','亚':'亞','纬':'緯','颖':'穎','积':'積','电':'電','矽':'矽','龙':'龍','达':'達','创':'創','硕':'碩','稳':'穩'};
 return String(value||'').normalize('NFKC').toLowerCase().replace(/[臺双鸿联华亚纬颖积电龙达创硕稳]/g,c=>variants[c]||c).replace(/[\s·（）()－-]/g,'');
}
const stockConfusableGroups=['基積機雞','鴻宏洪弘鋐','健建','穎營影','新欣','亞雅','南楠','力利立','電店','光廣','科柯','晶精','測策','華花','緯偉','聯連'];
const stockPronunciationMap=new Map();
if(typeof stockPronunciationGroups!=='undefined')for(const [sound,chars]of Object.entries(stockPronunciationGroups))for(const char of chars){if(!stockPronunciationMap.has(char))stockPronunciationMap.set(char,new Set());stockPronunciationMap.get(char).add(sound)}
function stockHomophoneMatch(query,name){
 if(query.length<2||!/[\u3400-\u9fff]/.test(query))return false;
 for(let start=0;start<=name.length-query.length;start++){
  let matches=true;
  for(let i=0;i<query.length;i++){const a=query[i],b=name[start+i];if(a===b)continue;const sounds=stockPronunciationMap.get(a),other=stockPronunciationMap.get(b);if(!sounds||!other||![...sounds].some(p=>other.has(p))){matches=false;break}}
  if(matches)return true;
 }
 return false;
}
function stockNameDistance(a,b){
 const matrix=Array.from({length:a.length+1},()=>Array(b.length+1).fill(0));
 for(let i=0;i<=a.length;i++)matrix[i][0]=i;for(let j=0;j<=b.length;j++)matrix[0][j]=j;
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
  const x=a[i-1],y=b[j-1],cost=x===y?0:(stockConfusableGroups.some(g=>g.includes(x)&&g.includes(y))?0.25:1);
  matrix[i][j]=Math.min(matrix[i-1][j]+1,matrix[i][j-1]+1,matrix[i-1][j-1]+cost);
  if(i>1&&j>1&&x===b[j-2]&&a[i-2]===y)matrix[i][j]=Math.min(matrix[i][j],matrix[i-2][j-2]+1);
 }
 return matrix[a.length][b.length];
}
function stockCompanyCore(value){return stockSearchKey(value).replace(/(?:股份有限公司|有限公司|控股公司|公司)$/,'')}
function stockSearchMatches(value,universe=uniqCompanies()){
 const key=stockSearchKey(value),core=stockCompanyCore(value);if(!key)return [];
 const rows=[];
 for(const co of universe){const name=stockSearchKey(co.name),symbol=stockSearchKey(co.symbol),yahoo=stockSearchKey(co.yahoo),fullName=stockSearchKey(co.fullName);let rank=null,approximate=false,homophone=false,distance=0;
  if(key===symbol||key===yahoo)rank=0;else if(key===name||key===fullName)rank=1;else if(name.startsWith(key)||symbol.startsWith(key))rank=2;else if(name.includes(key)||symbol.includes(key)||(fullName&&fullName.includes(key)))rank=3;
  else if(stockHomophoneMatch(core,name)||stockHomophoneMatch(core,stockCompanyCore(co.fullName))){rank=4;approximate=true;homophone=true}
  else if(core.length>=2&&!/\d/.test(core)){
   const limit=core.length>=5?2:1,targets=/^[a-z]+$/.test(core)?[name,symbol]:[name,stockCompanyCore(co.fullName)].filter(Boolean);
   distance=Math.min(...targets.filter(t=>Math.abs(core.length-t.length)<=limit).map(target=>stockNameDistance(core,target)));
   // Reject zero-overlap short names unless a documented confusing character pair matches.
   const shared=targets.some(t=>[...core].some(c=>t.includes(c)||[...t].some(x=>stockConfusableGroups.some(g=>g.includes(c)&&g.includes(x)))));
   if(shared&&distance<=limit){rank=5;approximate=true}
  }
  if(rank!==null)rows.push({co,rank,approximate,homophone,distance});
 }
 return rows.sort((a,b)=>a.rank-b.rank||a.distance-b.distance||a.co.symbol.localeCompare(b.co.symbol)).slice(0,8);
}
let onlineStockDirectory=[],stockDirectoryPromise=null,stockDirectoryStatus='idle',stockDirectoryTimer=0;
function searchableStockUniverse(){const rows=new Map(onlineStockDirectory.map(co=>[co.symbol,co]));for(const co of uniqCompanies())rows.set(co.symbol,{...rows.get(co.symbol),...co});return [...rows.values()]}
async function loadStockDirectory(){
 if(stockDirectoryPromise)return stockDirectoryPromise;
 stockDirectoryStatus='loading';
 stockDirectoryPromise=(async()=>{
  const accept=data=>{if(!Array.isArray(data.rows)||!data.rows.length)return;const rows=data.rows.filter(r=>/^\d{4}$/.test(r.symbol)&&['TWSE','TPEx'].includes(r.exchange)&&r.yahoo===r.symbol+(r.exchange==='TPEx'?'.TWO':'.TW')&&typeof r.name==='string');onlineStockDirectory=data.status==='ok'?rows:[...new Map([...onlineStockDirectory,...rows].map(r=>[r.yahoo,r])).values()];stockDirectoryStatus='ready';if(stockSearchInput.value.trim()&&!stockSearchComposing&&stockSearchInput.getAttribute('aria-expanded')==='true')showStockSearch(false)};
  try{accept(await fetch('/stock-directory.json').then(r=>r.ok?r.json():Promise.reject()))}catch{}
  try{accept(await fetch('/api/stock-directory',{signal:AbortSignal.timeout(16000)}).then(r=>r.ok?r.json():Promise.reject()))}catch{if(!onlineStockDirectory.length)stockDirectoryStatus='failed'}
  if(stockSearchInput.value.trim()&&!stockSearchComposing&&stockSearchInput.getAttribute('aria-expanded')==='true')showStockSearch(false);
 })();return stockDirectoryPromise;
}
const stockImportPending=new Set(),stockImportOpenRequests=new Set();let automaticStockImportTimer=0;
function scheduleAutomaticStockImport(raw,stocks){
 clearTimeout(automaticStockImportTimer);const exact=stocks.filter(x=>!x.approximate&&(x.rank===0||x.rank===1));if(exact.length!==1||uniqCompanies().some(co=>co.symbol===exact[0].co.symbol))return;
 automaticStockImportTimer=setTimeout(()=>{if(!stockSearchComposing&&stockSearchInput.value.trim()===raw)importSearchedStock(exact[0].co.yahoo,null,{open:false})},350);
}
async function importSearchedStock(symbol,button=null,{open=true}={}){
 const row=onlineStockDirectory.find(r=>r.yahoo===symbol);if(!row)return;if(open)stockImportOpenRequests.add(symbol);if(stockImportPending.has(symbol))return;
 stockImportPending.add(symbol);const before=button?.innerHTML;if(button){button.disabled=true;button.innerHTML=`<span><b>${esc(row.name)} ${esc(row.symbol)}</b></span><small>正在加入排行及載入股價…</small>`;}
 try{
  const data=await fetch('/api/quotes?symbols='+encodeURIComponent(row.yahoo),{signal:AbortSignal.timeout(25000)}).then(r=>r.ok?r.json():Promise.reject());
  if(!data.quotes?.[row.yahoo]?.bars?.length)throw Error('quote unavailable');
  const co=registerImportedStock(row);if(!co)throw Error('invalid stock');mergeQuoteObservations(data.quotes);
  if(typeof loadFundamentals==='function')loadFundamentals(chain.find(g=>g.id===co.groupId),[co]);if(typeof loadCompanyNews==='function')loadCompanyNews(co);if(typeof loadFlows==='function')loadFlows();
  if(stockImportOpenRequests.has(symbol)){query='';stockSearchInput.value='';stockSearchResults.innerHTML='';stockSearchInput.setAttribute('aria-expanded','false');stockSearchInput.removeAttribute('aria-activedescendant');stockSearchInput.blur();
  active=co.groupId;selectedCompany=co.yahoo;momentumSourceSymbol=null;renderPanel({userAction:true});renderMomentumBoard({userAction:true});drawMap();requestAnimationFrame(()=>$('.stock-terminal')?.scrollIntoView({behavior:'instant',block:'start'}));
  }else{renderMomentumBoard();if(stockSearchInput.value.trim())showStockSearch(false)}
  fetch('/api/intraday?symbols='+encodeURIComponent(co.yahoo)).then(r=>r.ok?r.json():Promise.reject()).then(d=>{Object.assign(intradayVolume,d.rows||{});renderMomentumBoard();if(selectedCompany===co.yahoo)renderPanel()}).catch(()=>{});
 }catch{if(button?.isConnected){button.innerHTML=before;const label=button.querySelector('small');if(label)label.textContent='股價來源暫未回應 · 點選重試'}}finally{stockImportPending.delete(symbol);stockImportOpenRequests.delete(symbol);if(button)button.disabled=false}
}
const stockSearchInput=$('#search'),stockSearchResults=$('#results');
document.querySelector('.topbar').after(stockSearchResults);
stockSearchResults.classList.add('stock-search-results');stockSearchResults.setAttribute('role','listbox');stockSearchResults.setAttribute('aria-label','股票與產業搜尋結果');
stockSearchInput.setAttribute('role','combobox');stockSearchInput.setAttribute('aria-autocomplete','list');stockSearchInput.setAttribute('aria-controls','results');stockSearchInput.setAttribute('aria-expanded','false');stockSearchInput.setAttribute('autocomplete','off');
let stockSearchComposing=false,stockSearchIndex=-1;
const stockSearchHistoryKey='atlas-search-history-v1';
let stockSearchHistory=[];
try{const saved=JSON.parse(localStorage.getItem(stockSearchHistoryKey)||'[]');if(Array.isArray(saved))stockSearchHistory=saved.filter(r=>r&&['stock','group'].includes(r.kind)&&typeof r.id==='string'&&typeof r.name==='string').slice(0,8)}catch{}
function rememberStockSearch(button){
 const id=button.dataset.company||button.dataset.importStock||button.dataset.chain;if(!id)return;
 const kind=button.dataset.chain?'group':'stock',co=kind==='stock'?searchableStockUniverse().find(c=>c.yahoo===id):chain.find(c=>c.id===id);
 if(!co)return;const row={kind,id,name:co.name,symbol:co.symbol||'',exchange:co.exchange,industry:co.industry};
 stockSearchHistory=[row,...stockSearchHistory.filter(r=>r.kind!==kind||r.id!==id)].slice(0,8);
 try{localStorage.setItem(stockSearchHistoryKey,JSON.stringify(stockSearchHistory))}catch{}
}
function showStockSearchHistory(){
 if(document.activeElement!==stockSearchInput){closeStockSearch();return}
 const registered=new Set(uniqCompanies().map(c=>c.yahoo));
 const rows=stockSearchHistory.filter(r=>r.kind==='stock'||chain.some(c=>c.id===r.id));
 // Retain enough directory metadata to reopen a previously imported Taiwan stock after reload.
 for(const r of rows)if(r.kind==='stock'&&!registered.has(r.id)&&!onlineStockDirectory.some(c=>c.yahoo===r.id)&&/^\d{4}\.(TW|TWO)$/.test(r.id))onlineStockDirectory.push({yahoo:r.id,symbol:r.symbol,name:r.name,exchange:r.exchange|| (r.id.endsWith('.TWO')?'TPEx':'TWSE'),industry:r.industry});
 stockSearchResults.innerHTML='<span class="search-empty" style="grid-column:1/-1">最近搜尋</span>'+ (rows.length?rows.map((r,i)=>`<button id="stock-search-history-${i}" role="option" aria-selected="false" ${r.kind==='group'?'data-chain':registered.has(r.id)?'data-company':'data-import-stock'}="${esc(r.id)}"><span><b>${esc(r.name)}</b> <strong>${esc(r.symbol)}</strong></span><small>${r.kind==='group'?'產業板塊':'最近搜尋'}</small></button>`).join(''):'<span class="search-empty">尚無搜尋紀錄</span>');
 stockSearchInput.setAttribute('aria-expanded','true');
}
function markStockSearch(index){const buttons=[...stockSearchResults.querySelectorAll('[role="option"]')];stockSearchIndex=index;buttons.forEach((b,i)=>{b.classList.toggle('search-highlight',i===index);b.setAttribute('aria-selected',String(i===index))});if(buttons[index])stockSearchInput.setAttribute('aria-activedescendant',buttons[index].id);else stockSearchInput.removeAttribute('aria-activedescendant')}
function showStockSearch(loadOnline=true){
 const remembered=!loadOnline?stockSearchResults.querySelector('[aria-selected="true"]'):null,rememberedSymbol=remembered?.dataset.company||remembered?.dataset.importStock;
 const raw=stockSearchInput.value.trim();query=raw.toLowerCase();stockSearchIndex=-1;stockSearchInput.removeAttribute('aria-activedescendant');
 if(!raw){clearTimeout(automaticStockImportTimer);showStockSearchHistory();drawMap();return}
 if(loadOnline&&stockDirectoryStatus==='failed'){stockDirectoryPromise=null;stockDirectoryStatus='idle'}
 if(loadOnline&&stockDirectoryStatus==='idle'){clearTimeout(stockDirectoryTimer);stockDirectoryTimer=setTimeout(loadStockDirectory,180)}
 const stocks=stockSearchMatches(raw,searchableStockUniverse()),registered=new Set(uniqCompanies().map(c=>c.symbol)),groups=chain.filter(c=>stockSearchKey([c.name,c.products].join(' ')).includes(stockSearchKey(raw))).slice(0,4);
 scheduleAutomaticStockImport(raw,stocks);const rankMap=typeof overallMomentumRanks==='function'?overallMomentumRanks():new Map();
 stockSearchResults.innerHTML=stocks.map(({co,approximate,homophone},i)=>`<button id="stock-search-${i}" role="option" aria-selected="false" ${registered.has(co.symbol)?'data-company':'data-import-stock'}="${esc(co.yahoo)}"><span><b>${esc(co.name)}</b> <strong>${esc(co.symbol)}</strong>${homophone?'<em>同音比對</em>':approximate?'<em>你可能要找</em>':''}</span><small>${registered.has(co.symbol)?esc((co.groupName||chain.find(g=>g.id===co.groupId)?.name||'台股')+(importedStocks.has(co.yahoo)?' · 已加入排行':'')+(rankMap.get(co.yahoo)?' · 動能榜 #'+rankMap.get(co.yahoo):'')):esc((co.exchange==='TPEx'?'上櫃':'上市')+' · '+(officialIndustryNames[co.industry]||'官方產業 '+co.industry)+(stockImportPending.has(co.yahoo)?' · 正在加入排行…':' · 完整名稱／代碼自動加入'))}</small></button>`).join('')+groups.map((c,i)=>`<button id="stock-search-group-${i}" role="option" aria-selected="false" data-chain="${esc(c.id)}"><span><b>${esc(c.name)}</b></span><small>產業板塊</small></button>`).join('')||`<span class="search-empty">${stockDirectoryStatus==='loading'||stockDirectoryStatus==='idle'?'正在查詢完整上市櫃名單…':stockDirectoryStatus==='failed'?'名單來源暫未回應，請稍後重新搜尋。':'找不到符合的上市櫃公司，請試完整名稱或代碼。'}</span>`;
 stockSearchInput.setAttribute('aria-expanded','true');if(rememberedSymbol){const options=[...stockSearchResults.querySelectorAll('[role="option"]')],index=options.findIndex(b=>(b.dataset.company||b.dataset.importStock)===rememberedSymbol);if(index>=0)markStockSearch(index)}drawMap();
}
stockSearchInput.oninput=()=>{if(!stockSearchComposing)showStockSearch()};
function closeStockSearch(){
 clearTimeout(automaticStockImportTimer);stockSearchResults.innerHTML='';stockSearchInput.setAttribute('aria-expanded','false');stockSearchInput.removeAttribute('aria-activedescendant');stockSearchIndex=-1;
}
// Only an active search interaction may expose history; outside taps dismiss it.
document.addEventListener('pointerdown',e=>{if(e.target!==stockSearchInput&&!stockSearchResults.contains(e.target))closeStockSearch()},true);
document.addEventListener('focusin',e=>{if(e.target!==stockSearchInput&&!stockSearchResults.contains(e.target))closeStockSearch()});
window.addEventListener('blur',closeStockSearch);
function reopenStockSearch(){
 if(stockSearchComposing)return;
 if(stockSearchInput.getAttribute('aria-expanded')!=='true'||!stockSearchResults.childElementCount)showStockSearch();
}
stockSearchInput.addEventListener('focus',reopenStockSearch);
stockSearchInput.addEventListener('click',reopenStockSearch);
stockSearchInput.addEventListener('compositionstart',()=>{stockSearchComposing=true;clearTimeout(automaticStockImportTimer)});
stockSearchInput.addEventListener('compositionend',()=>{stockSearchComposing=false;showStockSearch()});
stockSearchInput.addEventListener('keydown',e=>{if(e.isComposing||stockSearchComposing)return;const buttons=[...stockSearchResults.querySelectorAll('[role="option"]')];if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(!buttons.length)return;e.preventDefault();markStockSearch((stockSearchIndex+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length)}else if(e.key==='Enter'&&buttons.length){e.preventDefault();buttons[Math.max(0,stockSearchIndex)].click()}else if(e.key==='Escape'){stockSearchResults.innerHTML='';stockSearchInput.setAttribute('aria-expanded','false');stockSearchInput.removeAttribute('aria-activedescendant')}});
stockSearchResults.addEventListener('click',e=>{const chosen=e.target.closest('[data-company],[data-import-stock],[data-chain]');if(chosen)rememberStockSearch(chosen);const add=e.target.closest('[data-import-stock]');if(add){e.preventDefault();e.stopPropagation();importSearchedStock(add.dataset.importStock,add);return}const button=e.target.closest('[data-company],[data-chain]');if(!button)return;query='';stockSearchInput.setAttribute('aria-expanded','false');stockSearchInput.removeAttribute('aria-activedescendant');stockSearchInput.blur();requestAnimationFrame(()=>{if(stockSearchInput.getAttribute('aria-expanded')!=='true')stockSearchResults.innerHTML=''})},true);
