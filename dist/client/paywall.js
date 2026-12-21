/* 會員內容：個股排行免費只顯示前 20 名、產業排行前 10 名（自選股不限）；公司報告的「全面檢視」「題材與歷史」內容為會員功能。站長與訂閱會員不受限。 */
(()=>{
 const LIMIT=20;let access=null;
 const setHidden=(el,h)=>{if(el.classList.contains('pw-hidden')===h&&(!h||el.style.getPropertyValue('display')==='none'))return;el.classList.toggle('pw-hidden',h);if(h)el.style.setProperty('display','none','important');else el.style.removeProperty('display')};
 const css=document.createElement('style');
 css.textContent=`html body .pw-hidden{display:none!important}
.pw-focus-locked .momentum-table-wrap,.pw-focus-locked .ranking-pagination,.pw-focus-locked .trial-note,.pw-focus-locked .tp-empty{display:none!important}
.pw-lock{margin:12px 0;padding:16px 18px;border:1px dashed var(--accent,#147a64);border-radius:12px;background:var(--panel,#fff);color:var(--ink,#1d2b33);text-align:center;font-size:15px;line-height:1.7}
.pw-lock b{font-size:16px}.pw-lock a{display:inline-block;margin:8px 6px 0;padding:6px 16px;border-radius:999px;text-decoration:none;font-weight:700}
.pw-lock a.pw-main{background:var(--accent,#147a64);color:#fff}.pw-lock a.pw-sub{border:1px solid var(--edge,#ccd);color:var(--ink,#1d2b33)}`;
 document.head.appendChild(css);
 const lock=(title,signedIn)=>`<div class="pw-lock"><b>🔒 ${title}</b><br>訂閱會員才看得到。第一次訂閱 NT$29 可以用兩週，之後每月 NT$299，可隨時取消。<br><a class="pw-main" href="/account.html">${signedIn?'開始訂閱':'登入並訂閱'}</a><a class="pw-sub" href="/plans.html">看方案內容</a></div>`;
 let signedIn=false;
 const KEY='atlas-member-ok';const remember=a=>{try{a?localStorage.setItem(KEY,String(Date.now())):localStorage.removeItem(KEY)}catch{}};const forget=()=>remember(false);const recall=()=>{try{const t=+localStorage.getItem(KEY);return t&&Date.now()-t<3*864e5}catch{return false}};
 async function load(){
  /* 讀不到會員狀態時一律當作未訂閱（先鎖住），稍後自動重試；確認是會員才解鎖 */
  let failed=false;
  try{const r=await fetch('/api/member',{credentials:'include',cache:'no-store'});if(r.status===401){signedIn=false;access=false;forget()}else if(r.ok){signedIn=true;const d=await r.json();access=!!d.subscription?.hasAccess;remember(access)}else{failed=true;access=false}}catch{failed=true;access=false}
  /* 伺服器暫時讀不到會員狀態（不是沒登入）時，沿用這台裝置 3 天內確認過的會員資格，不要突然鎖住；之後照樣重試 */
  if(failed){const m=recall();if(m){signedIn=true;access=true}setTimeout(load,15000)}
  if(new URLSearchParams(location.search).get('paywall')==='preview')access=false; /* 站長預覽免費版看到的樣子 */
  window.atlasMemberAccess=access;apply();
 }
 function gateBoard(){
  const board=typeof momentumBoard!=='undefined'?momentumBoard:null;if(!board?.isConnected)return;
  if(typeof momentumMode!=='undefined'&&momentumMode==='sector'){gateSectors(board);return}board.querySelector('.pw-lock[data-pw=sector]')?.remove();
  /* 焦點（實測選股）整個是會員功能：免費版只看到標題和鎖住的說明。會員狀態還沒確認前也先鎖（這台裝置近期確認過是會員的除外），避免先閃出名單 */
  const lockMode=typeof momentumMode!=='undefined'&&['focus','trial'].includes(momentumMode)?momentumMode:null;
  const focusLocked=!!lockMode&&access!==true&&!(access===null&&recall());
  board.classList.toggle('pw-focus-locked',focusLocked);let fcard=board.querySelector('.pw-lock[data-pw=focus]');
  if(focusLocked){board.querySelector('.pw-lock[data-pw=board]')?.remove();if(fcard&&fcard.dataset.mode!==lockMode){fcard.remove();fcard=null}if(!fcard){const wraps=board.querySelectorAll('.momentum-table-wrap');const host=wraps[wraps.length-1]||board;const div=document.createElement('div');div.innerHTML=lock(lockMode==='trial'?'試驗帳戶（每天的持股、停損停利價位、提醒）':'焦點選股（準備名單、優先度、每檔原因、大盤狀態）',signedIn);fcard=div.firstElementChild;fcard.dataset.pw='focus';fcard.dataset.mode=lockMode;host.after(fcard)}return}
  fcard?.remove();
  const free=access!==false||typeof momentumMode==='undefined'||momentumMode==='watch';
  /* 免費版不能翻頁（不然下一頁就是第 101 名以後）；萬一停在後面的頁，整頁都擋 */
  let pageStart=1;for(const pg of board.querySelectorAll('.ranking-pagination')){setHidden(pg,!free);const m=(pg.querySelector('small')?.textContent||'').match(/^(\d+)/);if(m)pageStart=Number(m[1])}
  const rows=board.querySelectorAll('tr[data-momentum-stock]'),order=new Map();let hidden=0;
  for(const tr of rows){const s=tr.dataset.momentumStock;if(!order.has(s))order.set(s,order.size);const hide=!free&&(pageStart>1||order.get(s)>=LIMIT);setHidden(tr,hide);if(hide)hidden++}
  let card=board.querySelector('.pw-lock[data-pw=board]');
  if(!hidden){card?.remove();return}
  if(!card){const wraps=board.querySelectorAll('.momentum-table-wrap');const host=wraps[wraps.length-1]||board;const div=document.createElement('div');div.innerHTML=lock(`前 ${LIMIT} 名以後的完整排行`,signedIn);card=div.firstElementChild;card.dataset.pw='board';host.after(card)}
 }
 const SECTOR_LIMIT=10;
 function gateSectors(board){
  const locked=access===false,rows=[...board.querySelectorAll('.sr-row')];let hidden=0;
  rows.forEach((r,i)=>{const h=locked&&i>=SECTOR_LIMIT;setHidden(r,h);if(h)hidden++});
  for(const m of board.querySelectorAll('.sr-more'))setHidden(m,locked);
  let card=board.querySelector('.pw-lock[data-pw=sector]');
  if(!locked||!rows.length){card?.remove();return}
  if(!card){const div=document.createElement('div');div.innerHTML=lock(`前 ${SECTOR_LIMIT} 名以後的產業排行`,signedIn);card=div.firstElementChild;card.dataset.pw='sector';rows[Math.min(SECTOR_LIMIT,rows.length)-1].after(card)}
 }
 function gateReports(){
  for(const rep of document.querySelectorAll('.factor-report')){
   const head=rep.querySelector('.factor-report-heading');if(!head)continue;
   const after=[];for(let el=head.nextElementSibling;el;el=el.nextElementSibling)if(!el.classList.contains('pw-lock'))after.push(el);
   const locked=access===false;for(const el of after)setHidden(el,locked);
   let card=rep.querySelector('.pw-lock[data-pw=report]');
   if(!locked){card?.remove();continue}
   if(!card){const div=document.createElement('div');div.innerHTML=lock('全面檢視與題材歷史',signedIn);card=div.firstElementChild;card.dataset.pw='report';head.after(card)}
  }
 }
 /* 個股的動能名次（搜尋結果、個股頁標題、自選股）：免費版第 21 名以後只顯示鎖 */
 function gateRankLabels(){
  const locked=access===false;
  const swap=(el,attr,pattern,locker)=>{if(!el.dataset.pwOrig)el.dataset.pwOrig=el.textContent;const orig=el.dataset.pwOrig,m=orig.match(pattern),n=m?Number(m[1]):null;const want=locked&&n>LIMIT?orig.replace(pattern,locker):orig;if(el.textContent!==want)el.textContent=want};
  for(const el of document.querySelectorAll('.detail-momentum-rank'))swap(el,0,/#(\d+)/,'🔒 第 21 名以後為會員內容');
  for(const el of document.querySelectorAll('.watch-momentum-rank'))swap(el,0,/第 (\d+) 名/,'🔒（會員）');
  for(const el of document.querySelectorAll('.stock-search-results small'))if(/動能榜 #\d+/.test(el.dataset.pwOrig||el.textContent))swap(el,0,/動能榜 #(\d+)/,'動能榜 🔒');
 }
 function apply(){try{gateBoard()}catch{}try{gateReports()}catch{}try{gateRankLabels()}catch{}}
 let pend=false;new MutationObserver(()=>{if(pend)return;pend=true;requestAnimationFrame(()=>{pend=false;apply()})}).observe(document.documentElement,{childList:true,subtree:true});
 document.addEventListener('click',e=>{if(e.target.closest('[data-momentum-mode],[data-ranking-mode],button'))setTimeout(apply,50)},true);
 load();setInterval(()=>{if(!document.hidden)load()},300000);
})();
