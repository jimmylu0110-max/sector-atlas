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
 // 說明被截短的公告，補上完整說明
 if(a?.rows?.some(r=>r.more)){const full=await fetch('/data/news/full/'+co.symbol.slice(-2)+'.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).catch(()=>null);if(full)for(const r of a.rows){const x=full[co.symbol+':'+r.id];if(x)r.full=x}}
 entry.ann=a;entry.news=n;entry.loading=false;entry.at=Date.now();return entry;
}
const newsShowAll=new Set();
const newsKindTag=k=>k?`<i class="nq-tag ${k==='預測'?'guess':'fact'}" title="依標題用詞自動判斷，不代表已查證">${k}</i>`:'';
function newsAnnItem(r){
 const text=r.full||r.detail||'',pts=newsQuality.points(r.title,text);
 return `<li><time>${esc(r.date.slice(5))} ${esc(r.time||'')}</time><div class="nq-body"><details><summary>${esc(r.title)}</summary>${text?`<p>${esc(text.replace(/\s+(?=\d{1,2}[.、]\s*[^\d\s])/g,'\n'))}${!r.full&&text.length>=400?'…（較早的公告只留前 400 字，完整內容請到公開資訊觀測站查詢）':''}</p>`:''}</details>${pts.length?`<dl class="nq-points">${pts.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`:''}</div></li>`;
}
function newsPanelMarkup(co,entry){
 const ann=entry?.ann?.rows||[],raw=entry?.news?.status==='ok'?entry.news.rows||[]:[],all=newsShowAll.has(co.yahoo);
 const t=newsQuality.tidy(raw,{name:co.name,ann}),hidden=t.low+t.dup;
 const list=all?raw.map(r=>({...r,kind:newsQuality.kindOf(r.title)})):t.rows;
 const annList=entry?.loading?'<p class="news-empty">讀取中…</p>':ann.length?`<ul class="news-list">${ann.slice(0,8).map(newsAnnItem).join('')}</ul>`:'<p class="news-empty">近 3 週沒有重大訊息。</p>';
 const clar=t.clarifications.slice(0,2).map(c=>`<div class="nq-clar"><b>公司 ${esc(c.date.slice(5))} 澄清媒體報導</b>${c.said?`<span>報導：${esc(c.said.slice(0,90))}</span>`:''}${c.reply?`<span>公司：${esc(c.reply.slice(0,110))}</span>`:''}</div>`).join('');
 const newsList=entry?.loading?'<p class="news-empty">讀取中…</p>':clar+(list.length?`<ul class="news-list">${list.map(r=>`<li><time>${esc(String(r.date||'').slice(5))}</time><div class="nq-body"><a href="${esc(r.source)}" target="_blank" rel="noopener">${esc(newsQuality.strip(r.title))}</a><small>${newsKindTag(r.kind)}${r.clar?`<i class="nq-tag clar" title="${esc(r.clar.reply||'')}">公司已澄清</i>`:''}${esc(r.publisher||'')}${r.also?`・另有 ${r.also} 則相同報導`:''}</small></div></li>`).join('')}</ul>`:`<p class="news-empty">${entry?.news?.status==='ok'?(hidden?'近 30 天沒有重要新聞。':'近 30 天沒有相關新聞。'):'新聞暫時取得不到，稍後自動重試。'}</p>`)+(!entry?.loading&&(hidden||all)?`<button type="button" class="nq-more" data-news-all="${esc(co.yahoo)}">${all?'只看整理過的':`已收起 ${hidden} 則重複或低價值內容・全部顯示`}</button>`:'');
 return `<section class="stock-news-panel" data-news-symbol="${esc(co.yahoo)}"><details class="news-fold" ${newsPanelOpen()?'open':''}><summary><h3>新聞與公告</h3><small class="news-fold-hint">${newsPanelOpen()?'收合':'展開'}</small></summary><div class="news-cols"><div><h4>公司公告 <small>公開資訊觀測站・官方</small></h4>${annList}</div><div><h4>媒體新聞 <small>重要的在前・僅供參考</small></h4>${newsList}</div></div></details></section>`;
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-news-all]');if(!b)return;const key=b.dataset.newsAll;newsShowAll.has(key)?newsShowAll.delete(key):newsShowAll.add(key);const panel=b.closest('.stock-news-panel');if(panel)delete panel.dataset.painted;paintNewsPanel()});
async function paintNewsPanel(){
 if(document.hidden||typeof selectedCompany==='undefined'||!selectedCompany)return;
 const co=typeof companyForSymbol==='function'?companyForSymbol(selectedCompany):null;if(!co||co.market!=='TW')return;
 const anchor=document.querySelector('.stock-financial-outside');if(!anchor)return;
 let panel=document.querySelector('.stock-news-panel');
 if(panel&&panel.dataset.newsSymbol!==co.yahoo){panel.remove();panel=null}
 if(!panel){anchor.insertAdjacentHTML('beforebegin',newsPanelMarkup(co,{loading:true}));panel=document.querySelector('.stock-news-panel')}
 else if(panel.nextElementSibling!==anchor)anchor.before(panel);
 const entry=await loadNewsPanelData(co);if(entry.loading||panel.dataset.painted===String(entry.at))return;
 const open=[...panel.querySelectorAll('.news-list details[open]>summary')].map(s=>s.textContent);
 const fresh=document.createElement('div');fresh.innerHTML=newsPanelMarkup(co,entry);const next=fresh.firstElementChild;next.dataset.painted=String(entry.at);
 for(const s of next.querySelectorAll('.news-list details>summary'))if(open.includes(s.textContent))s.parentElement.open=true;
 if(document.querySelector('.stock-news-panel')===panel)panel.replaceWith(next);
}
setInterval(paintNewsPanel,1500);
(()=>{const st=document.createElement('style');st.textContent=`.stock-news-panel{margin:14px 0;padding:12px 14px;border:1px solid var(--line,rgba(120,140,150,.3));border-radius:10px;background:var(--panel,rgba(255,255,255,.04))}
.stock-news-panel h3{margin:0;font-size:16px}.news-fold>summary{display:flex;align-items:center;justify-content:space-between;cursor:pointer;list-style:none;user-select:none}.news-fold>summary::-webkit-details-marker{display:none}.news-fold>summary h3::before{content:'▸';display:inline-block;margin-right:6px;font-size:12px;transition:transform .15s}.news-fold[open]>summary h3::before{transform:rotate(90deg)}.news-fold-hint{font-size:12px;opacity:.6}.news-fold[open]>.news-cols{margin-top:8px}.stock-news-panel h4{margin:4px 0 6px;font-size:13px}.stock-news-panel h4 small{font-weight:400;opacity:.65;margin-left:4px}
.stock-news-panel .news-cols{display:grid;grid-template-columns:1fr 1fr;gap:14px}@media(max-width:760px){.stock-news-panel .news-cols{grid-template-columns:1fr}}
.news-list{list-style:none;margin:0;padding:0}.news-list li{display:grid;grid-template-columns:auto 1fr;gap:2px 8px;padding:6px 0;border-top:1px solid var(--line,rgba(120,140,150,.18));font-size:13px;line-height:1.45}
.news-list li:first-child{border-top:0}.news-list time{opacity:.6;font-variant-numeric:tabular-nums;white-space:nowrap}.news-list a{color:inherit;text-decoration:none}.news-list a:hover{text-decoration:underline}
.news-list small{grid-column:2;opacity:.6;font-size:11px}.news-list details summary{cursor:pointer;list-style:none}.news-list details summary::-webkit-details-marker{display:none}.news-list details p{margin:4px 0 0;opacity:.8;font-size:12px}.news-empty{opacity:.6;font-size:13px;margin:4px 0}
.news-list li{grid-template-columns:minmax(0,1fr)!important}.news-list li>time{font-size:11.5px}.news-list small{grid-column:1!important}.news-list details p{white-space:pre-line;padding:8px 10px;border-radius:6px;background:rgba(120,140,150,.1)}.news-list details summary::after{content:'完整說明 ▾';margin-left:8px;font-size:11px;opacity:.55;white-space:nowrap}.news-list details[open] summary::after{content:'收起 ▴'}.news-list li details{margin:0!important;padding:0!important}.nq-body{min-width:0}.nq-body small{display:flex;flex-wrap:wrap;gap:2px 6px;align-items:center;margin-top:2px}.nq-tag{font-style:normal;font-size:10.5px;line-height:1.5;padding:0 5px;border-radius:4px;border:1px solid currentColor;white-space:nowrap}.nq-tag.fact{color:#3a9c84}.nq-tag.guess{color:#cf8f2e}.nq-tag.clar{color:#fff;background:#b45309;border-color:#b45309}
.nq-points{display:flex;flex-wrap:wrap;gap:2px 10px;margin:4px 0 0;font-size:12px}.nq-points div{display:flex;gap:4px;min-width:0}.nq-points dt{opacity:.6;white-space:nowrap}.nq-points dd{margin:0;font-weight:600;min-width:0;overflow-wrap:anywhere}
.nq-clar{display:grid;gap:2px;margin:0 0 6px;padding:7px 9px;border-left:3px solid #b45309;background:rgba(180,83,9,.09);border-radius:4px;font-size:12px;line-height:1.5}
.nq-more{font:inherit;font-size:12px;margin-top:6px;padding:6px 10px;min-height:32px;border-radius:8px;border:1px solid var(--line,rgba(120,140,150,.3));background:transparent;color:inherit;opacity:.75;cursor:pointer}`;document.head.append(st)})();
