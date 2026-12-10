/* 產業地圖整合（2026-12-10）
 * 1. 名稱與成員重複的板塊合併成一個：成員併入主板塊，重複板塊不再出現在地圖與產業排行。
 * 2. 板塊細節加入「上下游關係圖」與「櫃買中心產業鏈對照」，原本獨立的產業關係圖只從細節進入。 */
(()=>{
 const MERGE=[
  ['asic-ip','ref-asic'],['ref-liquid-cooling-advanced','liquid-cooling'],['ref-thermal-components-air','dc-air-cooling'],
  ['ref-bbu','dc-bbu'],['ref-ai-server-odm','server'],['ref-ai-server-chassis-rails','dc-chassis'],
  ['ref-pcb-manufacturing','pcb-board'],['ref-fiberglass-cloth','boardmat'],['ref-memory-modules','memory-modules'],
  ['ref-niche-memory','dram'],['ref-wafer-foundry','foundry'],['ref-advanced-packaging-test','packaging'],
  ['ref-cowos-advanced-packaging','dc-advanced-packaging'],['enterprise-si','ref-it-si'],['steel-flat','ref-steel'],
  ['ref-new-drug','innovative-drugs'],['ref-electrical-equipment','heavy-electric'],['financial-holdings','ref-banking']
 ];
 const byId=id=>chain.find(g=>g.id===id);
 const merged=new Map();
 for(const [dupId,mainId] of MERGE){
  const dup=byId(dupId),main=byId(mainId);if(!dup||!main||dup===main)continue;
  const have=new Set(parseCompanies(main).map(c=>c.symbol));
  const extra=parseCompanies(dup).filter(c=>!have.has(c.symbol));
  if(extra.length){
   main.companies=[main.companies,...extra.map(c=>`${c.symbol} ${c.name}`)].filter(Boolean).join('|');
   if(Array.isArray(main.reps))for(const c of extra)main.reps.push({name:c.name,symbol:c.symbol,yahoo:c.yahoo,country:'TW',role:dup.name});
   if(main.referenceTopic){
    const seg={...main,id:`${main.id}-from-${dup.id}`,name:dup.name,parent:main.id,referenceTopic:false,referenceSegment:true,segmentIds:undefined,companies:extra.map(c=>`${c.symbol} ${c.name}`).join('|'),products:dup.name};
    chain.push(seg);main.segmentIds=[...(main.segmentIds||[]),seg.id];
   }
  }
  // 原本掛在重複板塊下的產品環節，改掛到主板塊
  for(const g of chain)if(g.parent===dup.id&&g.referenceSegment){g.parent=main.id;if(main.referenceTopic&&!main.segmentIds?.includes(g.id))main.segmentIds=[...(main.segmentIds||[]),g.id]}
  main.mergedFrom=[...(main.mergedFrom||[]),dup.name];
  dup.mergedInto=main.id;dup.external=true;dup.companies='';dup.reps=[];
  merged.set(dup.id,main.id);
  for(const f of industryFamilies){const i=f[2].indexOf(dup.id);if(i<0)continue;if(f[2].includes(main.id))f[2].splice(i,1);else f[2][i]=main.id}
  if(typeof dcMapIds!=='undefined'){const i=dcMapIds.indexOf(dup.id);if(i>=0){if(dcMapIds.includes(main.id))dcMapIds.splice(i,1);else dcMapIds[i]=main.id}}
  for(const [sym,gid] of primaryIndustryForSymbol)if(gid===dup.id)primaryIndustryForSymbol.set(sym,main.id);
 }
 window.industryMergedInto=merged;

 /* 櫃買中心產業鏈補入（industry-tpex-members.js） */
 {const adds=window.tpexMemberAdditions||{};
  for(const [gid,syms] of Object.entries(adds)){
   const g=byId(merged.get(gid)||gid);if(!g||g.mergedInto)continue;
   const have=new Set(parseCompanies(g).map(c=>c.symbol));
   const extra=syms.filter(s=>!have.has(s)&&typeof officialStockIdentity!=='undefined'&&officialStockIdentity.has(s)).map(s=>({symbol:s,name:officialStockIdentity.get(s).name}));
   if(!extra.length)continue;
   const text=extra.map(c=>`${c.symbol} ${c.name}`).join('|');
   if(g.referenceTopic){const seg={...g,id:`${g.id}-tpex`,name:'櫃買中心產業鏈補入',parent:g.id,referenceTopic:false,referenceSegment:true,segmentIds:undefined,companies:text,products:'依櫃買中心產業價值鏈的產品環節補入'};chain.push(seg);g.segmentIds=[...(g.segmentIds||[]),seg.id]}
   g.companies=[g.companies,text].filter(Boolean).join('|');
   if(Array.isArray(g.reps))for(const c of extra)g.reps.push({name:c.name,symbol:c.symbol,yahoo:c.symbol+'.TW',country:'TW',role:'櫃買中心產業鏈'});
   g.tpexAdded=(g.tpexAdded||0)+extra.length;
   for(const c of extra){const home=primaryIndustryForSymbol.get(c.symbol);if(!home||home.startsWith('official-'))primaryIndustryForSymbol.set(c.symbol,g.id)}
  }}
 if(typeof active!=='undefined'&&merged.has(active))active=merged.get(active);

 /* 板塊細節：上下游關係圖＋櫃買中心產業鏈對照 */
 let tpex=null;
 const loadTpex=()=>tpex||(tpex=fetch('/value-chain-data.json').then(r=>r.ok?r.json():null).catch(()=>null));
 function tpexMatches(data,symbols){
  const out=[];
  for(const c of data?.chains||[])if(c.name!=='其他')for(const st of c.stages||[])for(const role of st.roles||[]){
   const leaves=role.children?.length?role.children:[role];
   for(const leaf of leaves){const m=new Set(leaf.members||[]);let k=0;for(const s of symbols)if(m.has(s))k++;
    if(k>=2||(k===1&&symbols.size===1))out.push({chain:c,name:leaf===role?role.name:`${role.name}・${leaf.name}`,k,n:m.size})}
  }
  return out.sort((a,b)=>b.k-a.k||a.n-b.n).slice(0,4);
 }
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
 function familyOf(id){const f=industryFamilies.find(f=>f[0]===(typeof industryFamily!=='undefined'?industryFamily:'')&&f[2].includes(id))||industryFamilies.find(f=>f[2].includes(id));return f?.[0]||'ai'}
 async function addRelations(id){
  const g=byId(id);if(!g||g.mergedInto)return;
  const topic=g.referenceSegment?byId(g.parent):g;
  const dialog=typeof sectorDialog!=='undefined'?sectorDialog:null;if(!dialog||dialog.querySelector('.unify-relations'))return;
  const box=document.createElement('section');box.className='unify-relations';
  const fam=familyOf(topic.id);
  box.innerHTML=`<h3>上下游與產業鏈</h3>${topic.mergedFrom?.length?`<p class="unify-merged">已合併：${topic.mergedFrom.map(esc).join('、')}</p>`:''}${topic.tpexAdded?`<p class="unify-merged">其中 ${topic.tpexAdded} 家依櫃買中心產業鏈補入</p>`:''}<p><a class="unify-link" href="#value-chain?network=${encodeURIComponent(fam)}&focus=${encodeURIComponent(topic.id)}">看上下游關係圖 →</a></p><div class="unify-tpex"><small>櫃買中心產業鏈對照載入中…</small></div>`;
  box.querySelector('.unify-link').addEventListener('click',()=>{try{dialog.close?.()}catch{}});
  dialog.append(box);
  const symbols=new Set(parseCompanies(g).map(c=>c.symbol));const data=await loadTpex();
  const host=box.querySelector('.unify-tpex');if(!host)return;
  const hits=data?tpexMatches(data,symbols):[];
  host.innerHTML=hits.length?`<small>櫃買中心產業鏈中，成員最接近的環節：</small><ul>${hits.map(h=>`<li><a href="#value-chain?chain=${encodeURIComponent(h.chain.id)}">${esc(h.chain.name)}｜${esc(h.name)}</a> <small>${h.k} 家相同・該環節共 ${h.n} 家</small></li>`).join('')}</ul>`:'<small>櫃買中心產業鏈沒有對應的環節。</small>';
  host.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{try{dialog.close?.()}catch{}}));
  const peers=await loadPeers();const names=[topic.name,...(topic.mergedFrom||[])];
  const P={};for(const n of names)for(const [m,l] of Object.entries(peers?.[n]||{}))for(const x of l){P[m]=P[m]||[];if(!P[m].some(y=>y[0]===x[0]))P[m].push(x)}
  const mk={US:'美股',JP:'日股',KR:'韓股'};const parts=Object.keys(mk).filter(m=>P[m]?.length);
  if(parts.length){const fp=document.createElement('div');fp.className='unify-peers';
   fp.innerHTML=`<h3>海外同業</h3>${parts.map(m=>`<p><b>${mk[m]}</b>　${P[m].map(x=>`<span title="${esc(x[2])}">${esc(x[1])} <small>${esc(x[0])}</small></span>`).join('、')}</p>`).join('')}<small>依使用者提供的分類表整理，只列公司與環節；不計入產業分數。</small>`;
   box.append(fp)}
 }
 let peersP=null;const loadPeers=()=>peersP||(peersP=fetch('/data/foreign-peers.json').then(r=>r.ok?r.json():null).catch(()=>null));
 const style=document.createElement('style');
 style.textContent=`.unify-relations{margin-top:14px;padding-top:12px;border-top:1px solid var(--line,rgba(127,127,127,.25))}.unify-relations h3{margin:0 0 6px;font-size:15px}.unify-relations ul{margin:6px 0 0;padding-left:18px}.unify-relations li{margin:3px 0}.unify-merged{font-size:13px;opacity:.8}.unify-peers{margin-top:10px}.unify-peers p{margin:4px 0;line-height:1.7}.unify-peers small{opacity:.75}
 .industry-family-controls .vc-launch:not([href="#strength-map"]){display:none}
 .vc-toolbar a.vc-home:not(.vc-network-strength){display:none}`;
 document.head.append(style);
 function wrap(){
  if(typeof openSectorDetail!=='function'||openSectorDetail.__unify)return;
  const base=openSectorDetail;
  const fn=function(id,...rest){const target=merged.get(id)||id;const r=base.call(this,target,...rest);try{addRelations(target)}catch{}return r};
  fn.__unify=true;openSectorDetail=fn;
 }
 if(document.readyState==='complete')wrap();else window.addEventListener('load',()=>setTimeout(wrap,0));
 /* 「其他」產業領域：還沒列進任何領域的板塊 */
 {const off91=byId('official-91');if(off91&&/產業 ?91/.test(off91.name))off91.name='存託憑證（TDR）（官方分類）';
  const inFam=new Set(industryFamilies.flatMap(f=>f[2]));const dc=typeof dcMapIds!=='undefined'?new Set(dcMapIds):new Set();
  const ids=chain.filter(g=>!g.mergedInto&&!g.referenceSegment&&!g.foreignSector&&!inFam.has(g.id)&&!dc.has(g.id)&&(g.id.startsWith('official-')||!g.external)&&parseCompanies(g).length).map(g=>g.id);
  if(ids.length&&!industryFamilies.some(f=>f[0]==='other')){industryFamilies.push(['other','其他',ids]);
   const sel=document.querySelector('[data-industry-family]');
   if(sel&&![...sel.options].some(o=>o.value==='other')){const opt=new Option('其他','other');const vc=sel.querySelector('optgroup');vc?sel.insertBefore(opt,vc):sel.append(opt)}
   try{if(localStorage.getItem('atlas-industry-family-v1')==='other'&&typeof industryFamily!=='undefined'){industryFamily='other';if(sel)sel.value='other'}}catch{}}}
 try{if(typeof drawMap==='function')drawMap()}catch{}

 /* 點地圖板塊時，上方綜合排行把該板塊以動畫滑到中間；本來就在兩端則不動 */
 let lastCentered=null,fromStrip=false;
 const strip=()=>document.querySelector('.map-ranking-strip');
 document.addEventListener('pointerdown',e=>{fromStrip=!!e.target.closest?.('.map-ranking-strip')},true);
 let glideId=0;
 function glide(el,to){const from=el.scrollLeft,dist=to-from;if(Math.abs(dist)<2)return;const id=++glideId,dur=Math.min(700,260+Math.abs(dist)*0.04),t0=performance.now();
  const step=now=>{if(id!==glideId)return;const t=Math.min(1,(now-t0)/dur),e=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;el.scrollLeft=from+dist*e;if(t<1)requestAnimationFrame(step)};requestAnimationFrame(step)}
 document.addEventListener('pointerdown',e=>{if(e.target.closest?.('.map-ranking-strip'))glideId++},true);
 function centerActive(){
  const el=strip(),id=typeof active!=='undefined'?active:null;if(!el||!id||id===lastCentered)return;
  const b=[...el.querySelectorAll('[data-map-rank]')].find(x=>x.dataset.mapRank===id);if(!b)return;
  lastCentered=id;if(fromStrip){fromStrip=false;return}
  const max=el.scrollWidth-el.clientWidth;if(max<=0)return;
  const left=b.getBoundingClientRect().left-el.getBoundingClientRect().left+el.scrollLeft,target=left-(el.clientWidth-b.offsetWidth)/2;
  if(target<=0||target>=max){const l=left,r=l+b.offsetWidth;if(l<el.scrollLeft||r>el.scrollLeft+el.clientWidth)glide(el,Math.max(0,Math.min(max,target)));return}
  glide(el,target);
 }
 const patchStrip=()=>{if(typeof renderMapRankingStrip!=='function'||renderMapRankingStrip.__unify)return;const baseStrip=renderMapRankingStrip;renderMapRankingStrip=function(...a){const r=baseStrip.apply(this,a);requestAnimationFrame(centerActive);return r};renderMapRankingStrip.__unify=true};
 if(document.readyState==='complete')patchStrip();else window.addEventListener('load',patchStrip);
 document.addEventListener('click',e=>{if(e.target.closest?.('#map'))setTimeout(()=>requestAnimationFrame(centerActive),60)},true);
})();
