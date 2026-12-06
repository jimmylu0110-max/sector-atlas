/* 產業 K 線附圖：把板塊成員的數字加總或取中位數，畫在 K 線下方、和 K 線同一條時間軸（縮放、拖曳、看單日都同步）。
   營收（月）＝成員月營收加總＋年增率；獲利（季）＝成員稅後淨利加總＋淨利率；
   本益比＝成員每日本益比（收盤價 ÷ 近四季 EPS）的中位數；法人買賣超＝外資＋投信每日買賣超金額加總；大戶持股＝400 張以上持股比例平均。
   成員資料在打開產業時才逐檔下載（同時 4 檔），下載中會顯示進度。 */
(()=>{
 const KEY='atlas-ik-subs-v1',MODS=[['revenue','營收（月）'],['profit','獲利（季）'],['pe','本益比（中位數）'],['flows','法人買賣超'],['holders','大戶持股（400張+）']];
 let on={revenue:true,profit:true,pe:true,flows:true,holders:false};try{on={...on,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch{}
 const store=new Map(),queue=[],active=new Set();let running=0;
 const W=900,L=16,R=76,PW=W-L-R;
 const j=async u=>{try{const r=await fetch(u,{signal:AbortSignal.timeout(40000)});return r.ok?await r.json():null}catch{return null}};
 async function loadMember(co){const [f,m,fl,o]=await Promise.all([j('/api/fundamentals?symbol='+encodeURIComponent(co.yahoo)),j('/api/monthly-revenue?symbol='+co.symbol),j('/api/flows-history?symbol='+co.symbol),j('/data/ownership-series/'+co.symbol+'.json')]);
  const rec={q:f?.quarterly||{},m:m?.rows||[],fl:fl?.unit==='shares'?fl.rows||[]:[],o:o?.series||[],at:Date.now()};store.set(co.symbol,rec);if(f||m)idbPut(co.symbol,rec)}
 // 本機快取（IndexedDB）：兩小時內下載過的成員資料直接使用，打開產業時一次顯示完整附圖
 const FRESH=2*3600e3;let dbp=null;
 const db=()=>dbp||(dbp=new Promise(res=>{try{const r=indexedDB.open('atlas-ik-members',1);r.onupgradeneeded=()=>r.result.createObjectStore('m');r.onsuccess=()=>res(r.result);r.onerror=()=>res(null)}catch{res(null)}}));
 function idbPut(k,v){db().then(d=>{try{d?.transaction('m','readwrite').objectStore('m').put(v,k)}catch{}})}
 function idbGetMany(keys){return db().then(d=>new Promise(res=>{const out=new Map();if(!d||!keys.length)return res(out);try{const st=d.transaction('m').objectStore('m');let left=keys.length;for(const k of keys){const q=st.get(k);q.onsuccess=()=>{if(q.result)out.set(k,q.result);if(!--left)res(out)};q.onerror=()=>{if(!--left)res(out)}}}catch{res(out)}}))}
 function pump(){while(running<10&&queue.length){const co=queue.shift();running++;loadMember(co).finally(()=>{running--;active.delete(co.symbol);schedule();pump()})}}
 function ensure(members){const fresh=[];for(const co of members)if(!store.has(co.symbol)&&!active.has(co.symbol)){active.add(co.symbol);fresh.push(co)}if(!fresh.length)return;
  idbGetMany(fresh.map(c=>c.symbol)).then(hit=>{let any=false;for(const co of fresh){const r=hit.get(co.symbol);if(r&&Date.now()-r.at<FRESH){store.set(co.symbol,r);active.delete(co.symbol);any=true}else queue.push(co)}if(any){clearTimeout(repaintTimer);paintAll();window.__ikAfter?.()}pump()})}
 let repaintTimer=0;function schedule(){clearTimeout(repaintTimer);repaintTimer=setTimeout(()=>{paintAll();window.__ikAfter?.()},350)}
 const membersOf=g=>(typeof visibleCompanies==='function'?visibleCompanies(g):parseCompanies(g)).filter(c=>c.market==='TW');
 // ── 彙總 ──
 const aggCache=new Map();
 function aggregate(g){
  const members=membersOf(g),loaded=members.filter(c=>store.has(c.symbol)),sig=g.id+'|'+loaded.length+'|'+members.length+'|'+Math.floor(Date.now()/60000),hit=aggCache.get(g.id);if(hit?.sig===sig)return hit;
  const out={sig,loaded:loaded.length,total:members.length};
  // 營收（月）
  {const by=new Map();for(const c of loaded)for(const r of store.get(c.symbol).m){if(!r?.date||!Number.isFinite(r.revenue))continue;const k=r.date.slice(0,7);if(!by.has(k))by.set(k,new Map());by.get(k).set(c.symbol,r.revenue)}
   const keys=[...by.keys()].sort(),need=Math.max(1,Math.ceil(loaded.length*.6));out.revenue=keys.filter(k=>by.get(k).size>=need).map(k=>{const cur=by.get(k),py=by.get((Number(k.slice(0,4))-1)+k.slice(4));let a=0,b=0;if(py)for(const [s,v] of cur)if(py.has(s)){a+=v;b+=py.get(s)}return {date:k+'-28',end:new Date(Date.UTC(+k.slice(0,4),+k.slice(5,7),0)).toISOString().slice(0,10),value:[...cur.values()].reduce((x,y)=>x+y,0),yoy:b>0?(a/b-1)*100:null,n:cur.size}})}
  // 獲利（季）
  {const by=new Map();for(const c of loaded){const q=store.get(c.symbol).q,ni=q.NetIncome||[],rv=q.TotalRevenue||[];for(const r of ni){if(!Number.isFinite(r.value))continue;const k=r.date.slice(0,7),rr=rv.find(x=>x.date===r.date);if(!by.has(k))by.set(k,{ni:0,rev:0,n:0,end:r.date});const e=by.get(k);e.ni+=r.value;if(rr&&Number.isFinite(rr.value))e.rev+=rr.value;e.n++}}
   const need=Math.max(1,Math.ceil(loaded.length*.6));out.profit=[...by.entries()].sort().filter(([,e])=>e.n>=need).map(([k,e])=>({date:e.end,end:e.end,value:e.ni/1e8,margin:e.rev>0?e.ni/e.rev*100:null,n:e.n}))}
  // 本益比（每日中位數）
  {const perDay=new Map();for(const c of loaded){const eps=[...(store.get(c.symbol).q.DilutedEPS||[])].filter(r=>Number.isFinite(r.value)).sort((a,b)=>a.date.localeCompare(b.date));if(eps.length<4)continue;const ttm=[];for(let i=3;i<eps.length;i++)ttm.push({date:eps[i].date,v:eps.slice(i-3,i+1).reduce((s,r)=>s+r.value,0)});
    const bars=quoteFor(c)?.bars||[];let k=-1;for(const b of bars){while(k+1<ttm.length&&ttm[k+1].date<=b.date)k++;if(k<0||!(ttm[k].v>0)||!(b.c>0))continue;if((Date.parse(b.date)-Date.parse(ttm[k].date))/864e5>200)continue;const pe=b.c/ttm[k].v;if(pe>300)continue;if(!perDay.has(b.date))perDay.set(b.date,[]);perDay.get(b.date).push(pe)}}
   out.pe=new Map([...perDay].filter(([,a])=>a.length>=3).map(([d,a])=>{a.sort((x,y)=>x-y);const m=a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2;return [d,{value:m,n:a.length}]}))}
  // 法人買賣超（億元）
  {const perDay=new Map();for(const c of loaded){const bars=quoteFor(c)?.bars||[],close=new Map(bars.map(b=>[b.date,b.c])),rows=new Map();
    for(const r of store.get(c.symbol).fl)rows.set(r[0].slice(0,4)+'-'+r[0].slice(4,6)+'-'+r[0].slice(6),(Number(r[1])||0)+(Number(r[2])||0));
    // 近期（網頁已載入的每日法人資料）覆蓋舊檔
    try{if(typeof companyFlow==='function'){const fo=companyFlow(c,'foreign'),tr=new Map(companyFlow(c,'trust').map(x=>[x.date,x.value]));for(const x of fo){if(x.value===null)continue;rows.set(x.date,(x.value||0)+(tr.get(x.date)||0))}}}catch{}
    for(const [d,shares] of rows){const px=close.get(d);if(!(px>0))continue;const e=perDay.get(d)||{value:0,n:0};e.value+=shares*px/1e8;e.n++;perDay.set(d,e)}}
   out.flows=perDay}
  // 大戶持股（週）
  {const by=new Map();for(const c of loaded)for(const r of store.get(c.symbol).o){if(!Number.isFinite(r.over400))continue;const e=by.get(r.date)||{s:0,n:0};e.s+=r.over400;e.n++;by.set(r.date,e)}const need=Math.max(1,Math.ceil(loaded.length*.6));out.holders=[...by.entries()].sort().filter(([,e])=>e.n>=need).map(([d,e])=>({date:d,end:d,value:e.s/e.n,n:e.n}))}
  aggCache.set(g.id,out);return out;
 }
 // ── 繪圖（與 K 線同一個 x 軸：左 16、右留 76） ──
 const fx=(v,d=1)=>Number.isFinite(v)?v.toFixed(d):'—',sgn=v=>Number.isFinite(v)?`<span class="${v>=0?'positive':'negative'}">${v>=0?'+':''}${v.toFixed(1)}%</span>`:'—';
 let lastAxis=null;function axis(lo,hi,fmt){lastAxis={hi:fmt(hi),lo:fmt(lo)};return ''}
 function periodBars(rows,bars,start,count,key,color,lineKey){
  const x=i=>L+(i+.5)*PW/count,first=bars[start]?.date,last=bars[start+count-1]?.date;if(!first)return {svg:'',vis:[]};
  const vis=rows.filter(r=>r.end>=first&&r.date.slice(0,7)<=last.slice(0,7)),vals=vis.map(r=>r[key]).filter(Number.isFinite);if(!vals.length)return {svg:'',vis};
  const hi=Math.max(...vals,0),lo=Math.min(...vals,0),y=v=>8+(hi-v)/((hi-lo)||1)*72;let s='';
  const idxOf=d=>{let i=-1;for(let k=start;k<start+count;k++){if(bars[k].date<=d)i=k;else break}return i};
  let prevEnd=start-1;for(const r of vis){const e=idxOf(r.end),b0=Math.max(start,prevEnd+1);const e2=e<start?start:e;if(e2<b0){prevEnd=e2;continue}const x0=L+(b0-start)*PW/count,x1=L+(e2-start+1)*PW/count,v=r[key];s+=`<rect x="${(x0+1).toFixed(1)}" y="${Math.min(y(v),y(0)).toFixed(1)}" width="${Math.max(1,x1-x0-2).toFixed(1)}" height="${Math.max(.8,Math.abs(y(v)-y(0))).toFixed(1)}" fill="${typeof color==='function'?color(v):color}" opacity=".55"/>`;r._x=(x0+x1)/2;prevEnd=e2}
  if(lineKey){const lv=vis.filter(r=>Number.isFinite(r[lineKey])&&r._x),lh=Math.max(...lv.map(r=>r[lineKey]),0),ll=Math.min(...lv.map(r=>r[lineKey]),0),ly=v=>8+(lh-v)/((lh-ll)||1)*72;if(lv.length>1)s+=`<polyline fill="none" stroke="#c47a18" stroke-width="1.6" points="${lv.map(r=>`${r._x.toFixed(1)},${ly(r[lineKey]).toFixed(1)}`).join(' ')}"/>`}
  return {svg:s+axis(lo,hi,v=>v>=1000?(v/1000).toFixed(1)+'k':v.toFixed(v>=100?0:1)),vis};
 }
 function dailyLine(map,bars,start,count,opt){
  const pts=[],x=i=>L+(i+.5)*PW/count;for(let i=0;i<count;i++){const b=bars[start+i];const v=b&&map.get(b.date);if(v)pts.push([i,v.value])}if(!pts.length)return '';
  const vals=pts.map(p=>p[1]),hi=Math.max(...vals,opt.bars?0:-Infinity),lo=Math.min(...vals,opt.bars?0:Infinity),y=v=>8+(hi-v)/((hi-lo)||1)*72;
  if(opt.bars){const bw=Math.max(1,PW/count*.66);return pts.map(([i,v])=>`<rect x="${(x(i)-bw/2).toFixed(1)}" y="${Math.min(y(v),y(0)).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(.6,Math.abs(y(v)-y(0))).toFixed(1)}" fill="${v>=0?'#d6455d':'#269d8e'}" opacity=".65"/>`).join('')+axis(lo,hi,v=>v.toFixed(Math.abs(v)>=100?0:1))}
  return `<polyline fill="none" stroke="#3a6fb0" stroke-width="1.5" points="${pts.map(([i,v])=>`${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}"/>`+axis(lo,hi,v=>v.toFixed(1));
 }
 function moduleHtml(g,state,kind){
  const a=aggregate(g),bars=state.all,start=state.start,count=state.count,cur=bars[start+(Number.isInteger(state.cursor)?state.cursor:count-1)],cd=cur?.date||'';
  const at=(rows)=>{let r=null;for(const x of rows||[])if(x.end<=cd||x.date.slice(0,7)<=cd.slice(0,7))r=x;return r};
  let svg='',val='';lastAxis=null;
  if(kind==='revenue'){const p=periodBars(a.revenue||[],bars,start,count,'value','#3a6fb0','yoy');svg=p.svg;const r=at(a.revenue);val=r?`${r.date.slice(0,7).replace('-','/')} ${fx(r.value,0)} 億 · 年增 ${sgn(r.yoy)}<small>（${r.n} 檔）</small>`:''}
  if(kind==='profit'){const p=periodBars(a.profit||[],bars,start,count,'value',v=>v>=0?'#d6455d':'#269d8e','margin');svg=p.svg;const r=at(a.profit);val=r?`${r.date.slice(0,7).replace('-','/')} 淨利 ${fx(r.value,1)} 億 · 淨利率 ${fx(r.margin)}%<small>（${r.n} 檔）</small>`:''}
  if(kind==='pe'){svg=dailyLine(a.pe||new Map(),bars,start,count,{});const r=a.pe?.get(cd);val=r?`${cd} 中位數 ${fx(r.value)} 倍<small>（${r.n} 檔）</small>`:''}
  if(kind==='flows'){svg=dailyLine(a.flows||new Map(),bars,start,count,{bars:true});const fd=a.flows?.has(cd)?cd:[...(a.flows?.keys()||[])].filter(d=>d<=cd).sort().at(-1),r=fd&&a.flows.get(fd);val=r?`${fd} 外資＋投信 ${r.value>=0?'+':''}${fx(r.value,1)} 億<small>（${r.n} 檔）</small>`:''}
  if(kind==='holders'){const p=periodBars(a.holders||[],bars,start,count,'value','#8a4fb5');svg=p.svg;const r=at(a.holders);val=r?`${r.date} 平均 ${fx(r.value,2)}%<small>（${r.n} 檔）</small>`:''}
  const cx=Number.isInteger(state.cursor)?L+(state.cursor+.5)*PW/count:null;
  return `<div class="ik-sub" data-ik-sub="${kind}"><div class="ik-sub-head"><b>${MODS.find(m=>m[0]===kind)[1]}</b><span>${val||'<small>資料準備中…</small>'}</span></div><div class="ik-sub-plot"><svg viewBox="0 0 ${W} 86" preserveAspectRatio="none">${svg}${cx!==null?`<line class="ik-sub-cross" x1="${cx}" x2="${cx}" y1="0" y2="86" vector-effect="non-scaling-stroke"/>`:''}</svg>${lastAxis?`<i class="ik-ax hi">${lastAxis.hi}</i><i class="ik-ax lo">${lastAxis.lo}</i>`:''}</div></div>`;
 }
 function paint(host){
  const g=chain.find(c=>c.id===host.dataset.ikSubs),chart=host.closest('.industry-kline')?.querySelector('.trade-chart'),state=chart&&tradeChartStore.get(chart.dataset.tradeChart);if(!g||!state)return;
  const members=membersOf(g);ensure(members);const a=aggregate(g);
  const tools=`<div class="ik-sub-tools"><span>附圖</span>${MODS.map(([k,t])=>`<button type="button" data-ik-sub-toggle="${k}" class="${on[k]?'on':''}">${t.replace(/（.*）/,'')}</button>`).join('')}${a.loaded<a.total?`<small class="ik-sub-progress">載入成員資料 ${a.loaded}/${a.total}</small>`:''}</div>`;
  host.innerHTML=tools+MODS.filter(([k])=>on[k]).map(([k])=>moduleHtml(g,state,k)).join('');
 }
 function paintAll(){for(const h of document.querySelectorAll('[data-ik-subs]'))paint(h)}
 window.__ikStore=store;window.__ikEnsure=ensure;window.__ikMembers=membersOf;window.__ikOnLoad=fn=>{const prev=window.__ikAfter;window.__ikAfter=()=>{prev?.();fn()}};
 window.industrySubchartsMarkup=g=>`<div class="ik-subs" data-ik-subs="${esc(g.id)}"></div>`;
 document.addEventListener('click',e=>{const b=e.target.closest?.('[data-ik-sub-toggle]');if(!b)return;const k=b.dataset.ikSubToggle;on[k]=!on[k];try{localStorage.setItem(KEY,JSON.stringify(on))}catch{}paintAll()});
 // 與 K 線同步：重畫、看單日、面板重畫
 {const r0=renderTradeChart;renderTradeChart=function(id){r0(id);const el=tradeChartElement(id);if(el?.closest('.industry-kline'))el.closest('.industry-kline').querySelectorAll('[data-ik-subs]').forEach(paint)};
  const u0=updateInspection;updateInspection=function(g){u0(g);const el=tradeChartElement(g.id);if(el?.closest('.industry-kline'))el.closest('.industry-kline').querySelectorAll('[data-ik-subs]').forEach(paint)};
  const p0=renderPanel;renderPanel=function(...a){p0(...a);paintAll()}}
 const st=document.createElement('style');st.textContent=`
.ik-subs{margin-top:6px}
.ik-sub-tools{display:flex;flex-wrap:wrap;gap:4px;align-items:center;font-size:12px;margin:4px 0}
.ik-sub-tools>span{font-weight:700;margin-right:2px}
.ik-sub-tools button{font:inherit;font-size:11.5px;padding:2px 8px;border-radius:999px;border:1px solid var(--edge,rgba(120,140,150,.35));background:transparent;color:var(--text,inherit);cursor:pointer}
.ik-sub-tools button.on{background:var(--accent,#166b69);border-color:var(--accent,#166b69);color:#fff}
.ik-sub-progress{color:var(--muted,#6b7a85);margin-left:auto}
.ik-sub{border-top:1px solid var(--edge,rgba(120,140,150,.25));padding:4px 0 2px}
.ik-sub-head{display:flex;flex-wrap:wrap;gap:2px 10px;align-items:baseline;font-size:12px}
.ik-sub-head b{font-size:12.5px}.ik-sub-head small{color:var(--muted,#6b7a85);font-size:10.5px;margin-left:3px}
.ik-sub svg{width:100%;height:70px;display:block}
.ik-sub-plot{position:relative}.ik-sub .ik-ax{position:absolute;right:2px;font-style:normal;font-size:10px;color:var(--muted,#6b7a85);line-height:1}.ik-sub .ik-ax.hi{top:4px}.ik-sub .ik-ax.lo{bottom:4px}
.ik-sub svg polyline,.ik-sub svg rect{vector-effect:non-scaling-stroke}
.ik-sub .ik-sub-cross{stroke:var(--accent,#166b69);stroke-width:1;opacity:.7}`;document.head.append(st);
})();
