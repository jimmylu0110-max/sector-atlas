/* 新聞題材自動補進產業地圖：/data/news-themes.json（每次抓完新聞就重算，一天 3 次）。
   近 45 天新聞標題同時提到公司與題材 ≥2 則（或標題明寫「某某題材／概念股」）→ 暫時列入該產業；60 天沒有新證據自動移除。
   這類成員在個股的「所屬板塊」會標「新聞題材」，滑過可看到依據的新聞標題。 */
(()=>{
 if(typeof parseCompanies!=='function')return;
 let extra=new Map(),evidence=new Map(),loadedAt=0;
 const base=parseCompanies;
 parseCompanies=function(g){const r=base(g),add=g&&extra.get(g.id);if(!add||!add.length)return r;const have=new Set(r.map(c=>c.yahoo));const more=add.filter(c=>!have.has(c.yahoo)).map(c=>({symbol:c.symbol,name:c.name,market:'TW',exchange:c.exchange,yahoo:c.yahoo,groupId:g.id,groupName:g.name,newsTheme:true}));return more.length?r.concat(more):r};
 window.newsThemeEvidence=(symbol,gid)=>evidence.get(symbol+'|'+gid)||null;
 async function load(){
  if(Date.now()-loadedAt<20*60e3)return;loadedAt=Date.now();
  try{const r=await fetch('/data/news-themes.json',{cache:'no-cache'});if(!r.ok)return;const d=await r.json(),next=new Map(),ev=new Map(),ids=new Set(chain.map(g=>g.id));
   for(const [gid,list] of Object.entries(d.rows||{})){if(!ids.has(gid))continue;next.set(gid,list);for(const c of list)ev.set(c.symbol+'|'+gid,c)}
   const changed=JSON.stringify([...next].map(([g,l])=>[g,l.map(c=>c.symbol)]))!==JSON.stringify([...extra].map(([g,l])=>[g,l.map(c=>c.symbol)]));
   extra=next;evidence=ev;
   if(changed){try{if(typeof drawMap==='function')drawMap()}catch{}try{if(typeof renderMomentumBoard==='function')renderMomentumBoard()}catch{}}
  }catch{}
 }
 setTimeout(load,2500);setInterval(load,20*60e3);document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});
 // 個股「所屬板塊」：新聞題材加註
 if(typeof stockPeerHeader==='function'){const baseHeader=stockPeerHeader;window.stockPeerHeader=function(panel,co,c){baseHeader(panel,co,c);try{for(const b of panel.querySelectorAll('.stock-sector-backs [data-back]')){const e=window.newsThemeEvidence(co.symbol,b.dataset.back);if(!e||b.querySelector('.nt-tag'))continue;const tip=`近期新聞題材（${e.count} 則，最近 ${e.last}）：\n`+e.samples.map(s=>`・${s.date} ${s.title}`).join('\n');b.title=tip;b.querySelector('.ssb-name')?.insertAdjacentHTML('afterend',`<em class="nt-tag" title="${esc(tip)}">新聞題材</em>`)}}catch{}}}
 const st=document.createElement('style');st.textContent=`.stock-sector-backs .nt-tag{font-style:normal;font-size:10.5px;font-weight:700;color:#c47a18;background:rgba(196,122,24,.12);border-radius:4px;padding:0 4px;margin-left:6px;white-space:nowrap}`;document.head.append(st);
})();
