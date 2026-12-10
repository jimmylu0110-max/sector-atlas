/* 排行榜「財報／營收」欄：這個月該公布的月營收、最新一季財報公布了沒，以及大致數字。
   月營收：公開資訊觀測站彙總表＋官方月營收（每 5 分鐘更新）；季報：公開資訊觀測站官方季報（每天 18:35、22:35 更新）。
   排序依月營收年增率。字數固定兩行、超出以「…」收尾，不會撐破格子。 */
(()=>{
 let mops=null,mopsAt=0;
 async function loadMops(){if(Date.now()-mopsAt<30*60e3)return;mopsAt=Date.now();try{const r=await fetch('/data/mops/latest.json',{cache:'no-cache'});if(r.ok){mops=await r.json();if(typeof renderMomentumBoard==='function')renderMomentumBoard()}}catch{}}
 setTimeout(loadMops,3000);setInterval(loadMops,30*60e3);
 const expectedMonth=()=>{const t=new Date(Date.now()+8*3600e3);return new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth(),0)).toISOString().slice(0,7)};
 function latestMonthly(co){const rows=typeof monthlyRevenueCache!=='undefined'?monthlyRevenueCache[co.symbol]:null;if(!Array.isArray(rows)||!rows.length)return null;return [...rows].filter(r=>r&&r.date).sort((a,b)=>a.date.localeCompare(b.date)).at(-1)}
 function latestQuarter(co){const q=mops?.rows?.[co.yahoo];if(!q)return null;const k=Object.keys(q).sort().at(-1);return k?{key:k,...q[k]}:null}
 const pct=v=>Number.isFinite(v)?`${v>=0?'+':''}${Math.abs(v)>=100?v.toFixed(0):v.toFixed(1)}%`:'—',cls=v=>Number.isFinite(v)?(v>=0?'positive':'negative'):'';
 const money=v=>!Number.isFinite(v)?'—':Math.abs(v)>=1?`${v>=100?v.toFixed(0):v.toFixed(1)}億`:`${(v*1e4).toFixed(0)}萬`;
 const md=d=>d?`${Number(d.slice(5,7))}/${Number(d.slice(8,10))}`:'';
 function cell(co){
  if(co.market!=='TW')return `<td class="report-status"><span class="rs-line rs-muted">海外個股不適用</span></td>`;
  const m=latestMonthly(co),exp=expectedMonth(),q=latestQuarter(co),mon=d=>Number(d.slice(5,7))+'月';
  const fresh=m&&m.date.slice(0,7)===exp;
  const line1=m?(fresh?`<b class="rs-new">新</b>${mon(m.date)} ${money(m.revenue??m.value)}${m.publishedAt?` <small class="rs-date">${md(m.publishedAt)}公布</small>`:''}`:`<b class="rs-wait">未出</b>${mon(exp+'-01')}營收`):`<span class="rs-muted">月營收 —</span>`;
  const line1b=m?(fresh?`年增 <span class="${cls(m.yoy)}">${pct(m.yoy)}</span>`:`${mon(m.date)} 年<span class="${cls(m.yoy)}">${pct(m.yoy)}</span>`):'';
  const line2=q?`Q${q.key.slice(-1)} EPS ${Number.isFinite(q.eps)?q.eps.toFixed(2):'—'}${/Q1$/.test(q.key)?'':' 累計'}${q.seen?` <small class="rs-date">${md(q.seen)}公布</small>`:''}`:'季報 —';
  const title=`${m?`${m.date.slice(0,7)} 月營收 ${money(m.revenue??m.value)}${m.publishedAt?`（${m.publishedAt} 公布）`:''}，年增 ${pct(m.yoy)}、月增 ${pct(m.mom)}`:'月營收未取得'}${fresh?'（本月已公布）':`（${exp} 營收尚未公布）`}；${q?`${q.key} 財報 EPS ${q.eps}${/Q1$/.test(q.key)?'':'（年初至該季累計）'}`:'季報未取得'}`;
  return `<td class="report-status" title="${esc(title)}"><span class="rs-line">${line1}</span>${line1b?`<small class="rs-line">${line1b}</small>`:''}<small class="rs-line">${line2}</small></td>`;
 }
 rankingColumns.push(['reportStatus','財報／營收']);
 // 欄位設定：預設顯示，放在加權總分後面（已存過設定的人也會自動加上，之後可在「欄位設定」隱藏）
 setTimeout(()=>{try{if(typeof rankDefaultOrder!=='undefined'&&!rankDefaultOrder.includes('reportStatus')){const i=rankDefaultOrder.indexOf('weightedTotal');rankDefaultOrder.splice(i>=0?i+1:rankDefaultOrder.length,0,'reportStatus')}if(typeof rankOptions!=='undefined'&&!rankOptions.order.includes('reportStatus')){const i=rankOptions.order.indexOf('weightedTotal');rankOptions.order.splice(i>=0?i+1:rankOptions.order.length,0,'reportStatus');try{const saved=JSON.parse(localStorage.getItem('atlas-ranking-fields-v1')||'null');if(saved?.hidden?.includes('reportStatus')&&!rankOptions.hidden.includes('reportStatus'))rankOptions.hidden.push('reportStatus');const so=saved?.order?.indexOf('reportStatus');if(so>=0){rankOptions.order=rankOptions.order.filter(k=>k!=='reportStatus');rankOptions.order.splice(Math.min(so,rankOptions.order.length),0,'reportStatus')}}catch{}if(typeof renderMomentumBoard==='function')renderMomentumBoard()}}catch{}},0);
 const baseSort=rankingSortValue;rankingSortValue=function(co,key,item={}){if(key==='reportStatus'){const m=latestMonthly(co);return m&&m.date.slice(0,7)===expectedMonth()&&Number.isFinite(m.yoy)?m.yoy:null}return baseSort(co,key,item)};
 const baseCells=rankingCells;rankingCells=function(co){return baseCells(co)+cell(co)};
 const st=document.createElement('style');st.textContent=`
td.report-status .rs-date{font-size:10px;opacity:.65;font-weight:400}
td.report-status{max-width:13em;min-width:0;overflow:hidden;font-size:12px}
td.report-status .rs-line{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
td.report-status small.rs-line{font-size:11px;opacity:.75}
td.report-status b.rs-new,td.report-status b.rs-wait{font-size:10px;font-weight:700;padding:0 3px;border-radius:4px;margin-right:3px}
td.report-status b.rs-new{color:#d6455d;background:rgba(214,69,93,.12)}td.report-status b.rs-wait{color:var(--muted,#7a8792);background:rgba(120,140,150,.15)}
td.report-status .rs-muted{opacity:.55}`;document.head.append(st);
})();
