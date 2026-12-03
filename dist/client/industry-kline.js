/* 產業走勢 K 線：把產業成員每天的漲跌（含權息調整）等權平均，串成一條「產業指數」（起點＝100），
   畫成日 K 線＋5日／20日均線＋成交金額。放在右側產業面板「個股即時資訊與排行」上方，可收合，收合狀態會記住。 */
(()=>{
 const KEY='atlas-industry-kline-open-v1',DAYS=90,cache=new Map();
 let open=true;try{open=localStorage.getItem(KEY)!=='0'}catch{}
 function series(group){
  const members=(typeof visibleCompanies==='function'?visibleCompanies(group):parseCompanies(group)).map(co=>quoteFor(co)?.bars).filter(b=>b&&b.length>25);
  if(members.length<2)return null;
  const maps=members.map(b=>{const m=new Map();for(let i=1;i<b.length;i++){const p=b[i-1],x=b[i];if((Date.parse(x.date)-Date.parse(p.date))/864e5>12)continue;const pc=p.adj??p.c,f=x.c?((x.adj??x.c)/x.c):1;if(!(pc>0)||!(x.c>0))continue;m.set(x.date,{o:(x.o*f)/pc-1,h:(x.h*f)/pc-1,l:(x.l*f)/pc-1,c:(x.c*f)/pc-1,v:(x.v||0)*x.c})}return m});
  const dates=[...new Set(members.flatMap(b=>b.slice(-DAYS-25).map(x=>x.date)))].sort().slice(-(DAYS+20));
  let level=100;const out=[];
  for(const d of dates){const rs=maps.map(m=>m.get(d)).filter(Boolean);if(rs.length<Math.max(2,members.length*.5))continue;
   const avg=k=>rs.reduce((s,r)=>s+r[k],0)/rs.length,o=level*(1+avg('o')),c=level*(1+avg('c')),h=Math.max(o,c,level*(1+avg('h'))),l=Math.min(o,c,level*(1+avg('l')));
   out.push({date:d,o,h,l,c,v:rs.reduce((s,r)=>s+r.v,0),n:rs.length});level=c}
  return out.length>10?{bars:out,members:members.length}:null;
 }
 const ma=(a,i,n)=>i+1<n?null:a.slice(i+1-n,i+1).reduce((s,x)=>s+x.c,0)/n;
 function svg(all){
  const bars=all.slice(-DAYS),W=640,H=210,top=8,ph=150,vh=36,gap=6,step=W/bars.length,bw=Math.max(1.5,step*.62);
  const lo=Math.min(...bars.map(b=>b.l)),hi=Math.max(...bars.map(b=>b.h)),span=Math.max(1e-6,hi-lo),y=v=>top+(hi-v)/span*ph,vmax=Math.max(...bars.map(b=>b.v))||1,off=all.length-bars.length;
  const line=n=>bars.map((b,i)=>{const m=ma(all,i+off,n);return m===null?null:`${(i*step+step/2).toFixed(1)},${y(m).toFixed(1)}`}).filter(Boolean).join(' ');
  const candles=bars.map((b,i)=>{const x=i*step+step/2,up=b.c>=b.o,cls=up?'up':'down',yo=y(b.o),yc=y(b.c);return `<line class="${cls}" x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${y(b.h).toFixed(1)}" y2="${y(b.l).toFixed(1)}"/><rect class="${cls}" x="${(x-bw/2).toFixed(1)}" y="${Math.min(yo,yc).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(.8,Math.abs(yc-yo)).toFixed(1)}"/><rect class="vol ${cls}" x="${(x-bw/2).toFixed(1)}" y="${(top+ph+gap+vh-b.v/vmax*vh).toFixed(1)}" width="${bw.toFixed(1)}" height="${(b.v/vmax*vh).toFixed(1)}"/>`}).join('');
  const ticks=[0,Math.floor(bars.length/2),bars.length-1].map(i=>`<text x="${Math.min(W-30,Math.max(0,i*step)).toFixed(0)}" y="${H-1}">${bars[i].date.slice(5)}</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="產業等權指數日K線">${candles}<polyline class="ma5" points="${line(5)}"/><polyline class="ma20" points="${line(20)}"/><text class="axis" x="${W-2}" y="${top+9}" text-anchor="end">${hi.toFixed(1)}</text><text class="axis" x="${W-2}" y="${top+ph}" text-anchor="end">${lo.toFixed(1)}</text>${ticks}</svg>`;
 }
 const pct=(a,b)=>a&&b?(a/b-1)*100:null,fmt=v=>v===null?'—':`<span class="${v>=0?'positive':'negative'}">${v>=0?'+':''}${v.toFixed(1)}%</span>`;
 window.industryKlineMarkup=function(group){
  if(!group||group.foreignSector)return '';
  const sig=group.id+'|'+(typeof rankingBatchPublished!=='undefined'?String(rankingBatchPublished):'')+'|'+Math.floor(Date.now()/60000);
  let hit=cache.get(group.id);
  if(!hit||hit.sig!==sig){const s=series(group);hit={sig,html:s?(()=>{const b=s.bars,L=b.length-1,last=b[L];
    return `<div class="ik-meta"><span>指數 <b>${last.c.toFixed(1)}</b></span><span>今日 ${fmt(pct(last.c,b[L-1]?.c))}</span><span>5日 ${fmt(pct(last.c,b[L-5]?.c))}</span><span>20日 ${fmt(pct(last.c,b[L-20]?.c))}</span><span class="ik-legend"><i class="ma5"></i>5日 <i class="ma20"></i>20日 · ${s.members} 檔等權</span></div>${svg(b)}`})():''};cache.set(group.id,hit)}
  if(!hit.html)return '';
  return `<details class="industry-kline" data-industry-kline${open?' open':''}><summary>產業走勢 K 線<small>成員等權指數（起點 100，已含權息調整）</small></summary>${hit.html}</details>`;
 };
 document.addEventListener('toggle',e=>{const d=e.target;if(!(d instanceof HTMLDetailsElement)||!d.matches('[data-industry-kline]'))return;open=d.open;try{localStorage.setItem(KEY,open?'1':'0')}catch{}},true);
 const st=document.createElement('style');st.textContent=`
.industry-kline{margin:6px 0 10px;border:1px solid var(--edge,rgba(120,140,150,.3));border-radius:10px;padding:6px 10px;background:var(--card,rgba(255,255,255,.4))}
.industry-kline summary{cursor:pointer;font-weight:800;font-size:14px;display:flex;align-items:baseline;gap:8px;list-style:revert}
.industry-kline summary small{font-weight:400;font-size:11px;opacity:.6}
.industry-kline .ik-meta{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12px;margin:6px 0 2px;font-variant-numeric:tabular-nums}
.industry-kline .ik-legend{margin-left:auto;opacity:.75}.industry-kline .ik-legend i{display:inline-block;width:12px;height:2px;vertical-align:middle;margin:0 2px 0 6px}
.industry-kline .ik-legend i.ma5{background:#c47a18}.industry-kline .ik-legend i.ma20{background:#3a6fb0}
.industry-kline svg{width:100%;height:auto;max-height:260px;display:block}
.industry-kline svg .up{stroke:#d6455d;fill:#d6455d}.industry-kline svg .down{stroke:#269d8e;fill:#269d8e}
.industry-kline svg line{stroke-width:1}.industry-kline svg .vol{opacity:.45;stroke:none}
.industry-kline svg polyline{fill:none;stroke-width:1.4}.industry-kline svg .ma5{stroke:#c47a18}.industry-kline svg .ma20{stroke:#3a6fb0}
.industry-kline svg text{font-size:10px;fill:var(--muted,#6b7a85)}
`;document.head.append(st);
})();
