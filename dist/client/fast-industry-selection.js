/* Selection changes existing DOM first; maps/models are not recreated for a click. */
let industrySelectionEpoch=0;
function beginIndustrySelection(id){
 const panel=document.querySelector('#panel'),group=chain.find(g=>g.id===id);if(!panel||!group)return panel;
 // Remove stale clickable content immediately, before the next render frame.
 panel.inert=true;panel.setAttribute('aria-busy','true');
 const heading=document.createElement('h2');heading.textContent=group.name;
 const status=document.createElement('p');status.setAttribute('role','status');status.textContent='正在顯示板塊資料…';
 const shell=document.createElement('div');shell.className='paneltop selection-pending';shell.append(heading,status);
 panel.replaceChildren(shell);delete panel.dataset.stableIndustry;
 return panel;
}
function syncMomentumSelection(){
 const selected=selectedCompany||momentumSourceSymbol,relatedNodes=related(active),group=chain.find(g=>g.id===active),members=new Set(group?parseCompanies(group).map(co=>co.yahoo):[]);
 for(const row of document.querySelectorAll('[data-momentum-stock],.industry-ranking tbody tr,.company-growth-card')){const symbol=row.dataset.momentumStock||row.querySelector('[data-company]')?.dataset.company;if(!symbol)continue;const picked=symbol===selected;row.classList.toggle('momentum-selected-stock',picked);row.classList.toggle('momentum-sector-related',!picked&&members.has(symbol));if(picked)row.setAttribute('aria-current','true');else row.removeAttribute('aria-current')}
 for(const card of document.querySelectorAll('#cards [data-chain]')){const id=card.dataset.chain;card.classList.toggle('selected',id===active);card.classList.toggle('dim',!!active&&!relatedNodes.has(id));card.setAttribute('aria-pressed',String(id===active))}
 for(const card of document.querySelectorAll('#groupRanks [data-chain]'))card.classList.toggle('active',card.dataset.chain===active);
}
// Every panel refresh restores selection from the current symbol, never a request's old symbol.
const selectionPanelRender=renderPanel;
renderPanel=function(...args){const result=selectionPanelRender(...args);syncMomentumSelection();return result};
function selectMomentumIndustry(co){
 if(!co||!chain.some(c=>c.id===co.groupId))return;
 const epoch=++industrySelectionEpoch,groupId=co.groupId,symbol=co.yahoo;
 momentumSourceSymbol=symbol;active=groupId;selectedCompany=null;syncMomentumSelection();
 if(typeof setMobileDestination==='function')setMobileDestination('industry',{restore:false});
 const panel=beginIndustrySelection(groupId);
 const current=()=>epoch===industrySelectionEpoch&&momentumSourceSymbol===symbol&&active===groupId&&!selectedCompany;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  if(!current()){if(epoch===industrySelectionEpoch&&panel){panel.inert=false;panel.setAttribute('aria-busy','false')}return}
   try{renderPanel({userAction:true});drawLinks();syncMomentumSelection();}
   finally{if(epoch===industrySelectionEpoch&&panel){panel.inert=false;panel.setAttribute('aria-busy','false')}}
   // Scroll only after the panel contains the selected industry.
   if(current()){
    if(momentumMode==='watch'&&!matchMedia('(max-width:600px), (min-width:601px) and (max-width:1100px) and (orientation:portrait) and (pointer:coarse)').matches){if(panel)panel.scrollTop=0;}
    else panel?.scrollIntoView({behavior:'instant',block:'start'});
   }
   if(current()&&panel&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    panel.getAnimations?.().forEach(animation=>animation.cancel());
    panel.animate?.([{opacity:.55,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],{duration:150,easing:'ease-out'});
   }
   // Selection classes were updated above; do not rebuild the entire leaderboard.
 }));
 if(typeof refreshVisibleLimitQuotes==='function')refreshVisibleLimitQuotes();
}
