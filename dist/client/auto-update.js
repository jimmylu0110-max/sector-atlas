/* 網站更新後自動換新版：開著很久的分頁（尤其手機）不會自己重新載入，會一直跑舊程式。
   每 3 分鐘、以及切回這個分頁時，檢查首頁指向的程式版本；有新版就在使用者沒在操作時重新整理。 */
(()=>{
 const versionOf=t=>(String(t).match(/app\.([a-f0-9]{6,})\.js/)||[])[1]||null;
 let current=versionOf([...document.scripts].map(s=>s.src).join(' ')),pending=false,lastInput=Date.now(),checking=false;
 const bundled=!!current;
 if(!bundled)return; // ?nobundle=1 是開發檢查用，不自動換頁
 ['pointerdown','keydown','wheel','touchstart'].forEach(t=>addEventListener(t,()=>lastInput=Date.now(),{passive:true,capture:true}));
 const busy=()=>{const a=document.activeElement;return (a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&a.type!=='checkbox')||document.querySelector('dialog[open]')||document.body.classList.contains('frame-dragging')||(typeof terminalOrderDrag!=='undefined'&&terminalOrderDrag)};
 function reloadSoon(){
  if(document.hidden){location.reload();return}
  if(busy()||Date.now()-lastInput<8000){setTimeout(reloadSoon,4000);return}
  let note=document.querySelector('.auto-update-note');
  if(!note){note=document.createElement('div');note.className='auto-update-note';note.textContent='網站已更新，正在換成新版…';document.body.append(note)}
  setTimeout(()=>{if(busy()||Date.now()-lastInput<3000){note.remove();setTimeout(reloadSoon,4000);return}location.reload()},1500);
 }
 async function check(){
  if(checking||pending)return;checking=true;
  try{const r=await fetch('/?v='+Date.now(),{cache:'no-store',credentials:'same-origin'});if(r.ok){const v=versionOf(await r.text());if(v&&v!==current){pending=true;reloadSoon()}}}catch{}
  finally{checking=false}
 }
 setInterval(()=>{if(!document.hidden)check()},180000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
 addEventListener('pageshow',e=>{if(e.persisted)check()});
 addEventListener('online',check);
 const st=document.createElement('style');st.textContent='.auto-update-note{position:fixed;left:50%;bottom:84px;transform:translateX(-50%);z-index:9999;background:var(--accent,#166b69);color:#fff;padding:8px 14px;border-radius:10px;font-size:13px;box-shadow:0 4px 14px rgba(0,0,0,.2)}';document.head.append(st);
})();
