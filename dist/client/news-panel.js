/* 個股「新聞與公告」：放在 K 線／籌碼區塊下方、「財務數據與估值」上方。
   公告＝公開資訊觀測站重大訊息（官方）；新聞＝媒體標題（每 3 小時更新，僅供參考、不計分）。 */
const newsPanelCache=new Map();
function newsPanelOpen(){try{return localStorage.getItem('atlas-news-open')!=='false'}catch{return true}}
document.addEventListener('toggle',e=>{if(!e.target.classList?.contains('news-fold'))return;try{localStorage.setItem('atlas-news-open',String(e.target.open))}catch{}const h=e.target.querySelector('.news-fold-hint');if(h)h.textContent=e.target.open?'收合':'展開'},true);
async function loadNewsPanelData(co){
 const key=co.yahoo,hit=newsPanelCache.get(key);if(hit&&(hit.loading||Date.now()-hit.at<300000))return hit;
 const entry={loading:true,at:Date.now(),ann:null,news:null};newsPanelCache.set(key,entry);
 const [a,n]=await Promise.all([
  fetch('/api/announcements?symbol='+encodeURIComponent(co.symbol)).then(r=>r.json()).catch(()=>null),
  fetch('/api/company-news?symbol='+encodeURIComponent(co.symbol)+'&name='+encodeURIComponent(co.name),{signal:AbortSignal.timeout(30000)}).then(r=>r.json()).catch(()=>null)
 ]);
 entry.ann=a;entry.news=n;entry.loading=false;entry.at=Date.now();return entry;
}
function newsPanelMarkup(co,entry){
 const ann=entry?.ann?.rows||[],news=entry?.news?.status==='ok'?entry.news.rows||[]:[];
 const annList=entry?.loading?'<p class="news-empty">讀取中…</p>':ann.length?`<ul class="news-list">${ann.slice(0,8).map(r=>`<li><time>${esc(r.date.slice(5))} ${esc(r.time||'')}</time><details><summary>${esc(r.title)}</summary>${r.detail?`<p>${esc(r.detail)}</p>`:''}</details></li>`).join('')}</ul>`:'<p class="news-empty">近 3 週沒有重大訊息。</p>';
 const newsList=entry?.loading?'<p class="news-empty">讀取中…</p>':news.length?`<ul class="news-list">${news.slice(0,8).map(r=>`<li><time>${esc(String(r.date||'').slice(5))}</time><a href="${esc(r.source)}" target="_blank" rel="noopener">${esc(r.title)}</a>${r.publisher?`<small>${esc(r.publisher)}</small>`:''}</li>`).join('')}</ul>`:`<p class="news-empty">${entry?.news?.status==='ok'?'近 30 天沒有相關新聞。':'新聞暫時取得不到，稍後自動重試。'}</p>`;
 return `<section class="stock-news-panel" data-news-symbol="${esc(co.yahoo)}"><details class="news-fold" ${newsPanelOpen()?'open':''}><summary><h3>新聞與公告</h3><small class="news-fold-hint">${newsPanelOpen()?'收合':'展開'}</small></summary><div class="news-cols"><div><h4>公司公告 <small>公開資訊觀測站・官方</small></h4>${annList}</div><div><h4>媒體新聞 <small>${esc(entry?.news?.source?.includes('備份')||entry?.news?.source?.includes('3小時')?'每 3 小時更新':'近 30 天')}・僅供參考</small></h4>${newsList}</div></div></details></section>`;
}
async function paintNewsPanel(){
 if(document.hidden||typeof selectedCompany==='undefined'||!selectedCompany)return;
 const co=typeof companyForSymbol==='function'?companyForSymbol(selectedCompany):null;if(!co||co.market!=='TW')return;
 const anchor=document.querySelector('.stock-financial-outside');if(!anchor)return;
 let panel=document.querySelector('.stock-news-panel');
 if(panel&&panel.dataset.newsSymbol!==co.yahoo){panel.remove();panel=null}
 if(!panel){anchor.insertAdjacentHTML('beforebegin',newsPanelMarkup(co,{loading:true}));panel=document.querySelector('.stock-news-panel')}
 else if(panel.nextElementSibling!==anchor)anchor.before(panel);
 const entry=await loadNewsPanelData(co);if(entry.loading||panel.dataset.painted===String(entry.at))return;
 const open=[...panel.querySelectorAll('details[open] summary')].map(s=>s.textContent);
 const fresh=document.createElement('div');fresh.innerHTML=newsPanelMarkup(co,entry);const next=fresh.firstElementChild;next.dataset.painted=String(entry.at);
 for(const s of next.querySelectorAll('details summary'))if(open.includes(s.textContent))s.parentElement.open=true;
 if(document.querySelector('.stock-news-panel')===panel)panel.replaceWith(next);
}
setInterval(paintNewsPanel,1500);
(()=>{const st=document.createElement('style');st.textContent=`.stock-news-panel{margin:14px 0;padding:12px 14px;border:1px solid var(--line,rgba(120,140,150,.3));border-radius:10px;background:var(--panel,rgba(255,255,255,.04))}
.stock-news-panel h3{margin:0;font-size:16px}.news-fold>summary{display:flex;align-items:center;justify-content:space-between;cursor:pointer;list-style:none;user-select:none}.news-fold>summary::-webkit-details-marker{display:none}.news-fold>summary h3::before{content:'▸';display:inline-block;margin-right:6px;font-size:12px;transition:transform .15s}.news-fold[open]>summary h3::before{transform:rotate(90deg)}.news-fold-hint{font-size:12px;opacity:.6}.news-fold[open]>.news-cols{margin-top:8px}.stock-news-panel h4{margin:4px 0 6px;font-size:13px}.stock-news-panel h4 small{font-weight:400;opacity:.65;margin-left:4px}
.stock-news-panel .news-cols{display:grid;grid-template-columns:1fr 1fr;gap:14px}@media(max-width:760px){.stock-news-panel .news-cols{grid-template-columns:1fr}}
.news-list{list-style:none;margin:0;padding:0}.news-list li{display:grid;grid-template-columns:auto 1fr;gap:2px 8px;padding:6px 0;border-top:1px solid var(--line,rgba(120,140,150,.18));font-size:13px;line-height:1.45}
.news-list li:first-child{border-top:0}.news-list time{opacity:.6;font-variant-numeric:tabular-nums;white-space:nowrap}.news-list a{color:inherit;text-decoration:none}.news-list a:hover{text-decoration:underline}
.news-list small{grid-column:2;opacity:.6;font-size:11px}.news-list details summary{cursor:pointer;list-style:none}.news-list details summary::-webkit-details-marker{display:none}.news-list details p{margin:4px 0 0;opacity:.8;font-size:12px}.news-empty{opacity:.6;font-size:13px;margin:4px 0}`;document.head.append(st)})();
