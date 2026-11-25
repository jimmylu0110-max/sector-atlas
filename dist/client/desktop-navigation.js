/* Desktop left pane destinations, independent of the right stock panel. */
(()=>{
 const workspace=document.querySelector('.workspace');if(!workspace)return;
 const mobile=matchMedia('(max-width:600px), (min-width:601px) and (max-width:1100px) and (orientation:portrait) and (pointer:coarse)');
 const nav=document.createElement('nav');nav.className='desktop-function-nav';nav.setAttribute('aria-label','左側功能');
 nav.innerHTML='<button type="button" data-desktop-destination="ranking">排行榜</button><button type="button" data-desktop-destination="map">產業地圖</button>';document.body.append(nav);
 let destination='ranking',mapShown=false;const positions={ranking:0,map:0};
 function sync(){
  document.body.toggleAttribute('data-desktop-navigation',!mobile.matches);
  document.body.dataset.desktopDestination=destination;
  const rect=workspace.getBoundingClientRect();nav.style.left=rect.left+'px';nav.style.width=rect.width+'px';
  for(const button of nav.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.desktopDestination===destination));
 }
 nav.addEventListener('click',e=>{
  const button=e.target.closest('[data-desktop-destination]');if(!button||mobile.matches)return;
  const next=button.dataset.desktopDestination;if(next===destination)return;
  positions[destination]=window.scrollY;destination=next;sync();
  requestAnimationFrame(()=>{
   if(destination==='map'){if(!mapShown){mapShown=true;fitIndustryMap()}else applyMapTransform();drawLinks()}
   window.scrollTo({top:positions[destination],behavior:'instant'});
  });
 });
 new ResizeObserver(sync).observe(workspace);mobile.addEventListener('change',sync);window.addEventListener('resize',sync);sync();
})();
