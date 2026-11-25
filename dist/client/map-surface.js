/* The removed 3D control must not leave an invisible perspective surface active. */
const surfaceMapTransform=applyMapTransform;
applyMapTransform=function(){mapView.dataset.view='flat';surfaceMapTransform()};
let mapSurfaceFrame=0;
function ensureMapSurface(){
 if(mapSurfaceFrame)return;
 mapSurfaceFrame=requestAnimationFrame(()=>{
  mapSurfaceFrame=0;
  if(!mapView.clientWidth||!mapView.clientHeight)return;
  const expected=currentMapGroups().map(g=>g.id).sort().join('|');
  const actual=[...document.querySelectorAll('#cards [data-chain]')].map(n=>n.dataset.chain).sort().join('|');
  if(actual!==expected){stableMapKey='';drawMap()}
  applyMapLayout();applyMapTransform();drawLinks();
 });
}
applyMapTransform();
if(typeof ResizeObserver==='function')new ResizeObserver(ensureMapSurface).observe(mapView);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)ensureMapSurface()});
ensureMapSurface();

// Recover a lost card surface without resetting the camera or waiting for resize.
setInterval(()=>{if(!document.hidden&&mapView.clientWidth&&mapView.clientHeight)ensureMapSurface()},5000);
document.addEventListener('click',event=>{if(event.target.closest('[data-desktop-destination="map"],[data-mobile-destination="map"]'))ensureMapSurface()});
