/* 「買這家公司等於買什麼」：放在題材與歷史最上面，用白話一次看懂
   ①營收靠什麼賺（營收比重條）②在產業鏈做什麼、需求從哪來 ③賺錢門檻、要盯的數字、主要風險 ④最近營運數字 ⑤相關題材（可點） */
(()=>{
 if(typeof companyTimelineMarkup!=='function')return;
 const base=companyTimelineMarkup,GENERIC=/這是來源的營收分類名稱|未另列細項|不推定/;
 const COLORS=['#166b69','#c47a18','#3a6fb0','#8a4fb5','#b0476b','#7a8792'];
 const short=(t,n)=>{t=String(t||'').trim();if(t.length<=n)return t;const cut=t.slice(0,n),i=Math.max(cut.lastIndexOf('。'),cut.lastIndexOf('；'));return (i>n*.5?cut.slice(0,i+1):cut+'…')};
 function groupsOf(co){return chain.filter(g=>!/^official-/.test(g.id)&&!g.foreignSector&&parseCompanies(g).some(c=>c.yahoo===co.yahoo)).map(g=>({g,n:parseCompanies(g).length}))}
 function latestOps(co){
  const last=k=>{try{const a=financeSeries(co,k);return a?.length?a[a.length-1]:null}catch{return null}},mr=last('monthlyRevenue'),gm=last('grossMargin'),eps=last('eps'),parts=[];
  const f=(v,d=1)=>Number.isFinite(v)?v.toFixed(d):'—',sg=v=>Number.isFinite(v)?`<span class="${v>=0?'positive':'negative'}">${v>=0?'+':''}${v.toFixed(1)}%</span>`:'—';
  if(mr)parts.push(`${mr.date.slice(0,7).replace('-','/')} 月營收 ${f(mr.value??mr.revenue,1)} 億，年增 ${sg(mr.yoy)}、月增 ${sg(mr.mom)}`);
  if(gm)parts.push(`${gm.date.slice(0,7).replace('-','/')} 季毛利率 ${f(gm.value)}%`);
  if(eps)parts.push(`單季 EPS ${f(eps.value,2)} 元`);
  return parts.join('；');
 }
 function buyMarkup(co){
  const mix=typeof selectedCompanyRevenue==='function'?selectedCompanyRevenue(co):null,items=[...(mix?.rows||[])].filter(r=>r.percent>0).sort((a,b)=>b.percent-a.percent);
  const gs=groupsOf(co),withRole=gs.filter(x=>x.g.role).sort((a,b)=>(!!b.g.metrics-!!a.g.metrics)||a.n-b.n),primary=withRole[0]?.g||null;
  if(!items.length&&!primary)return '';
  const top=items.filter(r=>r.name!=='其他'&&r.percent>=5).slice(0,2).map(r=>`${r.name}（${r.percent.toFixed(0)}%）`).join('、');
  const lead=`${esc(co.name)}${top?`主要靠 <b>${esc(top)}</b> 賺錢`:''}${primary?`${top?'，':''}在「${esc(primary.name)}」這一環${primary.products&&primary.products!==primary.name?`，產品像是 ${esc(primary.products)}`:''}`:''}。`;
  const shown=items.slice(0,5),other=items.slice(5).reduce((s,r)=>s+r.percent,0);
  const bar=shown.length?`<div class="cb-bar">${shown.map((r,i)=>`<i style="width:${r.percent}%;background:${COLORS[i]}" title="${esc(r.name)} ${r.percent.toFixed(1)}%"></i>`).join('')}${other>0?`<i style="width:${other}%;background:${COLORS[5]}"></i>`:''}</div>
   <ul class="cb-legend">${shown.map((r,i)=>{const m=typeof revenuePlainMeaning==='function'?revenuePlainMeaning(r.name):'';return `<li><i style="background:${COLORS[i]}"></i><b>${esc(r.name)}</b> ${r.percent.toFixed(1)}%${m&&!GENERIC.test(m)?`<small>${esc(short(m,46))}</small>`:''}</li>`}).join('')}${other>0?`<li><i style="background:${COLORS[5]}"></i><b>其他</b> ${other.toFixed(1)}%</li>`:''}</ul>
   <p class="cb-src">${esc(mix?.period||'')}${mix?.basis?` · ${esc(mix.basis)}`:''}</p>`:'';
  const row=(t,v)=>v?`<div><dt>${t}</dt><dd>${esc(short(v,90))}</dd></div>`:'';
  const ops=latestOps(co);
  const themes=gs.filter(x=>x.g!==primary).sort((a,b)=>a.n-b.n).slice(0,6);
  return `<section class="company-buy"><h3>買 ${esc(co.name)}，等於買什麼？</h3><p class="cb-lead">${lead}</p>${bar}
   <dl class="cb-grid">${primary?row('它在產業鏈做什麼',primary.role)+row('需求從哪裡來',primary.demand)+row('賺錢靠的門檻',primary.moat)+row('要盯的數字',primary.metrics)+row('主要風險',primary.risk):''}${ops?`<div class="cb-ops"><dt>最近營運</dt><dd>${ops}</dd></div>`:''}</dl>
   ${themes.length?`<p class="cb-themes"><span>也屬於：</span>${themes.map(x=>`<button type="button" data-buy-chain="${esc(x.g.id)}">${esc(x.g.name)}</button>`).join('')}</p>`:''}</section>`;
 }
 companyTimelineMarkup=function(co){let html=base(co);try{const card=buyMarkup(co);if(card)html=card+html}catch(e){console.warn('company-plain',e)}return html};
 document.addEventListener('click',e=>{const b=e.target.closest?.('[data-buy-chain]');if(!b)return;const id=b.dataset.buyChain;try{if(typeof chooseChain==='function'){chooseChain(id);if(typeof drawMap==='function')drawMap();renderPanel({userAction:true})}}catch{}});
 const st=document.createElement('style');st.textContent=`
.company-buy{margin:0 0 12px;padding:10px 12px;border:1px solid var(--edge,rgba(120,140,150,.3));border-radius:10px;background:var(--card,rgba(255,255,255,.45))}
.company-buy h3{margin:0 0 6px;font-size:15px}
.company-buy .cb-lead{margin:0 0 8px;font-size:14px;line-height:1.6}
.company-buy .cb-bar{display:flex;height:12px;border-radius:6px;overflow:hidden;margin:2px 0 6px}
.company-buy .cb-bar i{display:block;height:100%}
.company-buy .cb-legend{list-style:none;margin:0;padding:0;display:grid;gap:3px;font-size:12.5px}
.company-buy .cb-legend li{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px}
.company-buy .cb-legend li>i{width:9px;height:9px;border-radius:2px;display:inline-block;flex:none;align-self:center}
.company-buy .cb-legend small{flex-basis:100%;padding-left:13px;color:var(--muted,#6b7a85);font-size:11.5px}
.company-buy .cb-src{margin:4px 0 6px;font-size:10.5px;color:var(--muted,#6b7a85)}
.company-buy .cb-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:6px 12px;margin:6px 0}
.company-buy .cb-grid div{min-width:0}.company-buy .cb-grid dt{font-size:11.5px;font-weight:700;color:var(--accent,#166b69)}.company-buy .cb-grid dd{margin:1px 0 0;font-size:12.5px;line-height:1.5}
.company-buy .cb-ops{grid-column:1/-1}
.company-buy .cb-themes{display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin:6px 0 0;font-size:12px}
.company-buy .cb-themes button{font:inherit;font-size:12px;padding:2px 8px;border-radius:999px;border:1px solid var(--edge,rgba(120,140,150,.35));background:transparent;color:var(--text,inherit);cursor:pointer}`;document.head.append(st);
})();
