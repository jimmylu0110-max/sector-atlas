/* 本益比河流圖（新版）：一張圖含股價、估值帶、歷史百分位；右側顯示游標當天的估值帶價位；
   滑鼠滾輪縮放、拖曳平移、雙擊還原；分析師預估本益比（Yahoo Finance，沒有就不顯示）；
   也可在「數據顯示設定」當成一張數據卡放進個股左側欄。 */
let peRiverPref=(()=>{try{return JSON.parse(localStorage.getItem('atlas-pe-river-view-v1')||'null')}catch{return null}})();
function savePeRiverPref(count,toEnd){peRiverPref={count,toEnd};try{localStorage.setItem('atlas-pe-river-view-v1',JSON.stringify(peRiverPref))}catch{}}
const peRiverView=new Map(),peRiverColors=['#269d8e','#63b5ac','#bda43a','#e69a3e','#e56878'],peRiverQ=[10,30,50,70,90];
function peRiverData(co){
 const rows=peHistoricalRows(co);if(rows.length<8)return null;
 const sorted=rows.map(r=>r.value).sort((a,b)=>a-b),q=p=>{const n=(sorted.length-1)*p,i=Math.floor(n);return sorted[i]+(sorted[Math.min(i+1,sorted.length-1)]-sorted[i])*(n-i)};
 return {rows,multiples:[.1,.3,.5,.7,.9].map(q)};
}
function peRiverWindow(co,n){let v=peRiverView.get(co.yahoo);if(!v&&peRiverPref?.count){const c=Math.min(n,peRiverPref.count);v={start:n-c,count:c}}if(!v)return {start:0,count:n};const count=Math.max(20,Math.min(n,v.count)),start=Math.max(0,Math.min(n-count,v.start));return {start,count}}
let peRiverForceH=null,peRiverModuleH=null;
function peRiverSvg(co,data,cursor){
 const {rows,multiples}=data,{start,count}=peRiverWindow(co,rows.length),vis=rows.slice(start,start+count);
 const W=480,H=peRiverForceH||420,L=44,R=8,T=12,B=26,pw=W-L-R,x=i=>L+(vis.length===1?pw/2:i*pw/(vis.length-1));
 const hi=Math.max(...vis.flatMap(r=>[r.price||0,r.eps*multiples[4]]))*1.08,lo=Math.max(0,Math.min(...vis.flatMap(r=>[r.price||Infinity,r.eps*multiples[0]]))*.9),y=v=>T+(1-(v-lo)/(hi-lo||1))*(H-T-B),yp=v=>T+(1-v/100)*(H-T-B);
 const line=fn=>{let d='',on=false;vis.forEach((r,i)=>{const v=fn(r);if(!finite(v)||v<=0){on=false;return}d+=(on?'L':'M')+x(i).toFixed(1)+','+y(v).toFixed(1);on=true});return d};
 const bands=multiples.slice(0,-1).map((m,j)=>{const top=vis.map((r,i)=>(i?'L':'M')+x(i).toFixed(1)+','+y(r.eps*multiples[j+1]).toFixed(1)).join(''),bot=vis.map((r,i)=>[x(i),y(r.eps*m)]).reverse().map(([a,b])=>'L'+a.toFixed(1)+','+b.toFixed(1)).join('');return `<path d="${top}${bot}Z" fill="${peRiverColors[j]}" opacity=".14"/>`}).join('');
 let pd='',on=false;vis.forEach((r,i)=>{if(!finite(r.percentile)){on=false;return}pd+=(on?'L':'M')+x(i).toFixed(1)+','+yp(r.percentile).toFixed(1);on=true});
 const ci=Math.max(0,Math.min(vis.length-1,cursor??vis.length-1)),cr=vis[ci];
 const grid=[0,.5,1].map(t=>{const v=lo+(hi-lo)*t;return `<line class="chart-grid" x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L-5}" y="${y(v)+4}" text-anchor="end">${decimal(v,v>=100?0:1)}</text>`}).join('');
 const pct=[0,50,100].map(v=>`<text x="${W-R-3}" y="${yp(v)+(v===100?10:v===0?-3:4)}" text-anchor="end" fill="#b18aff" style="font-size:13px">${v}%</text>`).join('');
 const gap=(typeof innerWidth==='number'&&innerWidth<640)?8.5:5,tg=multiples.map((m,j)=>({j,v:cr.eps*m,top:y(cr.eps*m)/H*100})).concat(finite(cr.price)?[{j:-1,v:cr.price,top:y(cr.price)/H*100}]:[]).sort((a,b)=>a.top-b.top);for(let k=1;k<tg.length;k++)if(tg[k].top-tg[k-1].top<gap)tg[k].top=tg[k-1].top+gap;const over=tg.at(-1).top-97;if(over>0)for(const t of tg)t.top-=over;
 const pt=tg.find(t=>t.j<0),priceTag=pt?`<span class="pe-band-tag pe-price-tag" style="top:${pt.top.toFixed(2)}%">${decimal(cr.price,cr.price>=100?0:2)}</span>`:'';
 const tags=priceTag+tg.filter(t=>t.j>=0).map(t=>`<span class="pe-band-tag" style="top:${t.top.toFixed(2)}%;color:${peRiverColors[t.j]}">P${peRiverQ[t.j]} ${decimal(t.v,t.v>=100?0:1)}</span>`).join('');
 return `<div class="pe-band-tags">${tags}</div><svg class="pe-river-svg" viewBox="0 0 ${W} ${H}" data-l="${L}" data-pw="${pw}" data-river-symbol="${esc(co.yahoo)}" data-start="${start}" data-count="${vis.length}" role="img" aria-label="${esc(co.name)}本益比河流圖">${grid}${bands}${multiples.map((m,j)=>`<path d="${line(r=>r.eps*m)}" stroke="${peRiverColors[j]}" fill="none" stroke-width="1.1"/>`).join('')}<path d="${pd}" fill="none" stroke="#b18aff" stroke-width="1.2" opacity=".85"/>${pct}<path d="${line(r=>r.price)}" stroke="var(--text)" fill="none" stroke-width="1.3"/><g class="pe-river-cursor"><line x1="${x(ci)}" x2="${x(ci)}" y1="${T}" y2="${H-B}" stroke="currentColor" stroke-dasharray="3 3" opacity=".5"/>${finite(cr.price)?`<circle cx="${x(ci)}" cy="${y(cr.price)}" r="3.5" fill="var(--text)"/>`:''}</g><text x="${L}" y="${H-6}" style="font-size:13px;opacity:.6">${esc(vis[0].date)}</text><text x="${W-R}" y="${H-6}" text-anchor="end" style="font-size:13px;opacity:.6">${esc(vis.at(-1).date)}</text><rect class="pe-river-hit" x="${L}" y="${T}" width="${pw}" height="${H-T-B}" fill="transparent"/></svg>`;
}
function peRiverReadout(r,multiples){return r?`${esc(r.date)}${r.live?'（即時）':''}｜收盤 ${decimal(r.price,2)}・本益比 ${decimal(r.value,2)} 倍・歷史百分位 ${finite(r.percentile)?decimal(r.percentile,1)+'%（'+riverTier(r.percentile)+'）':'樣本不足'}`:''}
function peForwardMarkup(co,data){
 if(typeof forecastValuations==='undefined')return '';if(typeof loadForecastValuation==='function')loadForecastValuation(co);
 const f=forecastValuations.get(co.yahoo);if(!(f?.eps>0))return '';
 const price=typeof liveMetric==='function'?liveMetric(co,quoteFor(co)).price:quoteFor(co)?.price;if(!finite(price))return '';
 const fpe=price/f.eps,vals=data.rows.map(r=>r.value),p=100*(vals.filter(v=>v<fpe).length+.5*vals.filter(v=>v===fpe).length)/vals.length;
 return `<div class="pe-sum-row"><span class="pe-sum-k">分析師預估</span><b>${decimal(fpe,2)} 倍</b><span>第 ${decimal(p,0)} 百分位</span><strong class="pe-tier pe-tier-${peTierClass(p)}">${riverTier(p)}</strong></div><small class="pe-sum-note">${esc(String(f.year||'').slice(0,4))} 年預估 EPS ${decimal(f.eps,2)} ${co.market==='TW'?'元':esc(quoteFor(co)?.currency||'')}・${f.analysts?f.analysts+' 位分析師平均・':''}Yahoo Finance</small>`;
}
function peTierClass(p){return p<10?'vcheap':p<30?'cheap':p<=70?'mid':p<=90?'rich':'vrich'}
function peSummaryMarkup(co,data){
 const last=data.rows.at(-1),daily=last?.basis==='daily',current=historicalValuationPercentile(co).current,useCurrent=!daily&&finite(current)&&current>0,vals=data.rows.map(r=>r.value);
 const pe=useCurrent?current:last.value,p=useCurrent?100*(vals.filter(v=>v<pe).length+.5*vals.filter(v=>v===pe).length)/vals.length:last.percentile;
 return `<div class="pe-summary"><div class="pe-sum-row"><span class="pe-sum-k">歷史本益比</span><b>${decimal(pe,2)} 倍</b><span>第 ${finite(p)?decimal(p,0):'—'} 百分位</span><strong class="pe-tier pe-tier-${peTierClass(p)}">${riverTier(p)}</strong></div>${peForwardMarkup(co,data)}</div>`;
}
function peRiverBlock(co,{withClose=false}={}){
 const data=peRiverData(co);const close=withClose?'<button type="button" data-pe-history-close>收合</button>':'';
 if(!data)return `<h4 class="pe-river-title"><span>本益比河流圖</span>${close}</h4><div class="chart-empty">本益比歷史資料不足（至少 8 個有效樣本）。</div>`;
 const daily=data.rows.at(-1)?.basis==='daily',current=historicalValuationPercentile(co).current,last=data.rows.at(-1);
 return `<h4 class="pe-river-title"><span>本益比河流圖（${daily?'每日歷史本益比':'財報期末回算'}）</span>${close}</h4>${peSummaryMarkup(co,data)}<div class="pe-river-readout">${peRiverReadout(last,data.multiples)}</div><div class="pe-river-wrap">${peRiverSvg(co,data)}</div><small class="pe-river-help">黑線收盤價・紫線歷史百分位（右軸）・滾輪縮放、拖曳平移、雙擊還原</small>`;
}
/* 個股財務區的本益比歷史：改用新版區塊（標題列帶收合鈕），保留下方說明 */
const peRiverChartBase=peHistoryChart;
peHistoryChart=function(co){
 const html=peRiverChartBase(co),tail=(html.match(/<div class="pe-history-readout">[\s\S]*$/)||[''])[0].replace(/<div class="pe-history-readout">[\s\S]*?<\/div>/,'');
 return peRiverBlock(co,{withClose:true})+tail;
};
/* 互動：游標、縮放、平移 */
(()=>{
 let drag=null;
 const ctxOf=svg=>{const co=companyForSymbol(svg.dataset.riverSymbol);const data=co&&peRiverData(co);return co&&data?{co,data}:null};
 const idxAt=(svg,clientX)=>{const m=svg.getScreenCTM();if(!m)return null;const pt=svg.createSVGPoint();pt.x=clientX;pt.y=0;const lx=pt.matrixTransform(m.inverse()).x,n=+svg.dataset.count,L=+svg.dataset.l,pw=+svg.dataset.pw;return Math.max(0,Math.min(n-1,Math.round((lx-L)/pw*(n-1))))};
 const repaint=(svg,cursor)=>{const c=ctxOf(svg);if(!c)return;const wrap=svg.closest('.pe-river-wrap');peRiverForceH=wrap.closest('.pe-river-card')?peRiverModuleH:null;try{wrap.innerHTML=peRiverSvg(c.co,c.data,cursor)}finally{peRiverForceH=null}const ns=wrap.querySelector('.pe-river-svg'),s=+ns.dataset.start,r=c.data.rows[s+(cursor??(+ns.dataset.count-1))];const out=wrap.parentElement.querySelector('.pe-river-readout');if(out)out.innerHTML=peRiverReadout(r,c.data.multiples)};
 document.addEventListener('pointermove',e=>{const svg=e.target.closest?.('.pe-river-svg');
  if(drag){if(e.pointerId!==drag.id)return;const c=ctxOf(drag.svg);if(!c)return;const n=c.data.rows.length,{count}=peRiverWindow(c.co,n),dx=e.clientX-drag.x,per=drag.width/count,shift=Math.round(-dx/per);if(shift!==drag.applied){peRiverView.set(c.co.yahoo,{start:drag.start+shift,count});drag.applied=shift;repaint(drag.svg=document.querySelector(`.pe-river-svg[data-river-symbol="${CSS.escape(c.co.yahoo)}"]`)||drag.svg)}return}
  if(!svg)return;const i=idxAt(svg,e.clientX);if(i==null||svg.dataset.cursor===String(i))return;repaint(svg,i);const ns=document.querySelector(`.pe-river-svg[data-river-symbol="${CSS.escape(svg.dataset.riverSymbol)}"]`);if(ns)ns.dataset.cursor=String(i)});
 document.addEventListener('wheel',e=>{const svg=e.target.closest?.('.pe-river-svg');if(!svg)return;const c=ctxOf(svg);if(!c)return;e.preventDefault();
  const n=c.data.rows.length,{start,count}=peRiverWindow(c.co,n),i=idxAt(svg,e.clientX)??count-1,ratio=i/Math.max(1,count-1),next=Math.max(20,Math.min(n,Math.round(count*(e.deltaY>0?1.2:.8))));
  peRiverView.set(c.co.yahoo,{start:Math.round(start+i-ratio*(next-1)),count:next});savePeRiverPref(next>=n?null:next);repaint(svg,Math.round(ratio*(Math.min(n,next)-1)))},{passive:false});
 document.addEventListener('pointerdown',e=>{const svg=e.target.closest?.('.pe-river-svg');if(!svg||e.button!==0)return;const c=ctxOf(svg);if(!c)return;e.preventDefault();e.stopPropagation();const {start}=peRiverWindow(c.co,c.data.rows.length);drag={svg,id:e.pointerId,x:e.clientX,start,applied:0,width:svg.getBoundingClientRect().width*(+svg.dataset.pw)/480}},true);
 const endDrag=()=>{drag=null};document.addEventListener('pointerup',endDrag,true);document.addEventListener('pointercancel',endDrag,true);
 document.addEventListener('dblclick',e=>{const svg=e.target.closest?.('.pe-river-svg');if(!svg)return;peRiverView.delete(svg.dataset.riverSymbol);savePeRiverPref(null);repaint(svg)});
})();
/* 數據卡：「本益比河流圖」可在數據顯示設定勾選、拖曳排序 */
chipModuleDefs.periver={label:'本益比河流圖',unit:'倍',color:'#e69a3e',carry:true};

/* 附圖區的河流圖：依附圖框可視高度自動調整圖高，整張卡片不用再捲動就能完整看到 */
function peRiverFitModules(){
 for(const card of document.querySelectorAll('.pe-river-card')){
  const box=card.closest('.broker-charts-scroll'),wrap=card.querySelector('.pe-river-wrap'),svg=wrap?.querySelector('.pe-river-svg');if(!box||!svg||card.querySelector('.terminal-module-body')?.hidden)continue;
  const w=svg.getBoundingClientRect().width;if(!w)continue;
  const others=card.getBoundingClientRect().height-wrap.getBoundingClientRect().height,avail=box.clientHeight-others-10,maxPx=w*420/480,target=Math.max(150,Math.min(maxPx,avail)),H=Math.round(target*480/w);
  if(Math.abs((peRiverModuleH||420)-H)<6)continue;peRiverModuleH=H;
  const c=svg.dataset.riverSymbol&&companyForSymbol(svg.dataset.riverSymbol);if(c){const data=peRiverData(c);if(data){peRiverForceH=H;try{wrap.innerHTML=peRiverSvg(c,data)}finally{peRiverForceH=null}}}
 }
}
addEventListener('resize',()=>{clearTimeout(peRiverFitModules.t);peRiverFitModules.t=setTimeout(peRiverFitModules,200)});
const peRiverCardBase=terminalModuleCard;
terminalModuleCard=function(co,id,place){
 if(id!=='chips:periver')return peRiverCardBase(co,id,place);
 if(typeof loadDailyPeHistory==='function')loadDailyPeHistory(co);if(typeof ensureCompanyFinancialData==='function')ensureCompanyFinancialData(co);
 peRiverForceH=peRiverModuleH;let block;try{block=peRiverBlock(co)}finally{peRiverForceH=null}setTimeout(peRiverFitModules,0);
 return `<section class="terminal-data-module pe-river-card" data-analysis-module="${id}" data-analysis-drag="${id}"><div class="terminal-module-heading">${terminalModuleTitle(id,'本益比河流圖')}</div><div class="terminal-module-body" ${terminalCollapsedModules.has(id)?'hidden':''}>${block.replace(/<h4 class="pe-river-title">[\s\S]*?<\/h4>/,'')}</div></section>`;
};
const peRiverSupportedBase=terminalModuleSupported;
terminalModuleSupported=function(co,id){return id==='chips:periver'?(co.market==='TW'||(typeof dailyPeSamples==='function'&&dailyPeSamples(co).length>=60)):peRiverSupportedBase(co,id)};
const peRiverSeriesBase=analysisSeries;
analysisSeries=function(co,id){return id==='chips:periver'?[]:peRiverSeriesBase(co,id)};
(()=>{const st=document.createElement('style');st.textContent=`
.pe-river-title{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:4px 0 8px}
.pe-river-title button{min-height:28px;padding:3px 12px;font-size:13px;border-radius:7px;font-weight:500}
.pe-history-inline>header{display:none!important}
.pe-river-legend{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12px;margin:6px 0 2px}
.pe-river-readout{min-height:1.4em;font-size:12.5px;font-variant-numeric:tabular-nums;margin:2px 0}
.pe-river-wrap{position:relative;padding-right:66px}
.pe-band-tags{position:absolute;right:0;top:0;bottom:0;width:64px;pointer-events:none}
.pe-band-tag{position:absolute;left:2px;transform:translateY(-50%);font-size:11px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
.pe-river-svg{width:100%;height:auto;display:block;touch-action:pan-y;user-select:none;-webkit-user-select:none;cursor:crosshair}
.pe-river-svg text{font-size:14px;fill:currentColor}.pe-river-svg .pe-band-label{font-size:11.5px;font-weight:700;font-variant-numeric:tabular-nums}
.pe-river-help{display:block;font-size:11px;opacity:.6;margin-top:2px}.pe-river-card .pe-river-help{display:none}.pe-river-card .pe-summary{padding:6px 8px;margin:2px 0 4px}.pe-river-card .pe-sum-row b,.pe-river-card .pe-tier{white-space:nowrap}.pe-river-card .pe-river-readout{font-size:12px}
.pe-summary{display:grid;gap:2px;margin:4px 0 8px;padding:8px 10px;border-radius:10px;background:rgba(120,140,150,.1)}
.pe-sum-row{display:grid;grid-template-columns:6.2em 5.6em 6.2em auto;align-items:baseline;gap:6px;font-variant-numeric:tabular-nums;font-size:13px}
.pe-sum-k{opacity:.7;font-size:12px}.pe-sum-row b{font-size:15px}
.pe-sum-note{opacity:.6;font-size:11px;padding-left:6.6em}
.pe-tier{font-size:15px}.pe-tier-vcheap,.pe-tier-cheap{color:#269d8e}.pe-tier-mid{color:#8a95a0}.pe-tier-rich{color:#e69a3e}.pe-tier-vrich{color:#e56878}
.pe-price-tag{color:var(--text)!important;background:var(--panel,#edf1f3);padding:0 3px;border-radius:4px;border:1px solid currentColor;z-index:1}
.pe-river-wrap{}@media (max-width:640px){.pe-river-wrap{padding-right:56px}.pe-band-tags{width:54px}.pe-band-tag{font-size:10px}.pe-sum-row{grid-template-columns:5.4em 4.8em 5.6em auto;font-size:12px}.pe-sum-note{padding-left:0}}
.pe-forward{margin:8px 0;padding:8px 10px;border:1px dashed rgba(22,107,105,.45);border-radius:10px;font-size:13px}
.pe-forward strong{font-size:15px}.pe-forward small{opacity:.75}.pe-forward-bands{display:flex;flex-wrap:wrap;gap:2px 10px;margin:4px 0;font-variant-numeric:tabular-nums;font-weight:650}
.pe-river-card .terminal-module-body{padding-top:2px}`;document.head.append(st)})();
