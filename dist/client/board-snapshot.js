/* 重新打開網頁時，排行榜直接顯示上次算好的結果（不會先出現半成品再一直換順序），
   背景算完最新一輪後一次換成最新排名。 */
(()=>{
 const KEY='atlas-board-snap-v1',MAX_AGE=7*864e5;
 let holding=false,lastSave=0;
 const readAll=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch{return{}}};
 function save(){
  if(holding||!momentumBoard.querySelector('table.momentum-table tbody tr[data-momentum-stock], .sector-rank .sr-row'))return;
  const now=Date.now();if(now-lastSave<45000)return;lastSave=now;
  const run=()=>{try{const html=momentumBoard.innerHTML;if(html.length>600000)return;const all=readAll();all[momentumMode]={t:now,html};for(const k of Object.keys(all))if(now-(all[k]?.t||0)>MAX_AGE)delete all[k];localStorage.setItem(KEY,JSON.stringify(all))}catch{}};
  (window.requestIdleCallback||setTimeout)(run,{timeout:3000});
 }
 function release(){if(!holding)return;holding=false;momentumBoard.classList.remove('board-from-snapshot');momentumBoard.querySelector('.board-snapshot-note')?.remove()}
 // 1) 開啟時先放上次的結果
 try{
  const snap=readAll()[momentumMode];
  if(snap?.html&&Date.now()-snap.t<MAX_AGE&&typeof rankingBatchPublished!=='undefined'&&!rankingBatchPublished.size){
   momentumBoard.innerHTML=snap.html;momentumBoard.__rows=null;holding=true;momentumBoard.classList.add('board-from-snapshot');
   const at=new Date(snap.t).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false,month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
   const note=document.createElement('div');note.className='board-snapshot-note';note.textContent=`先顯示上次的排名（${at}）・最新資料計算中，算完會自動更新`;
   momentumBoard.querySelector('.momentum-head')?.after(note);
  }
 }catch{}
 // 2) 等待期間，資料陸續進來時不重畫半成品
 const base=renderMomentumBoard;
 renderMomentumBoard=function(...args){
  const user=Date.now()-(typeof rankingLastInteraction==='number'?rankingLastInteraction:0)<1500;
  if(holding&&!user){rankingBatchPending=true;return}
  if(user)release();
  return base.apply(this,args);
 };
 // 3) 完整算完一輪（排行榜正式更新）時換上最新，並存起來給下次開啟用
 const publish=paintPublishedBoard;
 paintPublishedBoard=function(...args){const user=Date.now()-(typeof rankingLastInteraction==='number'?rankingLastInteraction:0)<1500;if(holding&&!user&&!(typeof rankingBatchPublished!=='undefined'&&rankingBatchPublished.size))return;release();const r=publish.apply(this,args);save();return r};
 // 保險：最多等 60 秒
 setTimeout(()=>{if(holding){release();renderMomentumBoard({userAction:true})}},60000);
 addEventListener('pagehide',()=>{lastSave=0;if(!holding)try{const all=readAll();all[momentumMode]={t:Date.now(),html:momentumBoard.innerHTML};localStorage.setItem(KEY,JSON.stringify(all))}catch{}});
 const st=document.createElement('style');st.textContent='.board-snapshot-note{margin:4px 2px 6px;padding:5px 10px;border-radius:8px;font-size:12px;background:rgba(22,107,105,.08);color:var(--accent,#166b69)}.board-from-snapshot table.momentum-table{opacity:.92}';document.head.append(st);
})();
