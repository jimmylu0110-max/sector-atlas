/* Three mobile destinations share the same live data and preserve their scroll positions. */
const mobileDestinations=[['ranking','排行榜'],['map','產業地圖'],['industry','產業']];
let mobileDestination='ranking',mobileMapShown=false,mobileLastStock=selectedCompany||momentumSourceSymbol;const mobileDestinationScroll=new Map();
const mobileNavigation=document.createElement('nav');mobileNavigation.className='mobile-function-nav';mobileNavigation.setAttribute('aria-label','主要功能');
mobileNavigation.innerHTML=mobileDestinations.map(([id,label])=>`<button type="button" data-mobile-destination="${id}" aria-pressed="${id===mobileDestination}">${label}</button>`).join('');document.body.append(mobileNavigation);
const mobileIndustryPicker=document.createElement('div');mobileIndustryPicker.className='mobile-industry-picker';
mobileIndustryPicker.innerHTML=`<label for="mobileIndustrySelect">選擇產業</label><select id="mobileIndustrySelect"><option value="">選擇板塊</option>${chain.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select>`;document.querySelector('#panel').before(mobileIndustryPicker);
function syncMobileIndustryPicker(){const select=mobileIndustryPicker.querySelector('select');if(select)select.value=active||''}
function setMobileDestination(destination,{restore=true}={}){
 if(!mobileDestinations.some(([id])=>id===destination))return;
 const mobile=matchMedia('(max-width:600px), (min-width:601px) and (max-width:1100px) and (orientation:portrait) and (pointer:coarse)').matches;
 if(mobile&&destination!==mobileDestination)mobileDestinationScroll.set(mobileDestination,window.scrollY);
 mobileDestination=destination;document.body.dataset.mobileDestination=destination;
 for(const b of mobileNavigation.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.mobileDestination===destination));
 syncMobileIndustryPicker();
 if(mobile)requestAnimationFrame(()=>{
  if(mobileDestination!==destination||!matchMedia('(max-width:600px), (min-width:601px) and (max-width:1100px) and (orientation:portrait) and (pointer:coarse)').matches)return;
  if(restore)window.scrollTo({top:mobileDestinationScroll.get(destination)||0,behavior:'instant'});
  if(destination==='map'){if(!mobileMapShown){mobileMapShown=true;fitIndustryMap()}else applyMapTransform();window.dispatchEvent(new Event('resize'))}
 });
}
mobileNavigation.addEventListener('click',e=>{const b=e.target.closest('[data-mobile-destination]');if(b){setMobileDestination(b.dataset.mobileDestination);if(b.dataset.mobileDestination==='industry'&&!active){active=chain[0]?.id||null;selectedCompany=null;renderAll()}}});
mobileIndustryPicker.addEventListener('change',e=>{if(!e.target.value)return;active=e.target.value;selectedCompany=null;momentumSourceSymbol=null;renderAll();syncMobileIndustryPicker();window.scrollTo({top:0,behavior:'instant'})});
// Stock selection still opens its industry/stock panel, rather than a hidden destination.
document.addEventListener('click',e=>{
 if(!matchMedia('(max-width:600px), (min-width:601px) and (max-width:1100px) and (orientation:portrait) and (pointer:coarse)').matches)return;
 if(e.target.closest('[data-company],#momentumBoard [data-momentum-stock],[data-jump]'))setMobileDestination('industry',{restore:false});
 if(e.target.closest('[data-close-panel]'))setMobileDestination('map');
},true);
const mobileNavigationRenderPanel=renderPanel;renderPanel=function(...args){const symbol=selectedCompany||momentumSourceSymbol;if(symbol&&symbol!==mobileLastStock&&matchMedia('(max-width:600px), (min-width:601px) and (max-width:1100px) and (orientation:portrait) and (pointer:coarse)').matches)setMobileDestination('industry',{restore:false});mobileLastStock=symbol;const result=mobileNavigationRenderPanel(...args);syncMobileIndustryPicker();return result};
setMobileDestination('ranking',{restore:false});
