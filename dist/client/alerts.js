/* 提醒通知：右上角鈴鐺看通知與管理提醒；公司報告上方「設提醒」。訂閱會員與站長可用。 */
(()=>{
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const KIND_UNIT={price_above:'元',price_below:'元',change_up:'%',change_down:'%',volume_ratio:'倍'};
 let state=null,lastUnread=null,timer=null;
 const css=document.createElement('style');
 css.textContent=`.alert-bell{position:relative}.alert-bell b{position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;border-radius:9px;background:#e5484d;color:#fff;font-size:11px;line-height:18px;text-align:center;padding:0 4px}
.alert-modal{position:fixed;inset:0;z-index:9999;background:rgba(10,18,26,.45);display:flex;align-items:flex-start;justify-content:center;padding:60px 12px}
.alert-card{background:var(--panel,#fff);color:var(--ink,#1d2b33);border:1px solid var(--edge,#dfe6ea);border-radius:14px;width:min(520px,100%);max-height:80vh;overflow:auto;padding:16px 18px;box-shadow:0 12px 40px rgba(0,0,0,.25);font-size:15px}
.alert-card h3{margin:0 0 10px;font-size:18px;display:flex;justify-content:space-between;align-items:center}.alert-card h4{margin:14px 0 6px;font-size:15px}
.alert-card ul{list-style:none;margin:0;padding:0}.alert-card li{padding:8px 0;border-bottom:1px solid var(--edge,#eee);display:flex;gap:10px;justify-content:space-between;align-items:center}
.alert-card li.unread{font-weight:700}.alert-card small{color:var(--muted,#6b7d88);font-weight:400}.alert-card button{cursor:pointer}
.alert-card .muted{color:var(--muted,#6b7d88)}.alert-card form{display:grid;gap:10px}.alert-card select,.alert-card input{font-size:16px;padding:6px 8px;border-radius:8px;border:1px solid var(--edge,#ccd)}
.alert-set{margin:0 0 8px;padding:4px 12px;border-radius:999px;border:1px solid var(--edge,#ccd);background:var(--panel,#fff);color:var(--ink,#1d2b33);cursor:pointer;font-size:14px}`;
 document.head.appendChild(css);
 async function api(method='GET',body,query=''){const r=await fetch('/api/alerts'+query,{method,credentials:'include',headers:body?{'content-type':'application/json'}:{},body:body?JSON.stringify(body):undefined});const d=await r.json().catch(()=>({}));return {ok:r.ok,status:r.status,data:d}}
 function close(){document.querySelector('.alert-modal')?.remove()}
 function modal(html){close();const m=document.createElement('div');m.className='alert-modal';m.innerHTML=`<div class="alert-card" role="dialog">${html}</div>`;m.addEventListener('click',e=>{if(e.target===m||e.target.closest('[data-alert-close]'))close()});document.body.appendChild(m);return m}
 const kindText=(k,th)=>`${state?.kinds?.[k]||k} ${Number(th).toLocaleString('zh-TW')}${KIND_UNIT[k]||''}`;
 function paintBell(){
  const nav=document.querySelector('.member-header-nav');if(!nav)return;let b=document.getElementById('alert-bell');
  if(!state){b?.remove();return}
  if(!b){b=document.createElement('a');b.id='alert-bell';b.className='alert-bell';b.href='#alerts';b.title='提醒通知';b.addEventListener('click',e=>{e.preventDefault();openPanel()});nav.prepend(b)}
  b.innerHTML='🔔'+(state.unread?`<b>${state.unread}</b>`:'');
 }
 function openPanel(){
  if(!state)return;
  const ev=state.events||[],al=state.alerts||[];
  const m=modal(`<h3>提醒通知<button data-alert-close aria-label="關閉">✕</button></h3>
   ${state.access?'':'<p class="muted">提醒通知是訂閱會員功能。<a href="/plans.html">看方案</a></p>'}
   <h4>最近通知</h4>${ev.length?`<ul>${ev.map(e=>`<li class="${e.read_at?'':'unread'}"><span>${esc(e.message)}<br><small>${esc(new Date(e.created_at).toLocaleString('zh-TW',{hour12:false}))}</small></span></li>`).join('')}</ul>`:'<p class="muted">還沒有通知。</p>'}
   <h4>我的提醒（${al.length}/${state.limit}）</h4>${al.length?`<ul>${al.map(a=>`<li><span>${esc(a.name||a.symbol)} <small>${esc(a.symbol.split('.')[0])}</small><br><small>${esc(kindText(a.kind,a.threshold))}${a.last_fired?` · 最近通知 ${esc(a.last_fired)}`:''}</small></span><button data-alert-del="${a.id}">刪除</button></li>`).join('')}</ul>`:'<p class="muted">在個股的公司報告上方按「🔔 設提醒」新增。盤中每分鐘檢查一次，同一個提醒一天最多通知一次。</p>'}`);
  m.addEventListener('click',async e=>{const id=e.target.closest('[data-alert-del]')?.dataset.alertDel;if(!id)return;const r=await api('DELETE',null,'?id='+id);if(r.ok){state=r.data;paintBell();openPanel()}});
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
   <p class="muted" style="margin:0">盤中每分鐘檢查；達到條件時，右上角 🔔 會出現通知，頁面開著時也會跳出瀏覽器通知。</p>
   <button type="submit">新增提醒</button><p data-msg class="muted"></p></form>`);
  const f=m.querySelector('form');f.kind.addEventListener('change',()=>{m.querySelector('[data-unit]').textContent=KIND_UNIT[f.kind.value];f.threshold.value=f.kind.value.startsWith('price')?(price||''):f.kind.value==='volume_ratio'?2:5});
  f.addEventListener('submit',async e=>{e.preventDefault();const r=await api('POST',{symbol:sym,name,kind:f.kind.value,threshold:Number(f.threshold.value)});
   if(r.ok){state=r.data;paintBell();m.querySelector('[data-msg]').textContent='已新增。';try{if('Notification'in window&&Notification.permission==='default')Notification.requestPermission()}catch{}setTimeout(close,900)}
   else m.querySelector('[data-msg]').textContent=r.data.message||'新增失敗，請稍後再試。'});
 }
 function injectButtons(){for(const rep of document.querySelectorAll('.factor-report[data-report-symbol]')){if(rep.querySelector('.alert-set'))continue;const b=document.createElement('button');b.type='button';b.className='alert-set';b.textContent='🔔 設提醒';b.addEventListener('click',()=>openSetter(rep.dataset.reportSymbol));rep.prepend(b)}}
 async function refresh(){
  if(document.hidden)return;const r=await api().catch(()=>null);if(!r||!r.ok){state=null;paintBell();return}
  const prev=lastUnread;state=r.data;lastUnread=state.unread;paintBell();
  if(prev!==null&&state.unread>prev){const fresh=(state.events||[]).filter(e=>!e.read_at).slice(0,state.unread-prev);try{if('Notification'in window&&Notification.permission==='granted')for(const e of fresh)new Notification('產業星圖提醒',{body:e.message,tag:'alert-'+e.id})}catch{}}
 }
 let pend=false;new MutationObserver(()=>{if(pend)return;pend=true;requestAnimationFrame(()=>{pend=false;injectButtons()})}).observe(document.body,{childList:true,subtree:true});
 const start=()=>{refresh();injectButtons();timer=setInterval(refresh,60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})};
 if(document.readyState==='complete')start();else window.addEventListener('load',start);
})();
