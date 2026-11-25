/* A focused map keeps its camera and selection; only Exit changes the page. */
let savedMapCamera=null,mapFocusFrame=0;
// Anchor the rendered point beneath the cursor. Uniform scaling about the map's
// transform origin plus this translation also preserves the point in perspective.
function zoomMapAtPointer(clientX,clientY,delta){
 const map=document.getElementById('map'),rect=mapView.getBoundingClientRect();
 const next=Math.max(.12,Math.min(2.2,mapZoom*Math.exp(-delta*.001)));
 if(next===mapZoom)return;
 const ratio=next/mapZoom;
 const originX=rect.left+mapView.clientLeft+map.offsetLeft-mapView.scrollLeft+map.offsetWidth/2;
 const originY=rect.top+mapView.clientTop+map.offsetTop-mapView.scrollTop;
 mapPanX=ratio*mapPanX+(1-ratio)*(clientX-originX);
 mapPanY=ratio*mapPanY+(1-ratio)*(clientY-originY);
 mapZoom=next;rememberMapZoom();applyMapTransform();
}
// Capture supersedes the legacy centre-based wheel listener, once per event.
mapView.addEventListener('wheel',e=>{
 if(e.target.closest('.map-tools,.map-focus-selection'))return;
 e.preventDefault();e.stopImmediatePropagation();
 const unit=e.deltaMode===1?16:e.deltaMode===2?mapView.clientHeight:1;
 zoomMapAtPointer(e.clientX,e.clientY,e.deltaY*unit);
},{capture:true,passive:false});
const stableFitIndustryMap=fitIndustryMap;fitIndustryMap=function(...args){stableFitIndustryMap(...args);const map=document.getElementById('map');mapPanX=Math.min(0,(mapView.clientWidth-map.clientWidth)/2);applyMapTransform()};
function resetMapGesture(){
 if(mousePan)finishMousePan({pointerId:mousePan.id});
 for(const id of mapPointers.keys())try{if(mapView.hasPointerCapture(id))mapView.releasePointerCapture(id)}catch{}
 mapPointers.clear();panStart=null;pinchDistance=0;sectorDown=null;sectorTap=null;
 mapView.classList.remove('mouse-panning');
}
const focusSelection=document.createElement('div');focusSelection.className='map-focus-selection';focusSelection.hidden=true;mapView.append(focusSelection);
function updateFocusSelection(){const g=chain.find(g=>g.id===active);focusSelection.hidden=!mapFocus||!g;if(g)focusSelection.innerHTML=`<strong>${esc(g.name)}</strong><button type="button" data-focus-detail="${esc(g.id)}">查看細節</button>`}
focusSelection.addEventListener('pointerdown',e=>e.stopPropagation());
focusSelection.addEventListener('click',e=>{const b=e.target.closest('[data-focus-detail]');if(b){e.stopPropagation();openSectorDetail(b.dataset.focusDetail)}});
const mapSelectionBase=chooseChain;chooseChain=function(id){
 if(!mapFocus)return mapSelectionBase(id);
 if(!chain.some(g=>g.id===id))return;
 ++industrySelectionEpoch;active=id;selectedCompany=null;momentumSourceSymbol=null;
 syncMomentumSelection();drawLinks();updateFocusSelection();
};
toggleMapFocus=function(force=!mapFocus){
 const next=!!force;if(next===mapFocus)return;
 resetMapGesture();cancelAnimationFrame(mapFocusFrame);
 if(next)savedMapCamera={zoom:mapZoom,x:mapPanX,y:mapPanY};
 mapFocus=next;document.body.classList.toggle('map-focus',next);
 const button=document.getElementById('mapFocus');button.textContent=next?'退出':'全螢幕';button.setAttribute('aria-label',next?'離開全螢幕產業地圖':'全螢幕顯示產業地圖');button.setAttribute('aria-expanded',String(next));
 applyMapLayout();updateFocusSelection();
 mapFocusFrame=requestAnimationFrame(()=>{mapFocusFrame=0;if(mapFocus){fitIndustryMap()}else{if(savedMapCamera){mapZoom=savedMapCamera.zoom;mapPanX=savedMapCamera.x;mapPanY=savedMapCamera.y}applyMapTransform();renderPanel({userAction:false})}});
};
window.addEventListener('resize',()=>{if(!mapFocus)return;cancelAnimationFrame(mapFocusFrame);mapFocusFrame=requestAnimationFrame(()=>{mapFocusFrame=0;if(mapFocus){resetMapGesture();applyMapLayout();fitIndustryMap()}})});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&sectorDialog.open)e.stopImmediatePropagation()},true);
// Hidden tabs have zero geometry. Reconcile only visible container sizes and
// preserve the user's zoom and map centre when a split pane or device changes.
let mapGeometryFrame=0,lastVisibleMapGeometry=null;
function reconcileMapGeometry(){
 mapGeometryFrame=0;const map=document.getElementById('map'),width=mapView.clientWidth,height=mapView.clientHeight;if(!map||width<=0||height<=0)return;
 const before=lastVisibleMapGeometry;
 if(before&&before.width===width&&before.height===height&&before.mapWidth===map.clientWidth)return;
 applyMapLayout();const mapWidth=map.clientWidth;
 if(!before){applyMapTransform()}else if(!mapFocus){mapPanX+=(width-before.width-mapWidth+before.mapWidth)/2;applyMapTransform()}
 lastVisibleMapGeometry={width,height,mapWidth};drawLinks();
}
function scheduleMapGeometry(){if(!mapGeometryFrame)mapGeometryFrame=requestAnimationFrame(reconcileMapGeometry)}
if(typeof ResizeObserver==='function'){const mapGeometryObserver=new ResizeObserver(scheduleMapGeometry);mapGeometryObserver.observe(mapView)}
window.addEventListener('resize',scheduleMapGeometry);document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleMapGeometry()});scheduleMapGeometry();
