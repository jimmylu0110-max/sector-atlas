/* Overseas sectors use the same financial cards and price terminal as Taiwan. */
const overseasIndustryBase=renderIndustry;
renderIndustry=function(group){
 const overseas=parseCompanies(group).filter(co=>co.market!=='TW');
 if(!overseas.length)return overseasIndustryBase(group);
 if(group.foreignSector){
  const rows=parseCompanies(group).map(co=>({co,q:quoteFor(co),s:technical(co)}));
  document.querySelector('#panel').innerHTML=`<div class="paneltop"><b>${esc(group.name)}</b><button data-close-panel>收合</button></div>${industryNarrative(group,rows)}`;
 }else{
  overseasIndustryBase(group);
  const section=document.createElement('section');section.className='overseas-company-list';
  section.innerHTML='<h3>海外個股 · 產品定位與成長數據</h3><div class="company-growth-list">'+overseas.map(co=>companyGrowthCard(co,group)).join('')+'</div>';
  const panel=document.querySelector('#panel'),symbols=new Set(overseas.map(co=>co.yahoo));
  for(const card of panel.querySelectorAll('.company-growth-card'))if(symbols.has(card.querySelector('[data-company]')?.dataset.company))card.remove();
  const domestic=panel.querySelector('.industry-description');if(domestic)domestic.after(section);else panel.append(section);
 }
 loadFundamentals(group,overseas);
};
// One route for every map company button, including inline relationships and mobile.
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-sector-company]');if(!b)return;
 const co=companyForSymbol(b.dataset.sectorCompany,active);if(!co)return;
 e.preventDefault();e.stopImmediatePropagation();if(sectorDialog.open)sectorDialog.close();
 active=co.groupId;selectedCompany=co.yahoo;momentumSourceSymbol=null;
 if(typeof setMobileDestination==='function')setMobileDestination('industry',{restore:false});
 renderPanel({userAction:true});requestAnimationFrame(()=>{drawMap();document.querySelector('.stock-terminal')?.scrollIntoView({block:'start',behavior:'instant'})});
},true);
