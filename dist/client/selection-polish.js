/* Stable identity rail, explicit map coverage, and source-backed company products. */
function alignRankingIdentity(){
 for(const cell of document.querySelectorAll('.momentum-table tbody tr>td:first-child')){
  if(cell.querySelector('.rank-identity-layout'))continue;
  const company=cell.querySelector('[data-company]');if(!company)continue;
  const symbol=company.dataset.company,box=document.createElement('div');box.className='rank-identity-layout';
  while(cell.firstChild)box.append(cell.firstChild);cell.append(box);
  if(!box.querySelector('[data-watch-toggle]')){const star=document.createElement('button');star.className='momentum-star';star.dataset.watchToggle=symbol;box.append(star)}
 }
 for(const star of document.querySelectorAll('.rank-identity-layout [data-watch-toggle]')){const watched=isWatched(star.dataset.watchToggle);const label=watched?'★':'☆';if(star.textContent!==label)star.textContent=label;star.setAttribute('aria-label',(watched?'移出':'加入')+'自選股');star.setAttribute('aria-pressed',String(watched))}
}
const coverageNotice=document.createElement('p');coverageNotice.className='map-coverage-notice';coverageNotice.hidden=true;document.querySelector('#viewport').before(coverageNotice);
const coverageSelection=selectMomentumIndustry;
selectMomentumIndustry=function(co){
 const group=co&&chain.find(g=>g.id===co.groupId),mapped=!!group&&!group.referenceSegment&&industryFamilies.some(f=>f[2].includes(group.id));
 coverageNotice.hidden=mapped;coverageNotice.textContent=mapped?'':`${co?.name||'此個股'}：產業地圖還未收錄`;
 if(!group){momentumSourceSymbol=co?.yahoo||null;active=null;syncMomentumSelection();coverageNotice.scrollIntoView({block:'center',behavior:'instant'});return}
 return coverageSelection(co);
};
const businessCache=new Map(),businessPending=new Set(),businessRetry=new Map();
async function fillBusiness(root){
 const symbol=root.dataset.productCompany,target=root.querySelector('[data-business-description]');if(!target)return;
 let data=businessCache.get(symbol);
 if(!data&&(businessPending.has(symbol)||(businessRetry.get(symbol)||0)>Date.now()))return;
 if(!data){businessPending.add(symbol);businessRetry.set(symbol,Date.now()+60000);try{const r=await fetch('/api/company-business?symbol='+encodeURIComponent(symbol));if(!r.ok)throw Error('unavailable');data=await r.json();if(data.business)businessCache.set(symbol,data)}catch{if(target.isConnected&&target.textContent.startsWith('正在取得'))target.textContent='公司主要經營業務尚待官方來源回傳。';return}finally{businessPending.delete(symbol)}}
 if(!data?.business)return;
 for(const card of document.querySelectorAll('[data-product-company]')){
  if(card.dataset.productCompany!==symbol)continue;const live=card.querySelector('[data-business-description]');if(!live)continue;
  live.textContent=data.business;const source=document.createElement('a');source.href=data.source;source.target='_blank';source.rel='noopener';source.textContent='公開資訊觀測站・主要經營業務';live.append(document.createElement('br'),source);live.removeAttribute('data-business-description');if(typeof appendPublicBusinessProducts==='function')appendPublicBusinessProducts(card,data);
 }
}
let polishQueued=false;
function scheduleSelectionPolish(){if(polishQueued)return;polishQueued=true;requestAnimationFrame(()=>{polishQueued=false;alignRankingIdentity();for(const root of document.querySelectorAll('[data-product-company]'))fillBusiness(root)})}
new MutationObserver(scheduleSelectionPolish).observe(document.querySelector('main'),{childList:true,subtree:true});scheduleSelectionPolish();
