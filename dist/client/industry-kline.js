/* 產業走勢 K 線：把產業成員每天的漲跌（含權息調整）等權平均，串成一條「產業指數」（起點＝100），
   畫成日 K 線＋均線＋成交金額。可收合（狀態會記住），並支援：
   區間按鈕（1月／3月／6月／1年／全部）、滑鼠滾輪縮放、拖曳平移、手機雙指縮放與單指左右拖曳、十字線與當日數值、均線開關。 */
(()=>{
 const lastMeta=new Map(),OPEN_KEY='atlas-industry-kline-open-v1',MA_KEY='atlas-industry-kline-ma-v1',cache=new Map(),views=new Map();
 const RANGES=[['1m','1月',22],['3m','3月',66],['6m','6月',132],['1y','1年',250],['all','全部',Infinity]];
 const MA_COLORS={5:'#c47a18',20:'#3a6fb0',60:'#8a4fb5'};
 let open=true,maOn={5:true,20:true,60:false};
 try{open=localStorage.getItem(OPEN_KEY)!=='0';const m=JSON.parse(localStorage.getItem(MA_KEY)||'null');if(m)maOn={...maOn,...m}}catch{}
 const signed=v=>v===null||!Number.isFinite(v)?'—':`${v>=0?'+':''}${v.toFixed(2)}%`;
 function series(group){
  const sig=group.id+'|'+Math.floor(Date.now()/60000)+'|'+(typeof rankingBatchPublished!=='undefined'?String(rankingBatchPublished):'');
  const hit=cache.get(group.id);if(hit&&hit.sig===sig)return hit.data;
  const members=(typeof visibleCompanies==='function'?visibleCompanies(group):parseCompanies(group)).map(co=>quoteFor(co)?.bars).filter(b=>b&&b.length>25);
  let data=null;
  if(members.length>=2){
   const maps=members.map(b=>{const m=new Map();for(let i=1;i<b.length;i++){const p=b[i-1],x=b[i];if((Date.parse(x.date)-Date.parse(p.date))/864e5>12)continue;const pc=p.adj??p.c,f=x.c?((x.adj??x.c)/x.c):1;if(!(pc>0)||!(x.c>0))continue;m.set(x.date,{o:(x.o*f)/pc-1,h:(x.h*f)/pc-1,l:(x.l*f)/pc-1,c:(x.c*f)/pc-1,v:(x.v||0)*x.c})}return m});
   const dates=[...new Set(members.flatMap(b=>b.map(x=>x.date)))].sort();
   let level=100;const out=[];
   for(const d of dates){const rs=maps.map(m=>m.get(d)).filter(Boolean);if(rs.length<Math.max(2,members.length*.5))continue;
    const avg=k=>rs.reduce((s,r)=>s+r[k],0)/rs.length,o=level*(1+avg('o')),c=level*(1+avg('c')),h=Math.max(o,c,level*(1+avg('h'))),l=Math.min(o,c,level*(1+avg('l')));
    out.push({date:d,o,h,l,c,v:rs.reduce((s,r)=>s+r.v,0),n:rs.length,prev:level});level=c}
   for(const n of [5,20,60]){let sum=0;out.forEach((b,i)=>{sum+=b.c;if(i>=n)sum-=out[i-n].c;b['ma'+n]=i+1<n?null:sum/n})}
   if(out.length>10)data={bars:out,members:members.length};
  }
  cache.set(group.id,{sig,data});return data;
 }
 function view(id,n){let v=views.get(id);if(!v){v={count:66,endOff:0,range:'3m'};views.set(id,v)}v.count=Math.max(10,Math.min(n,Math.round(v.count)));v.endOff=Math.max(0,Math.min(n-v.count,Math.round(v.endOff)));return v}
 const W=660,PW=612,TOP=10,PH=150,VT=172,VH=34,H=222;
 function chartSvg(id,data){
  const all=data.bars,n=all.length,v=view(id,n),start=n-v.endOff-v.count,bars=all.slice(start,start+v.count),step=PW/bars.length,bw=Math.max(1,Math.min(14,step*.66));
  const vals=bars.flatMap(b=>[b.h,b.l,...[5,20,60].filter(k=>maOn[k]&&b['ma'+k]!==null).map(k=>b['ma'+k])]),lo=Math.min(...vals),hi=Math.max(...vals),pad=(hi-lo)*.04||1,top=hi+pad,bot=lo-pad,y=val=>TOP+(top-val)/(top-bot)*PH,vmax=Math.max(...bars.map(b=>b.v))||1,x=i=>i*step+step/2;
  let s='';
  for(let k=0;k<=3;k++){const val=bot+(top-bot)*k/3,yy=y(val);s+=`<line class="grid" x1="0" x2="${PW}" y1="${yy.toFixed(1)}" y2="${yy.toFixed(1)}"/><text class="axis" x="${PW+4}" y="${(yy+3).toFixed(1)}">${val.toFixed(1)}</text>`}
  bars.forEach((b,i)=>{const up=b.c>=b.prev?'up':'down',xx=x(i),yo=y(b.o),yc=y(b.c);s+=`<line class="${up}" x1="${xx.toFixed(1)}" x2="${xx.toFixed(1)}" y1="${y(b.h).toFixed(1)}" y2="${y(b.l).toFixed(1)}"/><rect class="${up}${b.c<b.o?' fill':' hollow'}" x="${(xx-bw/2).toFixed(1)}" y="${Math.min(yo,yc).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(.8,Math.abs(yc-yo)).toFixed(1)}"/><rect class="vol ${up}" x="${(xx-bw/2).toFixed(1)}" y="${(VT+VH-b.v/vmax*VH).toFixed(1)}" width="${bw.toFixed(1)}" height="${(b.v/vmax*VH).toFixed(1)}"/>`});
  for(const k of [5,20,60])if(maOn[k]){const pts=bars.map((b,i)=>b['ma'+k]===null?null:`${x(i).toFixed(1)},${y(b['ma'+k]).toFixed(1)}`).filter(Boolean).join(' ');if(pts)s+=`<polyline class="ma" style="stroke:${MA_COLORS[k]}" points="${pts}"/>`}
  const ticks=[...new Set([0,Math.floor(bars.length/3),Math.floor(bars.length*2/3),bars.length-1])];
  for(const i of ticks)s+=`<text class="axis" x="${Math.min(PW-28,Math.max(0,x(i)-14)).toFixed(0)}" y="${H-2}">${bars[i].date.slice(2).replace(/-/g,'/')}</text>`;
  s+=`<g class="ik-cross" style="display:none"><line class="cross" y1="${TOP}" y2="${VT+VH}"/><line class="cross h" x1="0" x2="${PW}"/></g>`;
  lastMeta.set(id,{bars,step});
  return {svg:`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="產業等權指數日K線">${s}</svg>`,bars,step};
 }
 function metaHtml(data){const b=data.bars,L=b.length-1,last=b[L],p=k=>b[L-k]?(last.c/b[L-k].c-1)*100:null,f=v=>v===null?'—':`<span class="${v>=0?'positive':'negative'}">${v>=0?'+':''}${v.toFixed(1)}%</span>`;
  return `<span>指數 <b>${last.c.toFixed(1)}</b></span><span>今日 ${f(p(1))}</span><span>5日 ${f(p(5))}</span><span>20日 ${f(p(20))}</span><span>60日 ${f(p(60))}</span>`}
 function controls(id,n){const v=view(id,n);return `<div class="ik-tools">${RANGES.map(([k,t])=>`<button type="button" data-ik-range="${k}" class="${v.range===k?'on':''}">${t}</button>`).join('')}<span class="ik-sep"></span>${[5,20,60].map(k=>`<button type="button" data-ik-ma="${k}" class="ik-ma${maOn[k]?' on':''}" style="--ma:${MA_COLORS[k]}">MA${k}</button>`).join('')}<button type="button" data-ik-reset title="回到最新一天">⟲ 最新</button></div>`}
 window.industryKlineMarkup=function(group){
  if(!group||group.foreignSector)return '';const data=series(group);if(!data)return '';
  const c=chartSvg(group.id,data);
  return `<details class="industry-kline" data-industry-kline="${esc(group.id)}"${open?' open':''}><summary>產業走勢 K 線<small>成員等權指數（起點 100，含權息調整）· ${data.members} 檔</small></summary><div class="ik-meta">${metaHtml(data)}</div>${controls(group.id,data.bars.length)}<div class="ik-chart" data-ik-chart="${esc(group.id)}">${c.svg}<div class="ik-tip" hidden></div></div><p class="ik-hint">滾輪／雙指縮放 · 拖曳平移 · 移到（或點）K 棒看當天數值</p></details>`;
 };
 // 互動：只重畫這張圖，不整個面板重畫
 const groupOf=id=>chain.find(g=>g.id===id),dataOf=id=>{const g=groupOf(id);return g?series(g):null};
 function redraw(id){const data=dataOf(id);if(!data)return;for(const box of document.querySelectorAll(`[data-industry-kline="${CSS.escape(id)}"]`)){const chart=box.querySelector('.ik-chart'),c=chartSvg(id,data);chart.querySelector('svg').outerHTML=c.svg;box.querySelector('.ik-tools').outerHTML=controls(id,data.bars.length)}}
 const plotWidth=svg=>svg.getBoundingClientRect().width*PW/W;
 function hover(chart,clientX,clientY){const id=chart.dataset.ikChart,c=lastMeta.get(id);if(!c)return;const svg=chart.querySelector('svg'),r=svg.getBoundingClientRect(),sx=(clientX-r.left)/r.width*W;if(sx<0||sx>PW){leave(chart);return}
  const i=Math.max(0,Math.min(c.bars.length-1,Math.floor(sx/c.step))),b=c.bars[i],cross=svg.querySelector('.ik-cross'),xx=i*c.step+c.step/2,sy=(clientY-r.top)/r.height*H;
  cross.style.display='';const [vl,hl]=cross.querySelectorAll('line');vl.setAttribute('x1',xx);vl.setAttribute('x2',xx);hl.setAttribute('y1',sy);hl.setAttribute('y2',sy);hl.style.display=sy>=TOP&&sy<=TOP+PH?'':'none';
  const tip=chart.querySelector('.ik-tip'),chg=(b.c/b.prev-1)*100;
  tip.innerHTML=`<b>${b.date}</b><span>開 ${b.o.toFixed(2)}　高 ${b.h.toFixed(2)}</span><span>低 ${b.l.toFixed(2)}　收 ${b.c.toFixed(2)}</span><span>漲跌 <i class="${chg>=0?'positive':'negative'}">${signed(chg)}</i></span><span>成交金額 ${(b.v/1e8).toFixed(1)} 億</span>${[5,20,60].filter(k=>maOn[k]&&b['ma'+k]!==null).map(k=>`<span style="color:${MA_COLORS[k]}">MA${k} ${b['ma'+k].toFixed(2)}</span>`).join('')}<span class="muted">${b.n} 檔有交易</span>`;
  tip.hidden=false;const narrow=r.width<460;tip.classList.toggle('row',narrow);if(narrow){tip.style.left='0';tip.style.top=(r.height-4)+'px'}else{tip.style.top='4px';const left=(xx/W)*r.width;tip.style.left=(left>r.width/2?Math.max(0,left-tip.offsetWidth-12):left+12)+'px'}}
 function leave(chart){const cross=chart.querySelector('svg .ik-cross');if(cross)cross.style.display='none';const tip=chart.querySelector('.ik-tip');if(tip)tip.hidden=true}
 function setView(id,count,anchorFrac,baseCount,baseEndOff){const data=dataOf(id);if(!data)return;const n=data.bars.length,v=view(id,n),start=n-baseEndOff-baseCount,anchor=start+anchorFrac*baseCount,c=Math.max(10,Math.min(n,Math.round(count)));v.count=c;v.endOff=n-(Math.round(anchor-anchorFrac*c)+c);v.range='';view(id,n);redraw(id)}
 document.addEventListener('click',e=>{const box=e.target.closest?.('[data-industry-kline]');if(!box)return;const id=box.dataset.industryKline,data=dataOf(id);if(!data)return;const n=data.bars.length;
  const r=e.target.closest('[data-ik-range]');if(r){const def=RANGES.find(x=>x[0]===r.dataset.ikRange),v=view(id,n);v.count=Math.min(n,def[2]);v.endOff=0;v.range=def[0];view(id,n);redraw(id);return}
  const m=e.target.closest('[data-ik-ma]');if(m){const k=m.dataset.ikMa;maOn[k]=!maOn[k];try{localStorage.setItem(MA_KEY,JSON.stringify(maOn))}catch{}redraw(id);return}
  if(e.target.closest('[data-ik-reset]')){view(id,n).endOff=0;redraw(id)}});
 document.addEventListener('wheel',e=>{const chart=e.target.closest?.('[data-ik-chart]');if(!chart)return;e.preventDefault();const id=chart.dataset.ikChart,data=dataOf(id);if(!data)return;const svg=chart.querySelector('svg'),r=svg.getBoundingClientRect(),frac=Math.max(0,Math.min(1,(e.clientX-r.left)/plotWidth(svg))),v=view(id,data.bars.length);setView(id,v.count*(e.deltaY>0?1.15:1/1.15),frac,v.count,v.endOff);hover(chart,e.clientX,e.clientY)},{passive:false});
 const pts=new Map();let drag=null,pinch=null;
 document.addEventListener('pointerdown',e=>{const chart=e.target.closest?.('[data-ik-chart]');if(!chart)return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY,chart});const id=chart.dataset.ikChart,data=dataOf(id);if(!data)return;const v=view(id,data.bars.length);
  if(pts.size===2){const p=[...pts.values()],svg=chart.querySelector('svg'),r=svg.getBoundingClientRect();pinch={id,d:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)||1,count:v.count,endOff:v.endOff,frac:Math.max(0,Math.min(1,((p[0].x+p[1].x)/2-r.left)/plotWidth(svg)))};drag=null}
  else drag={id,chart,x:e.clientX,y:e.clientY,endOff:v.endOff,count:v.count,moved:false,horizontal:null}},true);
 document.addEventListener('pointermove',e=>{if(pts.has(e.pointerId)){const p=pts.get(e.pointerId);p.x=e.clientX;p.y=e.clientY}
  if(pinch&&pts.size>=2){const p=[...pts.values()],d=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)||1;setView(pinch.id,pinch.count*pinch.d/d,pinch.frac,pinch.count,pinch.endOff);e.preventDefault();return}
  if(drag&&pts.has(e.pointerId)){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(drag.horizontal===null&&Math.hypot(dx,dy)>6)drag.horizontal=Math.abs(dx)>Math.abs(dy);if(drag.horizontal){drag.moved=true;const data=dataOf(drag.id);if(!data)return;const v=view(drag.id,data.bars.length);v.endOff=drag.endOff+Math.round(dx/plotWidth(drag.chart.querySelector('svg'))*drag.count);v.range='';view(drag.id,data.bars.length);redraw(drag.id);leave(drag.chart);return}}
  const chart=e.target.closest?.('[data-ik-chart]');if(chart&&e.pointerType==='mouse'&&!drag)hover(chart,e.clientX,e.clientY)},{passive:false});
 const up=e=>{if(!pts.has(e.pointerId))return;const was=pts.get(e.pointerId);pts.delete(e.pointerId);if(pts.size<2)pinch=null;if(!pts.size){if(drag&&!drag.moved)hover(was.chart,was.x,was.y);drag=null}};
 document.addEventListener('pointerup',up,true);document.addEventListener('pointercancel',up,true);
 document.addEventListener('pointerout',e=>{const chart=e.target.closest?.('[data-ik-chart]');if(chart&&e.pointerType==='mouse'&&!chart.contains(e.relatedTarget))leave(chart)});
 document.addEventListener('toggle',e=>{const d=e.target;if(!(d instanceof HTMLDetailsElement)||!d.matches('[data-industry-kline]'))return;open=d.open;try{localStorage.setItem(OPEN_KEY,open?'1':'0')}catch{}},true);
 const st=document.createElement('style');st.textContent=`
.industry-kline{margin:6px 0 10px;border:1px solid var(--edge,rgba(120,140,150,.3));border-radius:10px;padding:6px 10px;background:var(--card,rgba(255,255,255,.4))}
.industry-kline summary{cursor:pointer;font-weight:800;font-size:14px;color:var(--text,inherit);display:flex;align-items:baseline;gap:8px;list-style:revert}
.industry-kline summary small{font-weight:400;font-size:11px;color:var(--muted,#6b7a85)}
.industry-kline .ik-meta{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12px;margin:6px 0 4px;font-variant-numeric:tabular-nums}
.industry-kline .ik-tools{display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin:2px 0 4px}
.industry-kline .ik-tools button{font:inherit;font-size:11.5px;padding:2px 8px;border-radius:6px;border:1px solid var(--edge,rgba(120,140,150,.35));background:transparent;color:var(--text,inherit);cursor:pointer}
.industry-kline .ik-tools button.on{background:var(--accent,#166b69);border-color:var(--accent,#166b69);color:#fff}
.industry-kline .ik-tools .ik-ma{border-color:var(--ma)}.industry-kline .ik-tools .ik-ma.on{background:var(--ma);border-color:var(--ma)}
.industry-kline .ik-sep{width:8px}
.industry-kline .ik-chart{position:relative;touch-action:pan-y;user-select:none;-webkit-user-select:none;cursor:crosshair}
.industry-kline svg{width:100%;height:auto;max-height:300px;display:block}
.industry-kline svg .up{stroke:#d6455d;fill:#d6455d}.industry-kline svg .down{stroke:#269d8e;fill:#269d8e}
.industry-kline svg rect.hollow{fill:var(--card,#fff)}
.industry-kline svg line{stroke-width:1}.industry-kline svg .vol{opacity:.45;stroke:none}
.industry-kline svg .grid{stroke:var(--edge,rgba(120,140,150,.25));stroke-dasharray:2 3}
.industry-kline svg .ma{fill:none;stroke-width:1.3}
.industry-kline svg .cross{stroke:var(--muted,#6b7a85);stroke-dasharray:3 3}
.industry-kline svg text{font-size:10px;fill:var(--muted,#6b7a85)}
.industry-kline .ik-tip{position:absolute;top:4px;z-index:3;display:flex;flex-direction:column;gap:1px;padding:6px 8px;font-size:11.5px;line-height:1.35;border-radius:8px;background:var(--panel,rgba(255,255,255,.96));border:1px solid var(--edge,rgba(120,140,150,.35));box-shadow:0 4px 14px rgba(0,0,0,.12);pointer-events:none;white-space:nowrap;font-variant-numeric:tabular-nums}
.industry-kline .ik-tip.row{flex-direction:row;flex-wrap:wrap;gap:0 8px;right:0;white-space:normal;font-size:11px;padding:4px 6px}
.industry-kline .ik-tip i{font-style:normal}.industry-kline .ik-tip .muted{opacity:.6}
.industry-kline .ik-hint{margin:2px 0 0;font-size:10.5px;color:var(--muted,#6b7a85)}`;document.head.append(st);
})();
