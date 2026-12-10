/* 排行榜：同一列快速點兩下直接打開個股；點一下維持原本「看所屬產業」。
   電腦：雙擊。手機：點一下會先等 0.3 秒，確認不是連點兩下才切到產業（否則第一下就換頁、第二下點不到）。 */
(()=>{
 const SKIP='input,select,a,button,[data-watch-toggle],[data-rank-sort],[data-chip-detail],[data-score-detail],[data-trend-detail],[data-holding-symbol]';
 let last={sym:null,t:0},touchPending=null,lastPointer='mouse';
 function openStock(sym){const co=uniqCompanies().find(x=>x.yahoo===sym);if(!co)return;try{if(chain.some(c=>c.id===co.groupId))active=co.groupId}catch{}selectedCompany=sym;try{if(typeof setMobileDestination==='function')setMobileDestination('industry',{restore:false})}catch{}renderPanel({userAction:true})}
 window.addEventListener('pointerdown',e=>{lastPointer=e.pointerType||'mouse'},true);window.addEventListener('touchstart',()=>{lastPointer='touch'},{capture:true,passive:true});
 const rowOf=e=>{const row=e.target.closest?.('#momentumBoard [data-momentum-stock]');return row&&!e.target.closest(SKIP)?row:null};
 window.addEventListener('click',e=>{window.__tpLog=(window.__tpLog||[]);window.__tpLog.push(lastPointer+':'+(e.target.tagName)+':'+!!e.target.closest?.('#momentumBoard [data-momentum-stock]')+':'+!!e.target.closest?.(SKIP))},true);
 // 手機：攔下第一下，等看看有沒有第二下
 window.addEventListener('click',e=>{if(lastPointer!=='touch')return;const row=rowOf(e);if(!row)return;const sym=row.dataset.momentumStock;e.preventDefault();e.stopImmediatePropagation();window.__tp=(window.__tp||'')+'c';
  if(touchPending&&touchPending.sym===sym){clearTimeout(touchPending.timer);touchPending=null;openStock(sym);return}
  if(touchPending)clearTimeout(touchPending.timer);
  touchPending={sym,timer:setTimeout(()=>{touchPending=null;const co=uniqCompanies().find(x=>x.yahoo===sym);if(co&&typeof selectMomentumIndustry==='function')selectMomentumIndustry(co)},300)}},true);
 // 電腦：第一下照常（看產業），第二下打開個股
 document.addEventListener('click',e=>{if(lastPointer==='touch')return;const row=rowOf(e);if(!row)return;const sym=row.dataset.momentumStock,now=Date.now();
  if(last.sym===sym&&now-last.t<450){last={sym:null,t:0};setTimeout(()=>openStock(sym),40)}else last={sym,t:now}},true);
 const st=document.createElement('style');st.textContent='#momentumBoard [data-momentum-stock]{touch-action:manipulation}';document.head.append(st);
})();
