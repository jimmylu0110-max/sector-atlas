/* 產業走勢疊圖（放在產業地圖上方）：挑幾個產業，把走勢疊在一起回看輪動順序與週期。
 * 資料：data/industry-index（GitHub 每天收盤後算好），只下載選到的板塊。預設「相對全市場」：線往上＝比大盤強。 */
(()=>{
 const KEY='atlas-ind-overlay-v1',COLORS=['#d9480f','#1c7ed6','#2b8a3e','#ae3ec9','#e8590c','#0c8599','#f08c00','#5f3dc4'];
 const PERIODS=[['3月',63],['6月',126],['1年',250],['2年',520]];
 let pref={sel:{},period:126,rel:true,open:true};try{Object.assign(pref,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch{}
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(pref))}catch{}};
 const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
 let idx=null,idxP=null;const ser=new Map(),serP=new Map();
 const loadIdx=()=>idxP||(idxP=fetch('/data/industry-index/index.json').then(r=>r.ok?r.json():null).then(d=>{idx=d;render()}).catch(()=>null));
 const loadSer=id=>{if(ser.has(id)||serP.has(id)||!idx?.groups?.[id])return;serP.set(id,fetch(`/data/industry-index/${idx.groups[id].file}.json`).then(r=>r.ok?r.json():null).then(d=>{if(d)ser.set(id,d.v);render()}).catch(()=>{}).finally(()=>serP.delete(id)))};
 const fam=()=>typeof industryFamily!=='undefined'?industryFamily:'ai';
 const available=()=>idx?Object.entries(idx.groups).filter(([id,g])=>g.f.includes(fam())):[];
 function defaults(){const strip=[...document.querySelectorAll('.map-ranking-strip [data-map-rank]')].map(b=>b.dataset.mapRank).filter(id=>idx?.groups?.[id]?.f.includes(fam()));return (strip.length?strip:available().sort((a,b)=>b[1].n-a[1].n).map(([id])=>id)).slice(0,4)}
 const selected=()=>{let s=pref.sel[fam()];if(!Array.isArray(s)||!s.length)s=defaults();return s.filter(id=>idx?.groups?.[id]).slice(0,8)};

 const box=document.createElement('section');box.className='ind-ov';
 function mount(){const strip=document.querySelector('.map-ranking-strip');if(strip&&box.parentElement!==strip.parentElement)strip.before(box)}
 function chart(ids){
  const n=Math.min(pref.period,idx.dates.length),start=idx.dates.length-n,dates=idx.dates.slice(start),mk=idx.market.slice(start);
  const lines=ids.map((id,i)=>{const v=ser.get(id);if(!v)return null;const s=v.slice(start);const b=s[0],bm=mk[0];return {id,color:COLORS[i%COLORS.length],name:idx.groups[id].name,pts:s.map((x,k)=>pref.rel?(x/b)/(mk[k]/bm)*100:x/b*100)}}).filter(Boolean);
  if(!lines.length)return '<p class="ind-ov-empty">載入中…</p>';
  const W=Math.max(320,Math.round((box.clientWidth||900)-22)),H=230,P={l:38,r:10,t:10,b:22},all=lines.flatMap(l=>l.pts).concat([100]),lo=Math.min(...all),hi=Math.max(...all),pad=(hi-lo)*.06||1,y0=lo-pad,y1=hi+pad;
  const X=k=>P.l+(W-P.l-P.r)*k/Math.max(1,dates.length-1),Y=v=>P.t+(H-P.t-P.b)*(1-(v-y0)/(y1-y0));
  const ticks=[];const step=(y1-y0)/4;for(let i=0;i<=4;i++){const v=y0+step*i;ticks.push(`<line x1="${P.l}" x2="${W-P.r}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="ind-ov-grid"/><text x="${P.l-4}" y="${(Y(v)+4).toFixed(1)}" text-anchor="end" class="ind-ov-ax">${v.toFixed(0)}</text>`)}
  const months=[];let last='';dates.forEach((d,k)=>{const m=d.slice(0,7);if(m!==last){last=m;if(k>0&&(dates.length<=130||Number(d.slice(5,7))%3===1))months.push(`<text x="${X(k).toFixed(1)}" y="${H-6}" text-anchor="middle" class="ind-ov-ax">${d.slice(2,4)}/${d.slice(5,7)}</text>`)}});
  const paths=lines.map(l=>`<path d="${l.pts.map((v,k)=>(k?'L':'M')+X(k).toFixed(1)+' '+Y(v).toFixed(1)).join('')}" stroke="${l.color}" fill="none" stroke-width="1.8" vector-effect="non-scaling-stroke"/>`).join('');
  const base=`<line x1="${P.l}" x2="${W-P.r}" y1="${Y(100).toFixed(1)}" y2="${Y(100).toFixed(1)}" class="ind-ov-base"/>`;
  const legend=lines.map(l=>{const ch=l.pts.at(-1)-100;return `<span class="ind-ov-leg"><button type="button" class="ind-ov-go" data-ov-select="${E(l.id)}" title="打開「${E(l.name)}」板塊（同在地圖上點它）"><i style="background:${l.color}"></i>${E(l.name)} <b class="${ch>=0?'positive':'negative'}">${ch>=0?'+':''}${ch.toFixed(1)}%</b></button><button type="button" class="ind-ov-x" data-ov-remove="${E(l.id)}" title="從疊圖移除" aria-label="從疊圖移除${E(l.name)}">×</button></span>`}).join('');
  box._chart={lines,dates,X,Y,W,H,P};
  return `<div class="ind-ov-legend">${legend}</div><div class="ind-ov-plot"><svg viewBox="0 0 ${W} ${H}" data-ov-svg>${ticks.join('')}${base}${months.join('')}${paths}<line class="ind-ov-cursor" x1="0" x2="0" y1="${P.t}" y2="${H-P.b}" style="display:none"/></svg><div class="ind-ov-tip" hidden></div></div>`;
 }
 function render(){
  if(!idx){loadIdx();return}
  mount();const ids=selected();ids.forEach(loadSer);
  const avail=available().filter(([id])=>!ids.includes(id)).sort((a,b)=>a[1].name.localeCompare(b[1].name,'zh-Hant'));
  box.innerHTML=`<details ${pref.open?'open':''} data-ov-details><summary>產業走勢疊圖 <small>${pref.rel?'相對全市場（線往上＝比大盤強）':'實際漲跌'} · 資料到 ${E(idx.dates.at(-1))}</small></summary>
   <div class="ind-ov-bar"><span class="ind-ov-seg">${PERIODS.map(([t,n])=>`<button type="button" data-ov-period="${n}" aria-pressed="${pref.period===n}">${t}</button>`).join('')}</span>
   <span class="ind-ov-seg"><button type="button" data-ov-rel="1" aria-pressed="${pref.rel}">相對大盤</button><button type="button" data-ov-rel="0" aria-pressed="${!pref.rel}">實際漲跌</button></span>
   <select data-ov-add ${ids.length>=8?'disabled':''}><option value="">＋ 加入產業（${fam()==='other'?'其他':''}最多 8 個）</option>${avail.map(([id,g])=>`<option value="${E(id)}">${E(g.name)}（${g.n}）</option>`).join('')}</select>
   <button type="button" data-ov-reset>用綜合排行前 4</button></div>
   ${chart(ids)}
   <p class="ind-ov-note">每個產業＝成員股票等權平均（已排除除權息跳空），起點設為 100。比較接棒順序：誰先往上、誰後來追上、誰先轉折。</p></details>`;
 }
 box.addEventListener('click',e=>{
  const t=e.target.closest('button');if(!t)return;
  if(t.dataset.ovPeriod){pref.period=Number(t.dataset.ovPeriod);save();render()}
  else if(t.dataset.ovRel){pref.rel=t.dataset.ovRel==='1';save();render()}
  // 點標籤名稱＝在地圖上點那個板塊；地圖上看不到時直接選取該板塊
  else if(t.dataset.ovSelect){const id=t.dataset.ovSelect,node=document.querySelector(`#cards [data-chain="${CSS.escape(id)}"]`);if(node){node.scrollIntoView({block:'nearest',inline:'nearest'});node.click()}else if(typeof chain!=='undefined'&&chain.some(c=>c.id===id)){active=id;selectedCompany=null;renderAll()}}
  else if(t.dataset.ovRemove){pref.sel[fam()]=selected().filter(id=>id!==t.dataset.ovRemove);save();render()}
  else if('ovReset' in t.dataset){delete pref.sel[fam()];save();render()}
 });
 box.addEventListener('change',e=>{const s=e.target.closest('[data-ov-add]');if(!s||!s.value)return;pref.sel[fam()]=[...selected(),s.value].slice(0,8);save();render()});
 box.addEventListener('toggle',e=>{if(e.target.matches('[data-ov-details]')){pref.open=e.target.open;save()}},true);
 function hover(e){const svg=e.target.closest?.('[data-ov-svg]');const c=box._chart;if(!svg||!c)return;const r=svg.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*c.W;const k=Math.max(0,Math.min(c.dates.length-1,Math.round((x-c.P.l)/(c.W-c.P.l-c.P.r)*(c.dates.length-1))));
  const cur=svg.querySelector('.ind-ov-cursor');cur.style.display='';cur.setAttribute('x1',c.X(k));cur.setAttribute('x2',c.X(k));
  const tip=box.querySelector('.ind-ov-tip');tip.hidden=false;const rows=c.lines.map(l=>[l,l.pts[k]]).sort((a,b)=>b[1]-a[1]);
  tip.innerHTML=`<b>${E(c.dates[k])}</b>${rows.map(([l,v])=>`<span><i style="background:${l.color}"></i>${E(l.name)} ${(v-100>=0?'+':'')+(v-100).toFixed(1)}%</span>`).join('')}`;
  const px=(c.X(k)/c.W)*r.width;tip.style.left=Math.min(r.width-170,Math.max(0,px+10))+'px'}
 box.addEventListener('pointermove',hover);box.addEventListener('pointerleave',()=>{const t=box.querySelector('.ind-ov-tip');if(t)t.hidden=true;const c=box.querySelector('.ind-ov-cursor');if(c)c.style.display='none'});
 /* 產業領域切換、地圖重繪時跟著更新 */
 let rt=0;window.addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(render,250)});
 let lastFam=null;setInterval(()=>{if(fam()!==lastFam&&document.querySelector('.map-ranking-strip')){lastFam=fam();render()}else mount()},800);
 const st=document.createElement('style');st.textContent=`
.ind-ov{margin:0 0 8px;border:1px solid var(--edge,rgba(120,140,150,.3));border-radius:10px;padding:6px 10px;background:var(--card,rgba(255,255,255,.4))}
.ind-ov summary{cursor:pointer;font-weight:700;font-size:14px}.ind-ov summary small{font-weight:400;color:var(--muted,#6b7a85);font-size:12px;margin-left:6px}
.ind-ov-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0}
.ind-ov-seg{display:inline-flex;border:1px solid var(--edge,rgba(120,140,150,.4));border-radius:8px;overflow:hidden}
.ind-ov-seg button{font:inherit;font-size:12px;padding:3px 9px;border:0;background:transparent;color:inherit;cursor:pointer}.ind-ov-seg button[aria-pressed="true"]{background:var(--accent,#166b69);color:#fff}
.ind-ov-bar select,.ind-ov-bar>button{font:inherit;font-size:12px;padding:3px 8px;border-radius:8px;border:1px solid var(--edge,rgba(120,140,150,.4));background:transparent;color:inherit}
.ind-ov-legend{display:flex;flex-wrap:wrap;gap:4px;margin:2px 0 4px}
.ind-ov-leg{font:inherit;font-size:12px;display:inline-flex;gap:5px;align-items:center;padding:2px 8px;border-radius:999px;border:1px solid var(--edge,rgba(120,140,150,.35));background:transparent;color:inherit;cursor:default;padding:0 2px 0 0}
.ind-ov-go,.ind-ov-x{all:unset;cursor:pointer;display:inline-flex;gap:5px;align-items:center;font-size:12px}.ind-ov-go{padding:2px 4px 2px 8px;border-radius:999px}.ind-ov-go:hover{text-decoration:underline}.ind-ov-x{padding:2px 7px 2px 4px;opacity:.65}.ind-ov-x:hover{opacity:1}.ind-ov-go:focus-visible,.ind-ov-x:focus-visible{outline:2px solid var(--accent,#168982);border-radius:999px}
.ind-ov-leg i{width:10px;height:3px;display:inline-block;border-radius:2px}
.ind-ov-plot{position:relative}.ind-ov-plot svg{width:100%;height:230px;display:block;touch-action:pan-y}
.ind-ov-grid{stroke:rgba(120,140,150,.18)}.ind-ov-base{stroke:rgba(120,140,150,.6);stroke-dasharray:4 4}.ind-ov-cursor{stroke:rgba(120,140,150,.7)}
.ind-ov-ax{font-size:11px;fill:var(--muted,#6b7a85)}
.ind-ov-tip{position:absolute;top:4px;min-width:150px;padding:6px 8px;border-radius:8px;background:var(--panel,rgba(20,28,34,.92));color:var(--text,#eee);font-size:12px;display:grid;gap:2px;pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,.2)}
.ind-ov-tip i{width:8px;height:8px;display:inline-block;border-radius:2px;margin-right:4px}
.ind-ov-note{font-size:11.5px;color:var(--muted,#6b7a85);margin:4px 0 2px}.ind-ov-empty{font-size:12.5px;color:var(--muted,#6b7a85)}`;document.head.append(st);
 if(document.readyState==='complete')render();else window.addEventListener('load',()=>setTimeout(render,500));
})();
