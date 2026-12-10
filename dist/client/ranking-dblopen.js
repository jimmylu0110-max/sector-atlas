/* 排行榜：同一列快速點兩下（電腦雙擊、手機連點兩下）直接打開個股；點一下維持原本「看所屬產業」。 */
(()=>{
 let last={sym:null,t:0};
 function openStock(sym){window.__dblOpen=(window.__dblOpen||0)+1;const co=uniqCompanies().find(x=>x.yahoo===sym);if(!co)return;try{if(chain.some(c=>c.id===co.groupId))active=co.groupId}catch{}selectedCompany=sym;try{if(typeof setMobileDestination==='function')setMobileDestination('industry',{restore:false})}catch{}renderPanel({userAction:true})}
 document.addEventListener('click',e=>{const row=e.target.closest('#momentumBoard [data-momentum-stock]');if(!row)return;
  // 按鈕、勾選、連結等原本有功能的地方不算
  if(e.target.closest('input,select,a,[data-watch-toggle],[data-rank-sort],[data-chip-detail],[data-score-detail],[data-trend-detail],[data-holding-symbol]'))return;
  const sym=row.dataset.momentumStock,now=Date.now();
  window.__dblClicks=(window.__dblClicks||0)+1;if(last.sym===sym&&now-last.t<450){last={sym:null,t:0};setTimeout(()=>openStock(sym),40)}else last={sym,t:now}},true);
 const st=document.createElement('style');st.textContent='#momentumBoard [data-momentum-stock]{touch-action:manipulation}';document.head.append(st);
})();
