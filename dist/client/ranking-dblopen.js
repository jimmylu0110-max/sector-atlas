/* 排行榜：同一列快速點兩下直接打開個股；點一下維持原本「看所屬產業」。
   判斷用「手指／滑鼠實際按下的時間與位置」（事件時間戳），不靠 click：
   頁面忙、名單剛好更新把格子換掉、或第一下點到評分明細時，第二下照樣算數，並一律打開第一下點的那檔。
   手機：點一下會等約 0.4 秒，確認不是連點兩下才切到產業。 */
(()=>{
 const GAP=380,NEAR=36,MOVE=14,HOLD=500;
 const SKIP='input,select,a,button:not(.momentum-stock-link),[data-watch-toggle],[data-rank-sort],[data-chip-detail],[data-score-detail],[data-trend-detail],[data-holding-symbol]';
 const DETAIL='[data-chip-detail],[data-score-detail],[data-trend-detail],[data-holding-symbol]',NEVER='input,select,a,[data-watch-toggle],[data-rank-sort]';
 let down=null,first=null,pending=null,mute=null,lastPointer='mouse';
 function openStock(sym){const co=uniqCompanies().find(x=>x.yahoo===sym);if(!co)return;try{if(chain.some(c=>c.id===co.groupId))active=co.groupId}catch{}selectedCompany=sym;try{if(typeof setMobileDestination==='function')setMobileDestination('industry',{restore:false})}catch{}renderPanel({userAction:true})}
 const near=(a,b,r)=>Math.hypot(a.x-b.x,a.y-b.y)<=r;
 // 這一下按在哪一檔（星號、排序、輸入框不算；評分等明細按鈕算，但記下來，連點時要把明細關掉）
 function hit(e){const t=e.target.closest?.('#momentumBoard [data-momentum-stock]');if(!t||e.target.closest(NEVER))return null;const detail=!!e.target.closest(DETAIL);if(!detail&&e.target.closest(SKIP))return null;return {sym:t.dataset.momentumStock,detail}}
 function clearPending(){if(pending){clearTimeout(pending.timer);pending=null}}
 window.addEventListener('pointerdown',e=>{
  lastPointer=e.pointerType||'mouse';if(!e.isPrimary){down=null;first=null;return}if(e.button)return;
  const p={x:e.clientX,y:e.clientY,t:e.timeStamp,id:e.pointerId,touch:lastPointer!=='mouse'};
  p.second=!!first&&p.t-first.t<=GAP&&near(p,first,p.touch?NEAR:10);if(p.second)clearPending();else{first=null;p.hit=hit(e)}
  down=p;
 },true);
 window.addEventListener('pointercancel',e=>{if(down?.id===e.pointerId)down=null;first=null},true);
 window.addEventListener('pointerup',e=>{
  const p=down;if(!p||p.id!==e.pointerId)return;down=null;
  const tap=near({x:e.clientX,y:e.clientY},p,MOVE)&&e.timeStamp-p.t<=HOLD;
  if(p.second){const f=first;first=null;if(!tap||!f)return;
   mute={x:p.x,y:p.y,until:Date.now()+700};if(f.detail)document.querySelectorAll('dialog[open]').forEach(d=>d.close());
   setTimeout(()=>openStock(f.sym),0);return}
  first=tap&&p.hit?{...p.hit,x:p.x,y:p.y,t:e.timeStamp}:null;
 },true);
 // 第二下已經處理過，後面補發的 click 不要再觸發別的東西
 window.addEventListener('click',e=>{
  if(mute&&Date.now()<mute.until&&e.isTrusted&&near({x:e.clientX,y:e.clientY},mute,NEAR)){mute=null;e.preventDefault();e.stopImmediatePropagation();return}
  if(lastPointer==='mouse')return;const row=e.target.closest?.('#momentumBoard [data-momentum-stock]');if(!row||e.target.closest(SKIP))return;
  // 手機的第一下：攔下來，等看看有沒有第二下
  const sym=row.dataset.momentumStock;e.preventDefault();e.stopImmediatePropagation();clearPending();
  const go=()=>{pending=null;const co=uniqCompanies().find(x=>x.yahoo===sym);if(co&&typeof selectMomentumIndustry==='function')selectMomentumIndustry(co)};
  // 頁面忙的時候，計時會比排隊中的第二下先到：多等一個畫面，讓第二下先處理
  const me=pending={timer:setTimeout(()=>requestAnimationFrame(()=>{if(pending===me)me.timer=setTimeout(()=>{if(pending===me)go()},30)}),GAP)};
 },true);
 const st=document.createElement('style');st.textContent='#momentumBoard [data-momentum-stock],#momentumBoard [data-momentum-stock] *{touch-action:manipulation}';document.head.append(st);
})();
