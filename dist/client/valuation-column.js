/* 排行榜「估值」欄：
   第一行：目前本益比（官方每日本益比，盤中依即時股價換算）＋在自己近三年本益比中的百分位與高低判斷。
   第二行：預估本益比（股價 ÷ 分析師預估 EPS）放回同一段歷史分布中，判斷算高算低。
   百分位：0% 最便宜、100% 最貴。≤20 低、≤40 偏低、<60 中、<80 偏高、≥80 高。
   資料：data/pe-stats.json（每日盤後由官方本益比自動計算）、預估 EPS（已有的分析師預估快照，沒有就顯示 —）。 */
(()=>{
 let stats=null,statsAt=0;
 async function load(){if(Date.now()-statsAt<30*60e3)return;statsAt=Date.now();try{const r=await fetch('/data/pe-stats.json',{cache:'no-cache'});if(r.ok){stats=await r.json();if(typeof renderMomentumBoard==='function')renderMomentumBoard()}}catch{}}
 setTimeout(load,1500);setInterval(load,30*60e3);
 const tier=p=>!Number.isFinite(p)?null:p<=20?['低','v-low']:p<=40?['偏低','v-lowish']:p<60?['中','v-mid']:p<80?['偏高','v-highish']:['高','v-high'];
 // 在分位數 [p10..p90] 中內插出百分位
 function pctIn(v,dec){if(!(v>0)||!dec)return null;const pts=[[0,dec[0]*0.6]].concat(dec.map((x,i)=>[(i+1)*10,x]),[[100,dec[8]*1.6]]);if(v<=pts[0][1])return 0;for(let i=1;i<pts.length;i++){const [p0,x0]=pts[i-1],[p1,x1]=pts[i];if(v<=x1)return x1>x0?p0+(p1-p0)*(v-x0)/(x1-x0):p1}return 100}
 function info(co){const r=stats?.rows?.[co.yahoo];if(!r)return null;const [pe,,...rest]=r,dec=rest.slice(0,9),n=rest[9];
  // 盤中：以即時股價換算本益比（官方本益比是前一交易日收盤）
  let cur=pe;try{const q=quoteFor(co),bar=(q?.bars||[]).find(b=>b.date===stats.date),price=liveMetric(co,q).price;if(bar?.c>0&&price>0)cur=pe*price/bar.c}catch{}
  let fwd=null;try{const f=typeof forecastValuations!=='undefined'?forecastValuations.get(co.yahoo):null,price=liveMetric(co,quoteFor(co)).price;if(f?.eps>0&&price>0&&(!f.currency||f.currency==='TWD'))fwd={pe:price/f.eps,year:f.year,src:f.source}}catch{}
  return {cur,pct:pctIn(cur,dec),dec,n,fwd,fwdPct:fwd?pctIn(fwd.pe,dec):null}}
 const x=v=>v>=100?v.toFixed(0):v.toFixed(1);
 function cell(co){
  if(co.market!=='TW')return `<td class="val-col"><span class="vc-line vc-muted">海外不適用</span></td>`;
  const i=info(co);if(!i)return `<td class="val-col" title="虧損、資料不足或剛上市，官方未提供本益比"><span class="vc-line vc-muted">本益比 —</span><small class="vc-line vc-muted">虧損或資料不足</small></td>`;
  if(i.cur>100)return `<td class="val-col" title="本益比 ${x(i.cur)} 倍：近四季獲利很低，本益比失真，不判斷高低"><span class="vc-line">${x(i.cur)}倍 <b class="vc-tag v-mid">失真</b></span><small class="vc-line vc-muted">獲利偏低，不比較</small></td>`;
  const t=tier(i.pct),ft=tier(i.fwdPct);
  const title=`目前本益比 ${x(i.cur)} 倍，在近三年 ${i.n} 個交易日中位於第 ${Math.round(i.pct)} 百分位（0＝最便宜、100＝最貴）。歷史 P20 ${x(i.dec[1])}、P50 ${x(i.dec[4])}、P80 ${x(i.dec[7])} 倍。`+(valuationThin(co)?' 近 20 日平均成交額不到 3,000 萬元，依估值排序時排在成交正常的股票後面。':'')+(i.fwd?` 預估本益比 ${x(i.fwd.pe)} 倍（${i.fwd.year?String(i.fwd.year).slice(0,4)+' 年':''}分析師預估 EPS），相當於歷史第 ${Math.round(i.fwdPct)} 百分位。`:' 沒有預估 EPS 資料。');
  return `<td class="val-col" title="${esc(title)}"><span class="vc-line">${x(i.cur)}倍 <b class="vc-tag ${t[1]}">${t[0]}</b> <small>${Math.round(i.pct)}%</small></span><small class="vc-line">${i.fwd?`預估 ${x(i.fwd.pe)}倍 <b class="vc-tag ${ft[1]}">${ft[0]}</b>`:'<span class="vc-muted">預估 —</span>'}</small></td>`;
 }
 rankingColumns.push(['valuation','估值']);
 setTimeout(()=>{try{if(typeof rankDefaultOrder!=='undefined'&&!rankDefaultOrder.includes('valuation')){const i=rankDefaultOrder.indexOf('reportStatus');rankDefaultOrder.splice(i>=0?i+1:rankDefaultOrder.length,0,'valuation')}if(typeof rankOptions!=='undefined'&&!rankOptions.order.includes('valuation')){const i=rankOptions.order.indexOf('reportStatus');rankOptions.order.splice(i>=0?i+1:rankOptions.order.length,0,'valuation');try{const saved=JSON.parse(localStorage.getItem('atlas-ranking-fields-v1')||'null');if(saved?.hidden?.includes('valuation')&&!rankOptions.hidden.includes('valuation'))rankOptions.hidden.push('valuation');const so=saved?.order?.indexOf('valuation');if(so>=0){rankOptions.order=rankOptions.order.filter(k=>k!=='valuation');rankOptions.order.splice(Math.min(so,rankOptions.order.length),0,'valuation')}}catch{}if(typeof renderMomentumBoard==='function')renderMomentumBoard()}}catch{}},0);
 // 排序：依目前本益比百分位（低到高＝便宜到貴）
 const baseSort=rankingSortValue;rankingSortValue=function(co,key,item={}){if(key==='valuation'){const i=co.market==='TW'?info(co):null;if(!i||!Number.isFinite(i.pct)||i.cur>100)return null;return i.pct+Math.min(0.99,i.cur/(i.dec[4]||i.cur)/10)}return baseSort(co,key,item)};
 // 依估值排序時：排全部股票（翻到哪一頁都正確）。近 20 日平均成交額不到 3,000 萬的冷門股，排在所有成交正常的股票後面（它們之間一樣照估值排）。
 const LIQ_MIN=3e7;
 function avgTurnover(co){try{const bars=(quoteFor(co)?.bars||[]).slice(-21,-1).map(b=>b.v>0&&b.c>0?b.v*b.c:null).filter(Number.isFinite);return bars.length>=10?bars.reduce((a,b)=>a+b,0)/bars.length:null}catch{return null}}
 window.valuationThin=co=>{const a=avgTurnover(co);return !(a>=LIQ_MIN)};
 if(typeof sortRankingRows==='function'){const baseRows=sortRankingRows;sortRankingRows=function(rows,scope,defaultSort){const st=typeof rankingSortStates!=='undefined'?rankingSortStates.get(scope):null;if(st?.key!=='valuation')return baseRows(rows,scope,defaultSort);
  rows.sort(defaultSort);const mul=st.dir==='asc'?1:-1,meta=new Map(rows.map(r=>[r.co.yahoo,{v:rankingSortValue(r.co,'valuation',r),thin:valuationThin(r.co)}]));
  rows.sort((a,b)=>{const A=meta.get(a.co.yahoo),B=meta.get(b.co.yahoo),an=A.v==null,bn=B.v==null;if(an!==bn)return an?1:-1;if(an)return 0;if(A.thin!==B.thin)return A.thin?1:-1;return (A.v-B.v)*mul});return rows}}
 const baseCells=rankingCells;rankingCells=function(co){return baseCells(co)+cell(co)};
 const st=document.createElement('style');st.textContent=`
td.val-col{max-width:11em;min-width:0;overflow:hidden;font-size:12px}
td.val-col .vc-line{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
td.val-col small.vc-line{font-size:11px}td.val-col .vc-line small{font-size:10.5px;opacity:.7}
td.val-col .vc-muted{opacity:.55}
td.val-col b.vc-tag{font-size:10px;font-weight:700;padding:0 3px;border-radius:4px}
.vc-tag.v-low{color:#0f766e;background:rgba(15,118,110,.14)}.vc-tag.v-lowish{color:#3f8f7f;background:rgba(15,118,110,.08)}
.vc-tag.v-mid{color:var(--muted,#6b7a85);background:rgba(120,140,150,.14)}
.vc-tag.v-highish{color:#b45309;background:rgba(217,119,6,.10)}.vc-tag.v-high{color:#c2410c;background:rgba(194,65,12,.15)}`;document.head.append(st);
})();
