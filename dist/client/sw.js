/* 產業星圖推播：伺服器只送「有新提醒」的訊號，內容從網站讀最新一則通知再顯示。 */
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{
 e.waitUntil((async()=>{
  let title='產業星圖提醒',body='有新的提醒，點開查看。',tag='atlas-alert';
  try{const r=await fetch('/api/alerts',{credentials:'include',cache:'no-store'});if(r.ok){const d=await r.json();const ev=(d.events||[]).find(x=>!x.read_at)||(d.events||[])[0];if(ev){body=ev.message;tag='atlas-alert-'+ev.id;const more=(d.unread||0)-1;if(more>0)body+=`（另有 ${more} 則）`}}}catch{}
  await self.registration.showNotification(title,{body,tag,icon:'/img/icons/icon-192.png',badge:'/img/icons/icon-192.png',data:{url:'/#alerts'}});
 })());
});
self.addEventListener('notificationclick',e=>{
 e.notification.close();
 e.waitUntil((async()=>{const url=e.notification.data?.url||'/';const all=await self.clients.matchAll({type:'window',includeUncontrolled:true});for(const c of all){if(new URL(c.url).origin===self.location.origin){await c.focus();c.postMessage({type:'open-alerts'});return}}await self.clients.openWindow(url)})());
});
