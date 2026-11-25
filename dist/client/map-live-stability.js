/* Render links from the same visible card geometry, never hidden taxonomy nodes. */
let mapVisibleLinkSignature='';
drawLinks=function(){
 const map=document.getElementById('map'),svg=document.getElementById('links');if(!map?.clientWidth)return;
 const cards=new Map([...document.querySelectorAll('#cards [data-chain]')].map(el=>[el.dataset.chain,el]));
 const signature=JSON.stringify([map.clientWidth,active,[...cards].map(([id,el])=>[id,el.offsetLeft,el.offsetTop,el.offsetWidth,el.offsetHeight]),edges]);
 if(signature===mapVisibleLinkSignature&&svg.childElementCount)return;mapVisibleLinkSignature=signature;
 const height=Math.max(420,...[...cards.values()].map(el=>el.offsetTop+el.offsetHeight+28));
 map.style.height=height+'px';svg.style.height=height+'px';svg.style.overflow='hidden';svg.setAttribute('viewBox',`0 0 ${map.clientWidth} ${height}`);
 svg.innerHTML='<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10Z" fill="#6fcdb4"/></marker></defs>'+edges.filter(([a,b])=>cards.has(a)&&cards.has(b)).map(([a,b,label])=>{
  const s=cards.get(a),t=cards.get(b),same=Math.abs(s.offsetTop-t.offsetTop)<4,forward=s.offsetLeft<t.offsetLeft;
  const x1=s.offsetLeft+(same?(forward?s.offsetWidth:0):s.offsetWidth/2),x2=t.offsetLeft+(same?(forward?0:t.offsetWidth):t.offsetWidth/2),y1=s.offsetTop+(same?s.offsetHeight/2:s.offsetHeight),y2=t.offsetTop+(same?t.offsetHeight/2:0),hot=a===active||b===active;
  const d=same?`M${x1},${y1} L${x2},${y2}`:`M${x1},${y1} C${x1},${(y1+y2)/2} ${x2},${(y1+y2)/2} ${x2},${y2}`;
  return `<g data-map-edge="${esc(a)}:${esc(b)}" opacity="${hot?1:active?.08:.3}"><path d="${d}" stroke="${hot?'#79e4c3':'#506978'}" stroke-width="${hot?2:1}" fill="none" marker-end="url(#arrow)"/>${hot?`<text x="${(x1+x2)/2}" y="${(y1+y2)/2-5}" text-anchor="middle">${esc(label)}</text>`:''}</g>`;
 }).join('');
};
// Every sector is aggregated from the exact stock values shown in the leaderboard.
let unifiedMapFrame=null,unifiedMapEpoch=0;const unifiedMapCache=new Map();
function mapSavedScoreKey(group){return [market,group.id,mapSortState().key,visibleCompanies(group).map(c=>c.yahoo).sort().join(',')].join('|')}
atlasScore=function(group){
 if(unifiedMapFrame!==rankingBatchPublished||Date.now()-unifiedMapEpoch>30000){unifiedMapFrame=rankingBatchPublished;unifiedMapEpoch=Date.now();unifiedMapCache.clear()}
 const key=mapSavedScoreKey(group);if(unifiedMapCache.has(key))return unifiedMapCache.get(key);
 const companies=visibleCompanies(group),metric=mapSortState().key,ts=[],cs=[],values=[];let pn=0;
 const previous=rankingBatchPaint;rankingBatchPaint=true;
 try{for(const co of companies){try{const scores=rankingScores(co);if(finite(scores.tech))ts.push(scores.tech);if(finite(scores.chips))cs.push(scores.chips);if(finite(scores.combined))pn++;
 const activity=['currentVolume','currentTurnover'].includes(metric)?rankingTradingActivity(co):{};
 const value=rankingSortValue(co,metric,{...scores,currentVolume:activity.volume,currentTurnover:activity.turnover});if(finite(value))values.push(value);
 }catch{ /* One malformed observation does not hide the remaining sector. */ }}}finally{rankingBatchPaint=previous}
 const score={tech:ts.length?mean(ts):null,chips:cs.length?mean(cs):null,score:values.length?mean(values):null,n:companies.length,tn:ts.length,cn:cs.length,pn,coverage:values.length,complete:companies.length>0&&values.length===companies.length};
 // Do not substitute old aggregates when the displayed stock scores are missing.
 unifiedMapCache.set(key,score);return score;
};
const livePatchMapValues=patchMapValues;
patchMapValues=function(){livePatchMapValues();for(const card of document.querySelectorAll('#cards [data-chain]')){const group=chain.find(g=>g.id===card.dataset.chain);if(!group||group.foreignSector)continue;const s=atlasScore(group),meta=card.querySelector('.node-meta');if(meta&&s.cached)meta.textContent+=' · 上次計算 '+s.checkedAt.slice(0,10);card.title=`${group.name}；計分覆蓋 ${s.coverage}/${s.n} 檔${s.cached?'；上次計算 '+s.checkedAt:'；依已取得資料計算'}`}};
let mapLiveFrame=rankingBatchPublished;
function publishMapScores(){
 if(document.hidden)return;
 mapScoreCache.clear();mapScoreFrame=rankingBatchPublished;unifiedMapCache.clear();unifiedMapFrame=rankingBatchPublished;unifiedMapEpoch=Date.now();
 // Warm every sector, including sectors the visitor has not opened yet.
 for(const group of currentMapGroups())if(!group.external&&!group.foreignSector)atlasScore(group);
 patchMapValues();
 
}
setInterval(()=>{if(mapLiveFrame!==rankingBatchPublished){mapLiveFrame=rankingBatchPublished;publishMapScores()}},1000);
// Live data can refresh card text while the user pans; keep cards and camera intact.
setInterval(()=>{if(!document.hidden&&!rankingBatchRunning)publishMapScores()},30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){publishMapScores();drawLinks()}});
drawLinks();patchMapValues();
