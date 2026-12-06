/* 財報日曆：上方「財報」按鈕（在「新聞」左邊）
   ① 公布進度：月營收（每月 10 日前）、季報（Q1 5/15、Q2 8/14、Q3 11/14、年報 3/31）已公布家數
   ② 自選股：每檔的月營收／季報是否已公布、下一場法說會
   ③ 法說會：公開資訊觀測站「法人說明會一覽」，接下來 75 天與最近 2 週，可只看自選股
   資料由伺服器向公開資訊觀測站取得並快取 3 小時，不需人工更新。 */
(()=>{
 const dlg=document.createElement('dialog');dlg.className='macro-news-dialog earnings-cal-dialog';document.body.append(dlg);
 let cal=null,calAt=0,loading=false,onlyWatch=true,showPast=false;
 const twToday=()=>new Date(Date.now()+8*3600e3).toISOString().slice(0,10);
 const md=d=>d?Number(d.slice(5,7))+'/'+Number(d.slice(8,10)):'';
 const wk=d=>'日一二三四五六'[new Date(d+'T00:00:00Z').getUTCDay()];
 const companyByCode=code=>{try{return uniqCompanies().find(c=>c.symbol===code&&c.market==='TW')||null}catch{return null}};
 const watchCodes=()=>{try{return [...watchlistSymbols].map(y=>String(y).replace(/\..*/,'')).filter(c=>/^\d{4}$/.test(c))}catch{return []}};
 function quarterInfo(key){
  // key 例：2026Q3＝最近已大量公布的季度；下一個截止日依季別推算
  const t=twToday(),y=Number(t.slice(0,4)),dl=[[`${y}-03-31`,`${y-1} 年報（含 Q4）`],[`${y}-05-15`,`${y} Q1`],[`${y}-08-14`,`${y} Q2`],[`${y}-11-14`,`${y} Q3`],[`${y+1}-03-31`,`${y} 年報（含 Q4）`]];
  const next=dl.find(([d])=>d>=t);return {next}}
 async function load(){if(loading)return;if(cal&&Date.now()-calAt<30*60e3)return;loading=true;try{const r=await fetch('/api/earnings-calendar');if(r.ok){cal=await r.json();calAt=Date.now()}}catch{}finally{loading=false}}
 function coButton(code,name){const co=companyByCode(code);return co?`<button type="button" class="ik-news-co" data-news-stock="${esc(co.yahoo)}">${esc(name||co.name)}</button>`:`<b class="ec-co">${esc(name||code)}</b>`}
 function paint(){
  const t=twToday(),watch=new Set(watchCodes());
  if(!cal){dlg.innerHTML=`<div class="workbench-heading"><b>財報日曆</b><button type="button" data-ec-close>收合</button></div><p class="mn-note">${loading?'讀取中…':'暫時無法取得公開資訊觀測站資料，稍後再試。'}</p>`;return}
  const mSet=new Set(cal.monthly?.codes||[]),qSet=new Set(cal.quarter?.codes||[]),month=cal.monthly?.month||'';
  const mDeadline=month?(()=>{const [y,m]=month.split('-').map(Number),d=new Date(Date.UTC(y,m,10));return d.toISOString().slice(0,10)})():'';
  const qi=quarterInfo(cal.quarter?.key),qLabel=cal.quarter?.key?cal.quarter.key.replace('Q',' Q'):'—';
  const w=[...watch],wm=w.filter(c=>mSet.has(c)).length,wq=w.filter(c=>qSet.has(c)).length;
  const conf=cal.conferences||[],upcoming=conf.filter(c=>c.date>=t),past=conf.filter(c=>c.date<t).reverse();
  const nextConf=new Map();for(const c of upcoming)if(!nextConf.has(c.code))nextConf.set(c.code,c);
  const lastConf=new Map();for(const c of past)if(!lastConf.has(c.code))lastConf.set(c.code,c);
  // ① 進度
  const progress=`<div class="ec-progress">
   <div class="ec-card"><b>月營收 ${month?Number(month.slice(5))+' 月':''}</b><span>截止 ${md(mDeadline)}${mDeadline&&mDeadline<t?'（已過）':''}</span><strong>已公布 ${mSet.size} 家</strong>${w.length?`<small>自選 ${wm}/${w.length} 已公布</small>`:''}</div>
   <div class="ec-card"><b>季報 ${esc(qLabel)}</b><span>已公布 ${qSet.size} 家${w.length?` · 自選 ${wq}/${w.length}`:''}</span><strong>下一個截止：${qi.next?`${md(qi.next[0])} ${esc(qi.next[1])}`:'—'}</strong><small>台股多數公司不預告財報日，只能看截止日與是否已公布</small></div></div>`;
  // ② 自選股
  const wRows=w.map(code=>{const co=companyByCode(code);return {code,co,n:nextConf.get(code),l:lastConf.get(code)}}).filter(x=>x.co).sort((a,b)=>(a.n?.date||'9999').localeCompare(b.n?.date||'9999'));
  const watchTable=w.length?`<h4 class="ec-h">自選股</h4><table class="ec-table"><thead><tr><th>公司</th><th>${month?Number(month.slice(5))+'月營收':'月營收'}</th><th>${esc(qLabel)}</th><th>法說會</th></tr></thead><tbody>${wRows.map(x=>`<tr><td>${coButton(x.code,x.co.name)}</td><td>${mSet.has(x.code)?'<span class="ec-ok">✓ 已公布</span>':'<span class="ec-wait">未公布</span>'}</td><td>${qSet.has(x.code)?'<span class="ec-ok">✓</span>':'<span class="ec-wait">未公布</span>'}</td><td>${x.n?`<b>${md(x.n.date)}（${wk(x.n.date)}）</b> ${esc(x.n.time)}`:x.l?`<small>上次 ${md(x.l.date)}</small>`:'<small>—</small>'}</td></tr>`).join('')}</tbody></table>`:'<p class="mn-note">還沒有自選股；在個股按 ☆ 加入後，這裡會列出它們的營收、財報與法說會。</p>';
  // ③ 法說會
  const pick=list=>list.filter(c=>!onlyWatch||watch.has(c.code));
  const list=pick(showPast?past:upcoming).slice(0,onlyWatch?200:150);
  let lastDate='';const items=list.map(c=>{const head=c.date!==lastDate?`<li class="ec-day">${md(c.date)}（${wk(c.date)}）${c.date===t?' · 今天':''}</li>`:'';lastDate=c.date;return head+`<li><span class="mn-meta">${esc(c.time||'')}</span>${coButton(c.code,c.name)}${watch.has(c.code)?'<span class="ec-star">★</span>':''}<span class="ec-place">${esc(c.place||'')}</span>${c.summary?`<small>${esc(c.summary)}</small>`:''}</li>`}).join('');
  const confBlock=`<h4 class="ec-h">法說會</h4><div class="mn-tags"><button type="button" data-ec-filter="watch" class="${onlyWatch?'on':''}">只看自選</button><button type="button" data-ec-filter="all" class="${!onlyWatch?'on':''}">全部</button><span class="ec-sep"></span><button type="button" data-ec-when="next" class="${!showPast?'on':''}">接下來</button><button type="button" data-ec-when="past" class="${showPast?'on':''}">最近 2 週</button></div><ol class="mn-list ec-list">${items||`<li class="mn-empty">${onlyWatch?'自選股在這段期間沒有公告法說會。':'這段期間沒有法說會公告。'}</li>`}</ol>`;
  dlg.innerHTML=`<div class="workbench-heading"><b>財報日曆</b><button type="button" data-ec-close>收合</button></div>${progress}${watchTable}${confBlock}<p class="mn-note">資料來源：公開資訊觀測站（法人說明會一覽、每月營收、財務報表）。更新：${new Date(cal.updatedAt).toLocaleString('zh-TW',{hour12:false}).slice(0,-3)}，約每 3 小時自動更新。</p>`;
 }
 async function open(){paint();dlg.showModal();await load();paint()}
 dlg.addEventListener('click',e=>{if(e.target===dlg||e.target.closest('[data-ec-close]')){dlg.close();return}
  const f=e.target.closest('[data-ec-filter]');if(f){onlyWatch=f.dataset.ecFilter==='watch';paint();return}
  const w=e.target.closest('[data-ec-when]');if(w){showPast=w.dataset.ecWhen==='past';paint();return}
  if(e.target.closest('[data-news-stock]'))setTimeout(()=>dlg.close(),0)});
 function mount(){const wrap=document.querySelector('.topbar-news-alert');if(!wrap||wrap.querySelector('[data-earnings-cal]'))return;const b=document.createElement('button');b.type='button';b.className='macro-news-entry';b.dataset.earningsCal='';b.textContent='財報';b.setAttribute('aria-label','財報日曆：營收、財報公布進度與法說會');wrap.prepend(b)}
 document.addEventListener('click',e=>{if(e.target.closest('[data-earnings-cal]'))open()});
 mount();setTimeout(mount,1600);setTimeout(mount,5200);
 const st=document.createElement('style');st.textContent=`
.earnings-cal-dialog{width:min(760px,95vw)}
.ec-progress{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0}
@media(max-width:560px){.ec-progress{grid-template-columns:1fr}}
.ec-card{display:grid;gap:2px;padding:8px 10px;border:1px solid var(--edge,#ccd);border-radius:9px;font-size:12.5px}
.ec-card b{font-size:13.5px}.ec-card strong{font-size:14px}.ec-card span,.ec-card small{color:var(--muted,#6b7a85);font-size:11.5px}
.ec-h{margin:12px 0 6px;font-size:13.5px}
.ec-table{width:100%;border-collapse:collapse;font-size:12.5px}.ec-table th{font-weight:600;font-size:11.5px;color:var(--muted,#6b7a85);text-align:left;padding:3px 4px;border-bottom:1px solid var(--edge,#ccd)}
.ec-table td{padding:4px;border-bottom:1px solid var(--edge,rgba(120,140,150,.2));white-space:nowrap}
.ec-ok{color:var(--accent,#166b69);font-weight:700}.ec-wait{color:var(--muted,#6b7a85)}
.ec-sep{width:8px}
.ec-list li{display:flex!important;flex-wrap:wrap;gap:2px 6px;align-items:baseline;font-size:12.5px}
.ec-list li.ec-day{font-weight:800;font-size:12.5px;border-bottom:0!important;padding:6px 0 0!important}
.ec-list small{flex-basis:100%;line-height:1.45}.ec-place{color:var(--muted,#6b7a85);font-size:11.5px}.ec-star{color:#d99a00;font-size:11px}
.ec-co{font-size:12px}
.earnings-cal-dialog .ik-news-co{min-height:0!important;height:auto!important;width:auto!important;padding:1px 7px!important;margin:0!important;font-size:12px!important;font-weight:700;line-height:1.5!important;border:0!important;border-radius:5px!important;background:rgba(22,107,105,.12)!important;color:var(--accent,#166b69)!important;box-shadow:none!important}
.earnings-cal-dialog .mn-tags button{min-height:0!important;height:auto!important}`;document.head.append(st);
})();
