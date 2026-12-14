/* One score source for the map and its horizontal sector navigator. */
const mapRankingStrip=document.createElement('nav');mapRankingStrip.className='map-ranking-strip';mapRankingStrip.setAttribute('aria-label','全部板塊分數排行');mapView.before(mapRankingStrip);
let mapRankingFrame=0;
let mapRankDrag=null,mapRankSuppressClickUntil=0;
mapRankingStrip.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='mouse'||e.button!==0)return;
 mapRankSuppressClickUntil=0;
 mapRankDrag={id:e.pointerId,x:e.clientX,scroll:mapRankingStrip.scrollLeft,moved:false};
});
window.addEventListener('pointermove',e=>{
 const drag=mapRankDrag;if(!drag||drag.id!==e.pointerId)return;
 const dx=e.clientX-drag.x;
 if(!drag.moved&&Math.abs(dx)<5)return;
 if(!drag.moved){drag.moved=true;mapRankingStrip.classList.add('is-dragging');mapRankingStrip.setPointerCapture?.(e.pointerId)}
 e.preventDefault();mapRankingStrip.scrollLeft=drag.scroll-dx;
},{passive:false});
function finishMapRankDrag(e){
 const drag=mapRankDrag;if(!drag||(e?.pointerId!=null&&drag.id!==e.pointerId))return;
 mapRankDrag=null;mapRankingStrip.classList.remove('is-dragging');
 if(drag.moved)mapRankSuppressClickUntil=Date.now()+400;
 if(mapRankingStrip.hasPointerCapture?.(drag.id))mapRankingStrip.releasePointerCapture(drag.id);
 scheduleMapRankingStrip();
}
window.addEventListener('pointerup',finishMapRankDrag);
window.addEventListener('pointercancel',finishMapRankDrag);
window.addEventListener('blur',()=>finishMapRankDrag());
mapRankingStrip.addEventListener('lostpointercapture',finishMapRankDrag);
mapRankingStrip.addEventListener('dragstart',e=>e.preventDefault());
mapRankingStrip.addEventListener('click',e=>{
 if(e.detail!==0&&Date.now()<mapRankSuppressClickUntil){e.preventDefault();e.stopImmediatePropagation()}
},true);
function renderMapRankingStrip(){
 if(mapRankDrag)return;
 const rows=chain.filter(g=>!g.external&&!g.referenceSegment&&parseCompanies(g).length).map(g=>({g,...atlasScore(g)})).sort((a,b)=>(finite(b.score)?b.score:-Infinity)-(finite(a.score)?a.score:-Infinity)||a.g.id.localeCompare(b.g.id));
 const label=scoreMode==='technical'?'技術':scoreMode==='chips'?'籌碼':'綜合';
 const html=`<b>${label}排行</b>`+rows.map((r,i)=>`<button type="button" data-map-rank="${esc(r.g.id)}" data-score-tier="${scoreTier(r.score)}" aria-pressed="${active===r.g.id}" title="${esc(r.g.name)}；${r.coverage??0}/${r.n}檔已計分${r.complete?'':'；部分資料，暫列'}"><span>${finite(r.score)?i+1:'—'} ${esc(r.g.name)}${typeof sectorRankMoveHtml==='function'?sectorRankMoveHtml(r.g.id):''}</span><strong>${finite(r.score)?decimal(r.score,1):'—'}</strong>${r.complete?'':'<small>部分</small>'}</button>`).join('');
 if(mapRankingStrip.innerHTML!==html)mapRankingStrip.innerHTML=html;
}
function scheduleMapRankingStrip(){if(mapRankingFrame)return;mapRankingFrame=requestAnimationFrame(()=>{mapRankingFrame=0;renderMapRankingStrip()})}
const rankingStripDraw=drawMap;drawMap=function(...args){const r=rankingStripDraw(...args);scheduleMapRankingStrip();return r};
mapRankingStrip.addEventListener('click',e=>{const b=e.target.closest('[data-map-rank]');if(!b)return;const id=b.dataset.mapRank;chooseChain(id);drawMap();renderPanel({userAction:true});requestAnimationFrame(()=>{const card=[...document.querySelectorAll('#cards [data-chain]')].find(n=>n.dataset.chain===id);if(card){const rect=card.getBoundingClientRect(),view=mapView.getBoundingClientRect();mapPanX+=(view.left+view.width/2)-(rect.left+rect.width/2);mapPanY+=(view.top+view.height/2)-(rect.top+rect.height/2);applyMapTransform();card.classList.add('map-rank-selected');}renderMapRankingStrip()})});
setInterval(()=>{if(!document.hidden)scheduleMapRankingStrip()},30000);
renderMapRankingStrip();
