/* 圖五：按住滑鼠左右拖曳排行分頁列（觸控本來就能滑） */
(()=>{let drag=null;
 document.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0)return;const bar=e.target.closest('.momentum-controls');if(!bar||bar.scrollWidth<=bar.clientWidth+2)return;drag={bar,x:e.clientX,left:bar.scrollLeft,moved:false}},true);
 document.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x;if(!drag.moved&&Math.abs(dx)<5)return;drag.moved=true;drag.bar.classList.add('is-dragging');drag.bar.scrollLeft=drag.left-dx;e.preventDefault()},true);
 const end=()=>{if(!drag)return;const d=drag;drag=null;if(d.moved){d.bar.classList.remove('is-dragging');const stop=ev=>{ev.stopPropagation();ev.preventDefault()};window.addEventListener('click',stop,{capture:true,once:true});setTimeout(()=>window.removeEventListener('click',stop,true),50)}};
 document.addEventListener('pointerup',end,true);document.addEventListener('pointercancel',end,true);
})();
/* 圖三：大戶週變化改用伺服器整理好的全市場最近3週集保資料，不再逐檔查詢 */
async function loadOwnershipWeeks(){
 try{const r=await fetch('/api/ownership-weeks',{signal:AbortSignal.timeout(20000)});if(!r.ok)return;const d=await r.json();if(d.status!=='ok')return;
  ownership.weeks??={};
  for(const w of d.weeks||[])for(const [sym,[o400,o1000]]of Object.entries(w.rows||{})){const list=ownership.weeks[sym]??=[];if(!list.some(x=>x.date===w.date))list.push({date:w.date,over400:o400,over1000:o1000});list.sort((a,b)=>a.date.localeCompare(b.date))}
  if(typeof renderMomentumBoard==='function')renderMomentumBoard();
 }catch{}
}
loadOwnershipWeeks();setInterval(()=>{if(!document.hidden)loadOwnershipWeeks()},30*60000);

/* 圖五：細的自訂捲動指示條（取代原生帶箭頭的捲軸） */
(()=>{function sync(bar){let t=bar.nextElementSibling;if(!t||!t.classList.contains('tabs-track')){t=document.createElement('div');t.className='tabs-track';t.innerHTML='<i></i>';bar.after(t)}
 const over=bar.scrollWidth>bar.clientWidth+2;t.hidden=!over;if(!over)return;const w=bar.clientWidth/bar.scrollWidth,max=bar.scrollWidth-bar.clientWidth;const i=t.firstElementChild;i.style.width=(w*100)+'%';i.style.left=((max?bar.scrollLeft/max:0)*(1-w)*100)+'%'}
 document.addEventListener('scroll',e=>{if(e.target?.classList?.contains('momentum-controls'))sync(e.target)},true);
 setInterval(()=>document.querySelectorAll('.momentum-controls').forEach(sync),800);addEventListener('resize',()=>document.querySelectorAll('.momentum-controls').forEach(sync));})();
