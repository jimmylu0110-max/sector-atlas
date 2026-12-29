/* 新聞：①上方「新聞」按鈕＝大盤／總體重大新聞（利率、匯率、關稅、美股、經濟數據…，一天更新 3 次）
        ②產業 K 線下方＝這個板塊成員近 3 週較重要的新聞與重大訊息（去掉論壇閒聊與清單型標題） */
(()=>{
 const fmtUrl=u=>!u?'':u.startsWith('g:')?'https://news.google.com/rss/articles/'+u.slice(2)+'?oc=5':u;
 // ── ① 總體新聞 ──
 const dlg=document.createElement('dialog');dlg.className='macro-news-dialog';document.body.append(dlg);
 let macro=null,macroAt=0,macroTag='全部';
 async function loadMacro(){if(macro&&Date.now()-macroAt<15*60e3)return macro;try{const r=await fetch('/data/news/macro.json',{cache:'no-cache'});if(r.ok){macro=await r.json();macroAt=Date.now()}}catch{}return macro}
 function paintMacro(){const rows=macro?.rows||[],tags=['全部',...new Set(rows.map(r=>r.tag))],list=rows.filter(r=>macroTag==='全部'||r.tag===macroTag);
  dlg.innerHTML=`<div class="workbench-heading"><b>大盤與總體重大新聞</b><button type="button" data-macro-close>收合</button></div>
  <div class="mn-tags">${tags.map(t=>`<button type="button" data-macro-tag="${esc(t)}" class="${t===macroTag?'on':''}">${esc(t)}</button>`).join('')}</div>
  <ol class="mn-list">${list.length?list.map(r=>`<li><span class="mn-meta">${esc(r.date.slice(5))} · ${esc(r.tag)}</span><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.title.replace(/\s-\s[^-]+$/,''))}</a><small>${typeof newsKindTag==='function'?newsKindTag(r.kind):''} ${esc(r.publisher||'')}${r.also?`・另有 ${r.also} 則相同報導`:''}</small></li>`).join(''):'<li class="mn-empty">新聞資料準備中（每天 08:20、14:20、20:20 更新）</li>'}</ol>
  <p class="mn-note">標題與連結來自 Google 新聞，點開到原媒體閱讀全文。「事實／預測」依標題用詞自動判斷。${macro?.updatedAt?`更新：${new Date(macro.updatedAt).toLocaleString('zh-TW',{hour12:false}).slice(0,-3)}`:''}</p>`}
 async function openMacro(){paintMacro();dlg.showModal();await loadMacro();paintMacro()}
 dlg.addEventListener('click',e=>{if(e.target===dlg||e.target.closest('[data-macro-close]')){dlg.close();return}const t=e.target.closest('[data-macro-tag]');if(t){macroTag=t.dataset.macroTag;paintMacro()}});
 function mountButton(){const bar=document.querySelector('.topbar');if(!bar||bar.querySelector('[data-macro-news]'))return;const alert=bar.querySelector('[data-price-alert-manager]');const b=document.createElement('button');b.type='button';b.className='macro-news-entry';b.dataset.macroNews='';b.textContent='新聞';b.setAttribute('aria-label','大盤與總體重大新聞');
  if(alert){const wrap=document.createElement('span');wrap.className='topbar-news-alert';alert.replaceWith(wrap);wrap.append(b,alert)}else bar.append(b)}
 document.addEventListener('click',e=>{if(e.target.closest('[data-macro-news]'))openMacro()});
 mountButton();setTimeout(mountButton,1500);setTimeout(mountButton,5000);
 // ── ② 板塊新聞 ──
 let digest=null,digestLoading=false;
 function loadDigest(){if(digest||digestLoading)return;digestLoading=true;fetch('/data/news-digest.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(d=>{digest=d||{rows:{}};for(const el of document.querySelectorAll('[data-ik-news]')){const g=chain.find(c=>c.id===el.dataset.ikNews);if(g)el.outerHTML=window.industryNewsMarkup(g)}}).catch(()=>{}).finally(()=>{digestLoading=false})}
 setInterval(()=>{digest=null},20*60e3);
 window.industryNewsMarkup=function(group){
  if(!group)return '';if(!digest){loadDigest();return `<section class="ik-news" data-ik-news="${esc(group.id)}"><h4>板塊重要新聞</h4><p class="ik-news-empty">載入中…</p></section>`}
  const members=(typeof visibleCompanies==='function'?visibleCompanies(group):parseCompanies(group)).filter(c=>c.market==='TW'),seen=new Set(),items=[];
  for(const co of members)for(const x of digest.rows?.[co.symbol]||[]){const k=x.t.replace(/\s+/g,'').slice(0,22);if(seen.has(k))continue;seen.add(k);items.push({...x,co})}
  items.sort((a,b)=>(b.w??0)-(a.w??0)||b.d.localeCompare(a.d));
  const top=items.slice(0,10);
  return `<section class="ik-news" data-ik-news="${esc(group.id)}"><h4>板塊重要新聞<small>${members.length} 檔成員 · 近 3 週・重要的在前</small></h4>${top.length?`<ul>${top.map(x=>`<li><span class="ik-news-meta">${esc(x.d.slice(5))}</span><button type="button" class="ik-news-co" data-news-stock="${esc(x.co.yahoo)}">${esc(x.co.name)}</button>${x.u?`<a href="${esc(fmtUrl(x.u))}" target="_blank" rel="noopener">${esc(x.t)}</a>`:`<span>${esc(x.t)}${x.g?`<em>${esc(x.g)}</em>`:''}</span>`}<small>${typeof newsKindTag==='function'?newsKindTag(x.k):''}${x.c?'<i class="nq-tag clar">公司已澄清</i>':''} ${esc(x.p)}</small></li>`).join('')}</ul>`:'<p class="ik-news-empty">近 3 週沒有成員的重要新聞。</p>'}</section>`;
 };
 document.addEventListener('click',e=>{const b=e.target.closest('[data-news-stock]');if(!b)return;try{selectedCompany=b.dataset.newsStock;renderPanel({userAction:true})}catch{}});
 const st=document.createElement('style');st.textContent=`
.topbar-news-alert{grid-column:3!important;grid-row:1!important;justify-self:end;display:inline-flex;gap:4px;align-items:center}
.topbar-news-alert>button{grid-column:auto!important;font-size:11px!important;padding:3px 6px!important;min-height:28px!important;height:28px;line-height:1.3!important;white-space:nowrap;border-radius:8px}
@media (max-width:760px){.topbar-news-alert>button{font-size:10px!important;padding:3px 5px!important}}
.macro-news-dialog{width:min(680px,94vw);max-height:86vh;padding:12px 14px;border-radius:12px;border:1px solid var(--edge,#ccd);background:var(--panel,#fff);color:var(--text,#222)}
.macro-news-dialog .mn-tags{display:flex;flex-wrap:wrap;gap:4px;margin:8px 0}
.macro-news-dialog .mn-tags button{font:inherit;font-size:12px;padding:2px 9px;border-radius:999px;border:1px solid var(--edge,#ccd);background:transparent;color:inherit;cursor:pointer}
.macro-news-dialog .mn-tags button.on{background:var(--accent,#166b69);color:#fff;border-color:var(--accent,#166b69)}
.macro-news-dialog .mn-list{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.macro-news-dialog .mn-list li{display:grid;gap:1px;padding-bottom:7px;border-bottom:1px solid var(--edge,rgba(120,140,150,.25))}
.macro-news-dialog .mn-meta,.macro-news-dialog small,.macro-news-dialog .mn-note{font-size:11px;color:var(--muted,#6b7a85)}
.macro-news-dialog a{color:var(--text,inherit);text-decoration:none;font-size:14px;line-height:1.45}.macro-news-dialog a:hover{text-decoration:underline}
.ik-news{margin:8px 0 2px;padding-top:6px;border-top:1px solid var(--edge,rgba(120,140,150,.3))}
.ik-news h4{margin:0 0 6px;font-size:13px;display:flex;gap:8px;align-items:baseline}.ik-news h4 small{font-weight:400;font-size:11px;color:var(--muted,#6b7a85)}
.ik-news ul{list-style:none;margin:0;padding:0;display:grid;gap:6px}
.ik-news li{display:flex;flex-wrap:wrap;gap:2px 6px;align-items:baseline;font-size:12.5px;line-height:1.45}
.ik-news .ik-news-meta{font-size:11px;color:var(--muted,#6b7a85);font-variant-numeric:tabular-nums}
.ik-news .ik-news-co{font:inherit;font-size:11px;font-weight:700;padding:0 5px;border-radius:4px;border:0;background:rgba(22,107,105,.12);color:var(--accent,#166b69);cursor:pointer}
.ik-news a{color:var(--text,inherit);text-decoration:none;flex:1 1 60%;min-width:0}.ik-news a:hover{text-decoration:underline}
.ik-news li em{display:block;font-style:normal;font-size:11.5px;opacity:.75}
.ik-news li small{font-size:10.5px;color:var(--muted,#6b7a85)}.ik-news-empty{font-size:12px;color:var(--muted,#6b7a85);margin:0}`;document.head.append(st);
})();
