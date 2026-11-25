/* Pointer capture supports mouse, pen and touch without making checkbox rows draggable. */
let rankDrag=null,rankDragFrame=0;
function announceRankOrder(key){const rows=[...rankOptionsDialog.querySelectorAll('[data-option-row]')],row=rows.find(n=>n.dataset.optionRow===key),status=rankOptionsDialog.querySelector('.rank-drag-status');if(status&&row)status.textContent=`${row.querySelector('label').textContent}，第 ${rows.indexOf(row)+1} 欄，共 ${rows.length} 欄`}
const rankRowAnimations=new WeakMap();
function animateRankRows(list,change,follow=null){
 const rows=[...list.children],tops=new Map(rows.map(row=>[row,row.getBoundingClientRect().top]));
 for(const row of rows){rankRowAnimations.get(row)?.cancel();row.style.transform=''}
 change();
 const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 for(const row of rows){
  const top=row.getBoundingClientRect().top;
  if(row===follow?.row){row.style.transform=`translate3d(0,${follow.y-follow.grabOffset-top}px,0)`;continue}
  const delta=tops.get(row)-top;
  if(!reduced&&Math.abs(delta)>.5&&typeof row.animate==='function'){
   const animation=row.animate([{transform:`translate3d(0,${delta}px,0)`},{transform:'translate3d(0,0,0)'}],{duration:180,easing:'cubic-bezier(.2,.8,.2,1)'});
   rankRowAnimations.set(row,animation);
  }
 }
}
function moveRankDrag(y){
 if(!rankDrag)return;
 const drag=rankDrag,row=drag.row,list=row.parentElement;
 animateRankRows(list,()=>{
  const others=[...list.children].filter(n=>n!==row),before=others.find(n=>{const r=n.getBoundingClientRect();return y<r.top+r.height/2});
  if(before){if(row.nextElementSibling!==before)list.insertBefore(row,before)}else if(list.lastElementChild!==row)list.append(row);
 },drag);
}
function scrollRankDrag(){
 rankDragFrame=0;if(!rankDrag)return;
 const rect=rankOptionsDialog.getBoundingClientRect(),edge=44,y=rankDrag.y;
 const speed=y<rect.top+edge?-Math.min(12,(rect.top+edge-y)/3):y>rect.bottom-edge?Math.min(12,(y-rect.bottom+edge)/3):0;
 if(speed){rankOptionsDialog.scrollTop+=speed;moveRankDrag(y)}
 rankDragFrame=requestAnimationFrame(scrollRankDrag);
}
function finishRankDrag(commit){
 const drag=rankDrag;if(!drag)return;rankDrag=null;cancelAnimationFrame(rankDragFrame);rankDragFrame=0;
 animateRankRows(drag.row.parentElement,()=>{if(!commit)for(const key of drag.order){const row=[...drag.row.parentElement.children].find(n=>n.dataset.optionRow===key);if(row)drag.row.parentElement.append(row)}});
 drag.row.classList.remove('rank-dragging');rankOptionsDialog.classList.remove('rank-reordering');
 try{rankOptionsDialog.releasePointerCapture(drag.id)}catch{}
 if(commit){rankOptions.order=[...drag.row.parentElement.children].map(n=>n.dataset.optionRow);saveRankOptions();announceRankOrder(drag.key)}

 drag.handle.focus({preventScroll:true});
}
rankOptionsDialog.addEventListener('pointerdown',event=>{
 const handle=event.target.closest('[data-rank-drag]');if(!handle||event.button!==0||rankDrag)return;
 event.preventDefault();const row=handle.closest('[data-option-row]');
 rankDrag={id:event.pointerId,key:handle.dataset.rankDrag,row,handle,y:event.clientY,grabOffset:event.clientY-row.getBoundingClientRect().top,order:[...rankOptions.order]};
 row.classList.add('rank-dragging');rankOptionsDialog.classList.add('rank-reordering');
 try{rankOptionsDialog.setPointerCapture(event.pointerId)}catch{}
 announceRankOrder(rankDrag.key);rankDragFrame=requestAnimationFrame(scrollRankDrag);
});
rankOptionsDialog.addEventListener('pointermove',event=>{if(!rankDrag||event.pointerId!==rankDrag.id)return;event.preventDefault();rankDrag.y=event.clientY;moveRankDrag(event.clientY)});
rankOptionsDialog.addEventListener('pointerup',event=>{if(rankDrag?.id===event.pointerId)finishRankDrag(true)});
rankOptionsDialog.addEventListener('pointercancel',()=>finishRankDrag(false));
rankOptionsDialog.addEventListener('lostpointercapture',()=>finishRankDrag(false));
rankOptionsDialog.addEventListener('close',()=>finishRankDrag(false));
rankOptionsDialog.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&rankDrag){event.preventDefault();event.stopPropagation();finishRankDrag(false);return}
 const handle=event.target.closest('[data-rank-drag]');if(!handle||!['ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
 event.preventDefault();const row=handle.closest('[data-option-row]'),list=row.parentElement;
 animateRankRows(list,()=>{
 if(event.key==='ArrowUp'&&row.previousElementSibling)list.insertBefore(row,row.previousElementSibling);
 if(event.key==='ArrowDown'&&row.nextElementSibling)list.insertBefore(row.nextElementSibling,row);
 if(event.key==='Home')list.prepend(row);if(event.key==='End')list.append(row);
 });
 rankOptions.order=[...list.children].map(n=>n.dataset.optionRow);saveRankOptions();handle.focus({preventScroll:true});announceRankOrder(handle.dataset.rankDrag);
});
