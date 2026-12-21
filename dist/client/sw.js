/* 產業星圖推播：伺服器只送「有新提醒」的訊號，內容從網站讀最新一則通知再顯示。 */
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{
 e.waitUntil((async()=>{
  const titleOf=m=>/^【財報】|^【營收】/.test(m)?'財報通知':/^【新聞】|^【重大訊息】/.test(m)?'新聞通知':/^【試驗】/.test(m)?'試驗帳戶':/^【通知】/.test(m)?'產業星圖通知':'到價提醒';
  let shown=0;
  try{const r=await fetch('/api/alerts',{credentials:'include',cache:'no-store'});if(r.ok){const d=await r.json();const unread=(d.events||[]).filter(x=>!x.read_at).slice(0,4);
   for(const ev of unread.reverse()){await self.registration.showNotification(titleOf(ev.message),{body:ev.message.replace(/^【[^】]+】/,''),tag:'atlas-alert-'+ev.id,icon:'/img/icons/icon-192.png',badge:'/img/icons/icon-192.png',data:{url:ev.url||'/#alerts'}});shown++}}}catch{}
  if(!shown)await self.registration.showNotification('產業星圖提醒',{body:'有新的提醒，點開查看。',tag:'atlas-alert',icon:'/img/icons/icon-192.png',badge:'/img/icons/icon-192.png',data:{url:'/#alerts'}});
 })());
});
self.addEventListener('notificationclick',e=>{
 e.notification.close();
 e.waitUntil((async()=>{const url=e.notification.data?.url||'/';if(/^https?:/.test(url)&&new URL(url).origin!==self.location.origin){await self.clients.openWindow(url);return}const all=await self.clients.matchAll({type:'window',includeUncontrolled:true});for(const c of all){if(new URL(c.url).origin===self.location.origin){await c.focus();c.postMessage({type:'open-alerts'});return}}await self.clients.openWindow(url)})());
});
