/* 提醒通知：右上角鈴鐺看通知與管理提醒；公司報告上方「設提醒」。訂閱會員與站長可用。 */
(()=>{
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const KIND_UNIT={price_above:'元',price_below:'元',change_up:'%',change_down:'%',volume_ratio:'倍'};
 let state=null,lastUnread=null,timer=null;
 const isIOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const standalone=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
 const pushSupported=()=>'serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
 let pushOn=false;
 const keyBytes=k=>{const b=atob(k.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((k.length+3)%4));return Uint8Array.from(b,c=>c.charCodeAt(0))};
 async function pushStatus(){try{if(!pushSupported())return false;const reg=await navigator.serviceWorker.getRegistration('/');const sub=reg&&await reg.pushManager.getSubscription();pushOn=!!sub&&Notification.permission==='granted';return pushOn}catch{return false}}
 async function enablePush(){
  const reg=await navigator.serviceWorker.register('/sw.js',{scope:'/'});await navigator.serviceWorker.ready;
  const perm=await Notification.requestPermission();if(perm!=='granted')throw Error('你沒有允許通知。可以到瀏覽器或手機的「設定 → 通知」把產業星圖打開。');
  const {key}=await (await fetch('/api/push/key')).json();let sub=await reg.pushManager.getSubscription();
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes(key)});
  const r=await fetch('/api/push/subscribe',{method:'POST',credentials:'include',headers:{'content-type':'application/json'},body:JSON.stringify(sub.toJSON())});if(!r.ok)throw Error('這台裝置登記失敗，請稍後再試。');pushOn=true;
 }
 async function disablePush(){const reg=await navigator.serviceWorker.getRegistration('/');const sub=reg&&await reg.pushManager.getSubscription();if(sub){await fetch('/api/push/subscribe?endpoint='+encodeURIComponent(sub.endpoint),{method:'DELETE',credentials:'include',headers:{'content-type':'application/json'}});await sub.unsubscribe()}pushOn=false}
 function pushSection(){
  if(isIOS&&!standalone())return `<h4>手機通知</h4><p class="muted">iPhone 要先把網站加到主畫面：在 Safari 按下方「分享」→「加入主畫面」，之後從主畫面的「產業星圖」圖示打開，再回到這裡按「開啟通知」。</p>`;
  if(!pushSupported())return `<h4>手機／電腦通知</h4><p class="muted">這個瀏覽器不支援推播通知，請改用 Chrome、Edge，或 iPhone 加入主畫面後使用。</p>`;
  return `<h4>手機／電腦通知</h4><p class="muted">${pushOn?'這台裝置已開啟通知：網頁關著也會收到，跟其他 App 一樣出現在通知欄。':'開啟後，就算網頁關著，到價時也會跳出通知。每台裝置要各開一次。'}</p>
   <p style="display:flex;gap:8px;flex-wrap:wrap">${pushOn?'<button data-push-test>傳一則測試通知</button><button data-push-off>關閉這台裝置的通知</button>':'<button data-push-on>開啟通知</button>'}</p><p data-push-msg class="muted"></p>`;
 }

 const css=document.createElement('style');
 css.textContent=`.alert-bell{position:relative}.alert-bell b{position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;border-radius:9px;background:#e5484d;color:#fff;font-size:11px;line-height:18px;text-align:center;padding:0 4px}
.alert-modal{position:fixed;inset:0;z-index:9999;background:rgba(10,18,26,.45);display:flex;align-items:flex-start;justify-content:center;padding:60px 12px}
.alert-card{background:var(--panel,#fff);color:var(--ink,#1d2b33);border:1px solid var(--edge,#dfe6ea);border-radius:14px;width:min(520px,100%);max-height:80vh;overflow:auto;padding:16px 18px;box-shadow:0 12px 40px rgba(0,0,0,.25);font-size:15px}
.alert-card h3{margin:0 0 10px;font-size:18px;display:flex;justify-content:space-between;align-items:center}.alert-card h4{margin:14px 0 6px;font-size:15px}
.alert-card ul{list-style:none;margin:0;padding:0}.alert-card li{padding:8px 0;border-bottom:1px solid var(--edge,#eee);display:flex;gap:10px;justify-content:space-between;align-items:center}
.alert-card li.unread{font-weight:700}.alert-card small{color:var(--muted,#6b7d88);font-weight:400}.alert-card button{cursor:pointer}
.alert-card .muted{color:var(--muted,#6b7d88)}.alert-card form{display:grid;gap:10px}.alert-card select,.alert-card input{font-size:16px;padding:6px 8px;border-radius:8px;border:1px solid var(--edge,#ccd)}
\n.price-alert-entry{position:relative}.alert-badge{position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;border-radius:9px;background:#e5484d;color:#fff;font-size:11px;line-height:18px;text-align:center;padding:0 4px}\n.alert-extra{margin-top:12px;border-top:1px solid var(--edge,#ddd);padding-top:8px;font-size:15px}.alert-extra h4{margin:10px 0 6px}.alert-extra ul{list-style:none;margin:0;padding:0}.alert-extra li{padding:6px 0;border-bottom:1px solid var(--edge,#eee)}.alert-extra li.unread{font-weight:700}.alert-extra .muted,.alert-extra small{color:var(--muted,#6b7d88);font-weight:400}\n.alert-set{margin:0 0 8px;padding:4px 12px;border-radius:999px;border:1px solid var(--edge,#ccd);background:var(--panel,#fff);color:var(--ink,#1d2b33);cursor:pointer;font-size:14px}`;
 document.head.appendChild(css);
 async function api(method='GET',body,query=''){const r=await fetch('/api/alerts'+query,{method,credentials:'include',headers:body?{'content-type':'application/json'}:{},body:body?JSON.stringify(body):undefined});const d=await r.json().catch(()=>({}));return {ok:r.ok,status:r.status,data:d}}
 function close(){document.querySelector('.alert-modal')?.remove()}
 function modal(html){close();const m=document.createElement('div');m.className='alert-modal';m.innerHTML=`<div class="alert-card" role="dialog">${html}</div>`;m.addEventListener('click',e=>{if(e.target===m||e.target.closest('[data-alert-close]'))close()});document.body.appendChild(m);return m}
 const kindText=(k,th)=>`${state?.kinds?.[k]||k} ${Number(th).toLocaleString('zh-TW')}${KIND_UNIT[k]||''}`;
 function paintBell(){
  document.getElementById('alert-bell')?.remove();
  const btn=document.querySelector('[data-price-alert-manager]');if(!btn)return;let b=btn.querySelector('.alert-badge');
  const n=state?.unread||0;if(!n){b?.remove();return}
  if(!b){b=document.createElement('b');b.className='alert-badge';btn.append(b)}b.textContent=n;
 }

 function notifySection(){const n=state?.notify||{};
  return `<h4>財報／新聞通知（自選股）</h4><p class="muted">你的自選股有新財報、月營收、重大訊息或新聞時通知你。新聞與重大訊息約每天 8:20、14:20、20:20 更新；季報與月營收每天 13:35、18:35、22:35 檢查。</p>
   <label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="checkbox" data-notify="reports" ${n.reports?'checked':''}> 財報通知（季報、月營收、財報相關重大訊息）</label>
   <label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="checkbox" data-notify="news" ${n.news?'checked':''}> 新聞通知（新聞與其他重大訊息）</label>
   <h4>試驗帳戶通知</h4><p class="muted">排行榜「試驗」分頁的模擬帳戶 A、B（B 的訊息開頭是【試驗 B】）：9:05 開盤買進結果、盤中碰到停損／移動停利線／60 日線（每檔每天一次）、13:20 收盤前預告、13:31 收盤確認要賣哪些（用 14:00–14:30 盤後定價賣）、晚上 23:00 前後隔天要買的清單。</p>
   <label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="checkbox" data-notify="trial" ${n.trial?'checked':''}> 試驗帳戶通知（買進、觸價、賣出、隔天清單）</label>
   <p class="muted" data-notify-msg>${pushOn?'':'這台裝置還沒開啟通知：要先按上面的「開啟通知」，手機通知欄才會出現。'}</p>`}
 function extraHtml(){
  const ev=state?.events||[];
  return `<section class="alert-extra">${state?.access?pushSection():'<h4>手機／電腦通知</h4><p class="muted">訂閱會員的提醒會同步到伺服器，網頁關著時手機／電腦也會跳出通知。<a href="/plans.html">看方案</a></p>'}
   ${state?.access?notifySection():''}
   <h4>最近通知</h4>${ev.length?`<ul>${ev.slice(0,20).map(e=>`<li class="${e.read_at?'':'unread'}"><span>${e.url?`<a href="${esc(e.url)}" target="_blank" rel="noopener">${esc(e.message)}</a>`:esc(e.message)}<br><small>${esc(new Date(e.created_at).toLocaleString('zh-TW',{hour12:false}))}</small></span></li>`).join('')}</ul>`:'<p class="muted">還沒有通知。</p>'}</section>`;
 }
 function decorateManager(){
  const dlg=typeof priceAlertDialog!=='undefined'?priceAlertDialog:null;if(!dlg?.open||!state||dlg.dataset.symbol)return;
  dlg.querySelector('.alert-extra')?.remove();
  const note=dlg.querySelector('.data-note');if(note&&state.access)note.textContent='觸及目標價就提醒，每筆每天通知一次。你的提醒已同步到伺服器：網頁關著時，開啟通知的手機／電腦也會收到。';
  dlg.insertAdjacentHTML('beforeend',extraHtml());
  if(state.unread)api('POST',{},'?read=1').then(r=>{if(r.ok){state=r.data;lastUnread=0;paintBell()}});
 }
 if(typeof openPriceAlertManager==='function'){const orig=openPriceAlertManager;window.openPriceAlertManager=function(){const r=orig.apply(this,arguments);if(state)decorateManager();else refresh().then(decorateManager);return r}}
 document.addEventListener('change',async e=>{const c=e.target.closest('[data-notify]');if(!c)return;const box=c.closest('.alert-extra'),get=k=>!!box.querySelector(`[data-notify="${k}"]`)?.checked,msg=box.querySelector('[data-notify-msg]');if(msg)msg.textContent='儲存中…';const r=await api('POST',{reports:get('reports'),news:get('news'),trial:get('trial')},'?notify=1');if(r.ok){state=r.data;if(msg)msg.textContent=(get('reports')||get('news')||get('trial'))?'已儲存，有新消息會通知你'+(pushOn?'。':'（這台裝置要先開啟通知）。'):'已關閉通知。'}else if(msg)msg.textContent=r.data?.message||'儲存失敗，請再試一次。'});
 document.addEventListener('click',async e=>{
  const box=e.target.closest('.alert-extra');if(!box)return;const msg=t=>{const p=box.querySelector('[data-push-msg]');if(p)p.textContent=t};
  if(e.target.closest('[data-push-on]')){msg('設定中…');try{await enablePush();decorateManager()}catch(err){msg(err.message||'開啟失敗')}}
  else if(e.target.closest('[data-push-off]')){await disablePush().catch(()=>{});decorateManager()}
  else if(e.target.closest('[data-push-test]')){msg('傳送中…');const r=await fetch('/api/push/test',{method:'POST',credentials:'include',headers:{'content-type':'application/json'},body:'{}'}).then(r=>r.json()).catch(()=>({}));msg(r.sent?'已送出，幾秒內應該會跳出通知。':'送出失敗，請關閉後重新開啟通知。')}
 });
 function openPanel(){try{openPriceAlertManager()}catch{}}
 function openPanelOld(){
  if(!state)return;
  const ev=state.events||[],al=state.alerts||[];
  const m=modal(`<h3>提醒通知<button data-alert-close aria-label="關閉">✕</button></h3>
   ${state.access?'':'<p class="muted">提醒通知是訂閱會員功能。<a href="/plans.html">看方案</a></p>'}
   ${pushSection()}
   <h4>最近通知</h4>${ev.length?`<ul>${ev.map(e=>`<li class="${e.read_at?'':'unread'}"><span>${esc(e.message)}<br><small>${esc(new Date(e.created_at).toLocaleString('zh-TW',{hour12:false}))}</small></span></li>`).join('')}</ul>`:'<p class="muted">還沒有通知。</p>'}
   <h4>我的提醒（${al.length}/${state.limit}）</h4>${al.length?`<ul>${al.map(a=>`<li><span>${esc(a.name||a.symbol)} <small>${esc(a.symbol.split('.')[0])}</small><br><small>${esc(kindText(a.kind,a.threshold))}${a.last_fired?` · 最近通知 ${esc(a.last_fired)}`:''}</small></span><button data-alert-del="${a.id}">刪除</button></li>`).join('')}</ul>`:'<p class="muted">用原本的「到價提醒」新增，會自動同步到這裡。盤中每分鐘檢查一次，同一個提醒一天最多通知一次。</p>'}`);
  m.addEventListener('click',async e=>{
   const msg=t=>{const p=m.querySelector('[data-push-msg]');if(p)p.textContent=t};
   if(e.target.closest('[data-push-on]')){msg('設定中…');try{await enablePush();openPanel()}catch(err){msg(err.message||'開啟失敗')}return}
   if(e.target.closest('[data-push-off]')){await disablePush().catch(()=>{});openPanel();return}
   if(e.target.closest('[data-push-test]')){msg('傳送中…');const r=await fetch('/api/push/test',{method:'POST',credentials:'include',headers:{'content-type':'application/json'},body:'{}'}).then(r=>r.json()).catch(()=>({}));msg(r.sent?'已送出，幾秒內應該會跳出通知。':'送出失敗，請關閉後重新開啟通知。');return}
   const id=e.target.closest('[data-alert-del]')?.dataset.alertDel;if(!id)return;const r=await api('DELETE',null,'?id='+id);if(r.ok){state=r.data;paintBell();openPanel()}});
  if(state.unread)api('POST',{}, '?read=1').then(r=>{if(r.ok){state=r.data;lastUnread=0;paintBell()}});
 }
 function companyName(sym){try{return (uniqCompanies().find(c=>c.yahoo===sym)||{}).name||''}catch{return ''}}
 function currentPrice(sym){try{const el=document.querySelector(`[data-symbol="${CSS.escape(sym)}"] .live-price`);const v=Number(el?.textContent.replace(/[^\d.]/g,''));return v>0?v:null}catch{return null}}
 function openSetter(sym){
  if(!state){location.href='/?login=1';return}
  if(!state.access){modal(`<h3>設定提醒<button data-alert-close>✕</button></h3><p>提醒通知是訂閱會員功能，到價、漲跌幅、爆量時會通知你。</p><p><a href="/plans.html">看方案與價格</a></p>`);return}
  const name=companyName(sym),price=currentPrice(sym);
  const m=modal(`<h3>設定提醒：${esc(name||sym)}<button data-alert-close>✕</button></h3>
   <form><label>條件<br><select name="kind">${Object.entries(state.kinds).map(([k,t])=>`<option value="${k}">${esc(t)}</option>`).join('')}</select></label>
   <label>數值（<span data-unit>元</span>）<br><input name="threshold" type="number" step="any" min="0" required value="${price||''}"></label>
   <p class="muted" style="margin:0">盤中每分鐘檢查；達到條件時，右上角 🔔 會出現通知。開啟「手機／電腦通知」後，網頁關著也會收到。</p>
   <button type="submit">新增提醒</button><p data-msg class="muted"></p></form>`);
  const f=m.querySelector('form');f.kind.addEventListener('change',()=>{m.querySelector('[data-unit]').textContent=KIND_UNIT[f.kind.value];f.threshold.value=f.kind.value.startsWith('price')?(price||''):f.kind.value==='volume_ratio'?2:5});
  f.addEventListener('submit',async e=>{e.preventDefault();const r=await api('POST',{symbol:sym,name,kind:f.kind.value,threshold:Number(f.threshold.value)});
   if(r.ok){state=r.data;paintBell();m.querySelector('[data-msg]').textContent='已新增。';setTimeout(()=>{close();if(!pushOn)openPanel()},700)}
   else m.querySelector('[data-msg]').textContent=r.data.message||'新增失敗，請稍後再試。'});
 }
 function injectButtons(){}
 /* 原本的「到價提醒」介面存的提醒，會員同步一份到伺服器，網頁關著也能推播 */
 window.serverAlertSync=async(op,a)=>{try{
  if(!state)await refresh();if(!state?.access||!a)return;
  if(op==='add'&&!a.serverId){const r=await api('POST',{symbol:a.symbol,name:companyName(a.symbol),kind:'price_touch',threshold:a.target});if(r.ok){state=r.data;const mine=(state.alerts||[]).filter(x=>x.symbol===a.symbol&&Number(x.threshold)===Number(a.target)).sort((x,y)=>y.id-x.id)[0];if(mine){a.serverId=mine.id;try{savePriceAlerts()}catch{}}paintBell()}}
  if(op==='del'&&a.serverId){const r=await api('DELETE',null,'?id='+a.serverId);if(r.ok){state=r.data;paintBell()}}
 }catch{}};
 async function syncExisting(){try{if(!state?.access||typeof priceAlerts==='undefined')return;const ids=new Set((state.alerts||[]).map(x=>x.id));for(const a of priceAlerts){if(a.serverId&&!ids.has(a.serverId))a.serverId=null;if(!a.serverId&&a.enabled!==false)await window.serverAlertSync('add',a)}}catch{}}
 async function refresh(){
  if(document.hidden)return;const r=await api().catch(()=>null);if(!r||!r.ok){state=null;paintBell();return}
  const prev=lastUnread;state=r.data;lastUnread=state.unread;paintBell();
  if(prev!==null&&state.unread>prev){const fresh=(state.events||[]).filter(e=>!e.read_at).slice(0,state.unread-prev);try{if(!pushOn&&'Notification'in window&&Notification.permission==='granted')for(const e of fresh)new Notification('產業星圖提醒',{body:e.message,tag:'alert-'+e.id})}catch{}}
 }
 let pend=false;new MutationObserver(()=>{if(pend)return;pend=true;requestAnimationFrame(()=>{pend=false;injectButtons()})}).observe(document.body,{childList:true,subtree:true});
 const start=()=>{pushStatus();setTimeout(()=>refresh().then(syncExisting),3000);try{navigator.serviceWorker?.addEventListener('message',e=>{if(e.data?.type==='open-alerts')refresh().then(openPanel)})}catch{}if(location.hash==='#alerts')setTimeout(()=>refresh().then(()=>state&&openPanel()),1500);refresh();injectButtons();timer=setInterval(refresh,60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})};
 if(document.readyState==='complete')start();else window.addEventListener('load',start);
})();
