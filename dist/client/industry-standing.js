/* 產業分統一計算：產業地圖與產業排行共用同一份「全產業名次表」，分數、名次、檔數一致。
   產業分＝成員個股分數（與個股排行同一欄位）的穩健平均：
   1. 成員 6 檔以上時去掉最高、最低各 1 檔，避免單一飆股或地雷股拉偏；
   2. 成員少時往全市場平均拉回一些（相當於多加 2 檔「市場平均」），樣本少的產業不會因為運氣排到最前面；
   3. 有分數的成員要達 3 檔且至少 80% 才列入名次，其餘標示「資料不足」排在最後。 */
(()=>{
 const SCORE_KEYS=['tech','chips','combined','weightedTotal','continuity'],SHRINK=2,TRIM_FROM=6;
 let sectorMetric='combined';try{const m=localStorage.getItem('atlas-sector-metric-v1');if(m==='weightedTotal')sectorMetric=m}catch{}
 const inSector=()=>typeof momentumMode!=='undefined'&&momentumMode==='sector';
 const rawKey=()=>inSector()?(typeof sectorRankSort!=='undefined'&&sectorRankSort.key==='wscore'?'weightedTotal':'combined'):(typeof mapSortState==='function'?mapSortState().key:'combined');
 const metricKey=()=>{const k=rawKey();return SCORE_KEYS.includes(k)?k:'combined'};
 window.setSectorMetric=m=>{sectorMetric=m==='weightedTotal'?'weightedTotal':'combined';try{localStorage.setItem('atlas-sector-metric-v1',sectorMetric)}catch{}caches.clear();if(typeof paintSectorRanking==='function')paintSectorRanking();if(typeof patchMapValues==='function')try{patchMapValues()}catch{}};
 const metricLabel=k=>({tech:'技術評分',chips:'籌碼評分',combined:'綜合評分',weightedTotal:'加權總分',continuity:'連續性'})[k]||'綜合評分';
 const memberValue=(co,key)=>{try{const s=rankingScores(co);return rankingSortValue(co,key,s)}catch{return null}};
 const caches=new Map();let cache=null;
 function eligibleGroups(){return chain.filter(g=>!g.external&&!g.foreignSector&&!g.referenceSegment)}
 function compute(forceKey){
  const key=forceKey||metricKey(),frame=typeof rankingBatchPublished!=='undefined'?rankingBatchPublished:null;
  cache=caches.get(key)||null;if(cache&&cache.frame===frame&&cache.market===market&&Date.now()-cache.at<30000)return cache;
  const prev=typeof rankingBatchPaint!=='undefined'?rankingBatchPaint:null;try{rankingBatchPaint=true}catch{}
  const stockVal=new Map(),get=co=>{if(!stockVal.has(co.yahoo))stockVal.set(co.yahoo,memberValue(co,key));return stockVal.get(co.yahoo)};
  const groups=eligibleGroups(),rows=[];
  try{for(const g of groups){const members=visibleCompanies(g);if(!members.length)continue;const vals=[],ts=[],cs=[];
   for(const co of members){const v=get(co);if(finite(v))vals.push(v);try{const s=rankingScores(co);if(finite(s.tech))ts.push(s.tech);if(finite(s.chips))cs.push(s.chips)}catch{}}
   rows.push({g,members,vals,n:members.length,coverage:vals.length,tech:ts.length?mean(ts):null,chips:cs.length?mean(cs):null})}}
  finally{try{rankingBatchPaint=prev}catch{}}
  const all=[...stockVal.values()].filter(finite),marketMean=all.length?mean(all):null;
  for(const r of rows){
   const v=r.vals.slice().sort((a,b)=>a-b),trimmed=v.length>=TRIM_FROM?v.slice(1,-1):v,raw=trimmed.length?mean(trimmed):null;
   r.raw=v.length?mean(v):null;
   r.score=finite(raw)&&finite(marketMean)?(raw*trimmed.length+marketMean*SHRINK)/(trimmed.length+SHRINK):raw;
   r.complete=r.coverage===r.n;r.ranked=r.coverage>=3&&r.coverage>=r.n*.8&&finite(r.score);
  }
  const ranked=rows.filter(r=>r.ranked).sort((a,b)=>b.score-a.score||a.g.id.localeCompare(b.g.id));
  let prior=null,rank=0;ranked.forEach((r,i)=>{const s=Math.round(r.score*10);if(s!==prior)rank=i+1;prior=s;r.rank=rank});
  cache={key,frame,market,at:Date.now(),rows,byId:new Map(rows.map(r=>[r.g.id,r])),total:ranked.length,marketMean};caches.set(key,cache);return cache;
 }
 window.industryStandings=compute;
 const scoreOf=g=>{const r=compute().byId.get(g.id);return r?{tech:r.tech,chips:r.chips,score:r.score,raw:r.raw,n:r.n,tn:null,cn:null,pn:r.coverage,coverage:r.coverage,complete:r.complete,ranked:r.ranked,rank:r.rank}:null};
 // 地圖：分數與名次都來自同一張表；名次顯示「全產業第幾名」，和產業排行一樣
 const baseAtlas=atlasScore;
 atlasScore=function(group){const k=rawKey();if(!SCORE_KEYS.includes(k)||!group||group.foreignSector)return baseAtlas(group);return scoreOf(group)||baseAtlas(group)};
 if(typeof scoreRanking==='function'){const baseRanking=scoreRanking;scoreRanking=function(){const k=rawKey();if(!SCORE_KEYS.includes(k))return baseRanking();const st=compute(),ids=new Set(currentMapGroups().map(g=>g.id));return st.rows.filter(r=>r.ranked&&ids.has(r.g.id)).sort((a,b)=>a.rank-b.rank).map(r=>({c:r.g,...scoreOf(r.g),rank:r.rank}))}}
 if(typeof mapRankBadge==='function'){const baseBadge=mapRankBadge;mapRankBadge=function(entry){if(!entry||!SCORE_KEYS.includes(rawKey()))return baseBadge(entry);return `${entry.rank===1?'🏆 ':entry.rank===2?'🥈 ':entry.rank===3?'🥉 ':''}全產業第 ${entry.rank} 名`}}
 if(typeof mapSortLabel==='function'){const baseLabel=mapSortLabel;mapSortLabel=function(){return inSector()?metricLabel(metricKey()):baseLabel()}}
 // 產業排行：同一張表
 if(typeof sectorRankRows==='function'){
  const baseRows=sectorRankRows;
  sectorRankRows=function(){const st=compute('combined'),wt=compute('weightedTotal'),extra=new Map(baseRows().map(r=>[r.g.id,r]));
   return st.rows.filter(r=>r.n>=(sectorRankMin3?3:1)&&(!sectorRankOnlyFine||!/^official-/.test(r.g.id))).map(r=>{const e=extra.get(r.g.id)||{};const t=window.sectorTrendInfo?.(r.g.id);return {...e,g:r.g,n:r.n,s:{complete:r.ranked,score:r.score},score:r.ranked?r.score:null,wscore:(()=>{const w=wt.byId.get(r.g.id);return w&&w.ranked?w.score:null})(),wrank:wt.byId.get(r.g.id)?.rank,rank:r.rank,trend:t&&finite(t.d5)?t.d5:null}})};
  const baseMarkup=sectorRankMarkup;
  sectorRankMarkup=function(){const label=metricLabel(metricKey()).replace('評分','分');return baseMarkup().replace(/<small>部分<\/small>/g,'<small>資料不足</small>').replace(/<p class="sr-note">[\s\S]*?<\/p>/,`<p class="sr-note">「動能分」＝成員個股綜合評分、「含基本面」＝成員個股加權總分（含財務與產業景氣），兩者都是穩健平均（6 檔以上去掉最高最低各 1 檔；檔數少的產業往市場平均 ${finite(compute().marketMean)?decimal(compute().marketMean,1):'—'} 拉回一些），和產業地圖相同（地圖跟著你目前排序的那一欄）；顏色與個股排行相同：70 以上紅、40–70 橘、40 以下綠。名次（#）依你排序的分數欄。有分數成員不到 3 檔或不到八成者標「資料不足」。「趨勢」看產業分（收盤綜合評分）的變化：升溫＝5 日上升 3 分以上；強勢延續＝連續 5 天以上在前 10 名；高檔轉弱＝前 15 名但 5 日下滑 3 分以上；降溫＝5 日下滑 3 分以上；「↑7/10」＝成員中 5 日分數上升的檔數。今日／5日／20日漲跌與量比取成員中位數。</p>`)};
 }

 /* ── 產業趨勢狀態：伺服器算好的每日收盤產業分與名次 ── */
 let hist=null,histAt=0,histLoading=false;
 function loadHistory(){if(histLoading||(hist&&Date.now()-histAt<30*60e3))return;if(typeof market!=='undefined'&&market!=='TW')return;histLoading=true;
  const groups={};for(const g of eligibleGroups()){const m=visibleCompanies(g).map(c=>c.yahoo).filter(y=>/\.TWO?$/.test(y));if(m.length)groups[g.id]=m}
  fetch('/api/industry-history',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({groups})}).then(r=>r.json()).then(d=>{if(d.status==='ok'){hist=d;histAt=Date.now();trendCache.clear();if(inSector()&&typeof paintSectorRanking==='function')paintSectorRanking();if(typeof scheduleMapRankingStrip==='function')scheduleMapRankingStrip()}}).catch(()=>{}).finally(()=>{histLoading=false})}
 const trendCache=new Map();let medCache=null;
 /* 全部產業 5 日分數變化的中位數＝「大盤」。升溫／降溫改看跟大盤比，不看絕對值：大盤一起漲時，原本九成產業都會被標成升溫。 */
 function d5Of(h){const s=h?.s||[];let last=s.length-1;while(last>=0&&s[last]===null)last--;if(last<0)return null;let j=last-5;while(j>=0&&s[j]===null)j--;return j>=0?s[last]-s[j]:null}
 function marketD5(){if(medCache&&medCache.h===hist)return medCache.v;const v=Object.values(hist.groups||{}).map(d5Of).filter(x=>Number.isFinite(x)).sort((a,b)=>a-b);const m=v.length?v[Math.floor(v.length/2)]:0;medCache={h:hist,v:m};return m}
 window.sectorTrendInfo=function(id){loadHistory();if(!hist)return null;if(trendCache.has(id))return trendCache.get(id);const h=hist.groups[id];if(!h){trendCache.set(id,null);return null}
  const s=h.s,r=h.r,L=s.length-1;let last=L;while(last>=0&&s[last]===null)last--;if(last<0){trendCache.set(id,null);return null}
  const back=i=>{let j=i;while(j>=0&&s[j]===null)j--;return j},p5=back(last-5),d5=p5>=0?s[last]-s[p5]:null;
  let streak=0;for(let i=last;i>=0&&r[i]!==null&&r[i]<=10;i--)streak++;
  const rank=r[last],med=marketD5(),rel=d5!==null?d5-med:null;
  let rb=last-5;while(rb>=0&&r[rb]===null)rb--;const rankPrev=rb>=0?r[rb]:null,move=rank!==null&&rankPrev!==null?rankPrev-rank:null;
  const breadth=h.up&&h.up[1]?h.up[0]/h.up[1]:null;let state='flat',label=d5!==null&&Math.abs(d5)>=3?'隨大盤':'持平';
  // 強勢延續：連 5 天以上在前 10 名，且沒有明顯落後大盤
  if(rank!==null&&rank<=10&&streak>=5&&!(rel<=-3)){state='strong';label=`強勢延續・前10 連${streak}天`}
  // 升溫：5 日分數比大盤多漲 3 分以上，名次進步 5 名以上，且六成以上成員分數上升
  else if(rel!==null&&rel>=3&&move!==null&&move>=5&&(breadth===null||breadth>=0.6)){state='warm';label='升溫'}
  // 降溫：比大盤少 3 分以上，名次退步 5 名以上；原本在前 15 名的叫「高檔轉弱」
  else if(rel!==null&&rel<=-3&&move!==null&&move<=-5){if(rank!==null&&rank<=15){state='fade';label='高檔轉弱'}else{state='cool';label='降溫'}}
  const info={state,label,d5,rel,med,breadth,streak,rank,rankPrev,move,prevDate:rb>=0?hist.dates[rb]:null,spark:s.slice(Math.max(0,last-19),last+1),dates:hist.dates.slice(Math.max(0,last-19),last+1),up:h.up,date:hist.dates[last]};trendCache.set(id,info);return info};
 window.sectorTrendHtml=function(id){const t=window.sectorTrendInfo(id);if(!t)return '<span class="sr-trend-empty">—</span>';
  const v=t.spark.filter(finite),lo=Math.min(...v),hi=Math.max(...v),span=Math.max(1,hi-lo),pts=t.spark.map((x,i)=>finite(x)?`${(i/(Math.max(1,t.spark.length-1))*56).toFixed(1)},${(14-(x-lo)/span*12).toFixed(1)}`:null).filter(Boolean).join(' ');
  const sg=v=>finite(v)?(v>0?'+':'')+decimal(v,1):'—';
  const tip=`${t.date} 收盤｜產業分 5 日 ${sg(t.d5)}（所有產業中位數 ${sg(t.med)}，相對 ${sg(t.rel)}）｜名次 ${t.rank??'—'}${finite(t.move)&&t.move?`（5 日${t.move>0?'進步':'退步'} ${Math.abs(t.move)} 名）`:''}${t.up?`｜成員 5 日分數上升 ${t.up[0]}/${t.up[1]} 檔`:''}｜升溫＝比大盤多 3 分、名次進步 5 名、六成成員上升`;
  return `<span class="sr-trend" data-trend="${t.state}" title="${esc(tip)}"><b>${esc(t.label)}</b><svg viewBox="0 0 56 16" aria-hidden="true"><polyline points="${pts}"/></svg><small>${finite(t.rel)?'相對'+(t.rel>0?'+':'')+decimal(t.rel,1):''}${t.up?` ↑${t.up[0]}/${t.up[1]}`:''}</small></span>`};
 /* 名次變化：收盤綜合產業分的名次，和 5 個交易日前比（↑ 進步、↓ 退步），不看盤中跳動 */
 window.sectorRankMoveHtml=function(id){const t=window.sectorTrendInfo(id);if(!t||!finite(t.move)||t.move===0)return '';
  const md=d=>d?d.slice(5).replace('-','/'):'';
  return `<i class="rk-move ${t.move>0?'up':'down'}" title="${esc(`收盤名次：${md(t.prevDate)} 第${t.rankPrev} → ${md(t.date)} 第${t.rank}（${t.move>0?'上升':'下降'} ${Math.abs(t.move)} 名）`)}">${t.move>0?'↑':'↓'}${Math.abs(t.move)}</i>`};
 const st=document.createElement('style');st.textContent='.rk-move{font-style:normal;font-size:.72em;font-weight:700;margin-left:3px;white-space:nowrap}.rk-move.up{color:var(--rise,#e5484d)}.rk-move.down{color:var(--fall,#2f9e5b)}.sr-rank .rk-move{display:block;margin:0;line-height:1.1}';document.head.appendChild(st);
 setTimeout(loadHistory,4000);
})();