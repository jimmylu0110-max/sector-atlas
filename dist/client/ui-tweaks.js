/* 圖五：按住滑鼠左右拖曳排行分頁列（觸控本來就能滑） */
(()=>{let drag=null;
 document.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0)return;const bar=e.target.closest('.momentum-controls');if(!bar||bar.scrollWidth<=bar.clientWidth+2)return;drag={bar,x:e.clientX,left:bar.scrollLeft,moved:false}},true);
 document.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x;if(!drag.moved&&Math.abs(dx)<5)return;drag.moved=true;drag.bar.classList.add('is-dragging');drag.bar.scrollLeft=drag.left-dx;e.preventDefault()},true);
 const end=()=>{if(!drag)return;const d=drag;drag=null;if(d.moved){d.bar.classList.remove('is-dragging');const stop=ev=>{ev.stopPropagation();ev.preventDefault()};window.addEventListener('click',stop,{capture:true,once:true});setTimeout(()=>window.removeEventListener('click',stop,true),50)}};
 document.addEventListener('pointerup',end,true);document.addEventListener('pointercancel',end,true);
})();
