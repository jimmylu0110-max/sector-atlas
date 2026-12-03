/* 產業分統一計算：產業地圖與產業排行共用同一份「全產業名次表」，分數、名次、檔數一致。
   產業分＝成員個股分數（與個股排行同一欄位）的穩健平均：
   1. 成員 6 檔以上時去掉最高、最低各 1 檔，避免單一飆股或地雷股拉偏；
   2. 成員少時往全市場平均拉回一些（相當於多加 2 檔「市場平均」），樣本少的產業不會因為運氣排到最前面；
   3. 有分數的成員要達 3 檔且至少 80% 才列入名次，其餘標示「資料不足」排在最後。 */
(()=>{
 const SCORE_KEYS=['tech','chips','combined','weightedTotal','continuity'],SHRINK=2,TRIM_FROM=6;
 const metricKey=()=>{const k=typeof mapSortState==='function'?mapSortState().key:'combined';return SCORE_KEYS.includes(k)?k:'combined'};
 const metricLabel=k=>({tech:'技術評分',chips:'籌碼評分',combined:'綜合評分',weightedTotal:'自訂加權',continuity:'連續性'})[k]||'綜合評分';
 const memberValue=(co,key)=>{try{const s=rankingScores(co);return rankingSortValue(co,key,s)}catch{return null}};
 let cache=null;
 function eligibleGroups(){return chain.filter(g=>!g.external&&!g.foreignSector&&!g.referenceSegment)}
 function compute(){
  const key=metricKey(),frame=typeof rankingBatchPublished!=='undefined'?rankingBatchPublished:null;
  if(cache&&cache.key===key&&cache.frame===frame&&cache.market===market&&Date.now()-cache.at<30000)return cache;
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
  cache={key,frame,market,at:Date.now(),rows,byId:new Map(rows.map(r=>[r.g.id,r])),total:ranked.length,marketMean};return cache;
 }
 window.industryStandings=compute;
 const scoreOf=g=>{const r=compute().byId.get(g.id);return r?{tech:r.tech,chips:r.chips,score:r.score,raw:r.raw,n:r.n,tn:null,cn:null,pn:r.coverage,coverage:r.coverage,complete:r.complete,ranked:r.ranked,rank:r.rank}:null};
 // 地圖：分數與名次都來自同一張表；名次顯示「全產業第幾名」，和產業排行一樣
 const baseAtlas=atlasScore;
 atlasScore=function(group){const k=typeof mapSortState==='function'?mapSortState().key:'combined';if(!SCORE_KEYS.includes(k)||!group||group.foreignSector)return baseAtlas(group);return scoreOf(group)||baseAtlas(group)};
 if(typeof scoreRanking==='function'){const baseRanking=scoreRanking;scoreRanking=function(){const k=mapSortState().key;if(!SCORE_KEYS.includes(k))return baseRanking();const st=compute(),ids=new Set(currentMapGroups().map(g=>g.id));return st.rows.filter(r=>r.ranked&&ids.has(r.g.id)).sort((a,b)=>a.rank-b.rank).map(r=>({c:r.g,...scoreOf(r.g),rank:r.rank}))}}
 if(typeof mapRankBadge==='function'){const baseBadge=mapRankBadge;mapRankBadge=function(entry){if(!entry||!SCORE_KEYS.includes(mapSortState().key))return baseBadge(entry);return `${entry.rank===1?'🏆 ':entry.rank===2?'🥈 ':entry.rank===3?'🥉 ':''}全產業第 ${entry.rank} 名`}}
 // 產業排行：同一張表
 if(typeof sectorRankRows==='function'){
  const baseRows=sectorRankRows;
  sectorRankRows=function(){const st=compute(),extra=new Map(baseRows().map(r=>[r.g.id,r]));
   return st.rows.filter(r=>r.n>=(sectorRankMin3?3:1)&&(!sectorRankOnlyFine||!/^official-/.test(r.g.id))).map(r=>{const e=extra.get(r.g.id)||{};return {...e,g:r.g,n:r.n,s:{complete:r.ranked,score:r.score},score:r.ranked?r.score:null,rank:r.rank}})};
  const baseMarkup=sectorRankMarkup;
  sectorRankMarkup=function(){const label=metricLabel(metricKey()).replace('評分','分');return baseMarkup().replace(/>(綜合|技術|籌碼)分( [▲▼])?</,(m,_a,arrow)=>`>${label}${arrow||''}<`).replace(/<small>部分<\/small>/g,'<small>資料不足</small>').replace(/<p class="sr-note">[\s\S]*?<\/p>/,`<p class="sr-note">產業分＝成員個股「${metricLabel(metricKey())}」的穩健平均（6 檔以上去掉最高最低各 1 檔；檔數少的產業往市場平均 ${finite(compute().marketMean)?decimal(compute().marketMean,1):'—'} 拉回一些），和產業地圖完全相同，名次也是同一張「全產業」名次表。有分數成員不到 3 檔或不到八成者標「資料不足」。今日／5日／20日漲跌與量比取成員中位數。</p>`)};
 }
})();
