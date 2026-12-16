/* Google 登入：同一個 Google 帳號在每台裝置共用自選股、亮度、排行設定等。 */
let authState={signedIn:false},authClientId=null;
async function refreshAuthState(){
 try{const [me,cfg]=await Promise.all([fetch('/auth/me',{cache:'no-store'}).then(r=>r.json()),fetch('/auth/config',{cache:'no-store'}).then(r=>r.json())]);authState=me;authClientId=cfg.clientId}catch{}
 const nav=document.querySelector('.member-header-nav');if(!nav)return;
 const sub=document.getElementById('header-subscription');if(sub)sub.hidden=!authState.signedIn;
 let chip=document.getElementById('header-user');
 if(authState.signedIn){if(!chip){chip=document.createElement('span');chip.id='header-user';chip.className='header-user';nav.prepend(chip)}chip.textContent=authState.name||authState.email||'已登入';chip.title=authState.email||'';
  const out=document.getElementById('header-sign-out');if(out){out.hidden=false;out.href='/auth/logout';out.removeAttribute('target')}const m=document.getElementById('header-member');if(m)m.hidden=true}
 else{chip?.remove();const m=document.getElementById('header-member');if(m){m.hidden=false;m.textContent='Google 登入';m.href='#login';m.removeAttribute('target')}}
}
function loadGoogleScript(){return new Promise((resolve,reject)=>{if(window.google?.accounts?.id)return resolve();const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;s.onload=resolve;s.onerror=reject;document.head.append(s)})}
async function openLoginDialog(){
 let dlg=document.getElementById('login-dialog');
 if(!dlg){dlg=document.createElement('dialog');dlg.id='login-dialog';dlg.className='login-dialog';dlg.innerHTML='<form method="dialog" class="login-close"><button aria-label="關閉">×</button></form><h3>登入產業星圖</h3><p>用 Google 帳號登入後，自選股、亮度、排行與欄位設定會在你所有裝置同步。</p><div id="google-button"></div><p class="login-msg" aria-live="polite"></p><small>只取得你的 Google 名稱與 Email，用來辨識帳號；不會取得密碼。</small>';document.body.append(dlg)}
 dlg.showModal();const msg=dlg.querySelector('.login-msg');msg.textContent='';
 if(!authClientId){msg.textContent='Google 登入正在設定中，完成後就能使用。';return}
 try{await loadGoogleScript();
  google.accounts.id.initialize({client_id:authClientId,callback:async res=>{msg.textContent='登入中…';try{const r=await fetch('/auth/google',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({credential:res.credential})});const d=await r.json();if(r.ok){msg.textContent='登入成功，正在同步設定…';setTimeout(()=>location.replace((r=>r&&/^\/(?!\/)/.test(r)?r:location.pathname)(new URLSearchParams(location.search).get('return'))),400)}else msg.textContent='登入失敗：'+(d.message||d.status)}catch{msg.textContent='登入失敗，請再試一次。'}},ux_mode:'popup',auto_select:false});
  const holder=dlg.querySelector('#google-button');holder.innerHTML='';google.accounts.id.renderButton(holder,{theme:'outline',size:'large',shape:'pill',text:'signin_with',locale:'zh-TW'});
 }catch{msg.textContent='無法載入 Google 登入，請檢查網路後再試。'}
}
document.addEventListener('click',e=>{const a=e.target.closest('#header-member');if(!a||authState.signedIn)return;e.preventDefault();e.stopImmediatePropagation();openLoginDialog()},true);
refreshAuthState().then(()=>{if(new URLSearchParams(location.search).get('login')==='1'&&!authState.signedIn)openLoginDialog()});
window.addEventListener('pageshow',()=>setTimeout(refreshAuthState,300));
(()=>{const st=document.createElement('style');st.textContent=`.header-user{display:inline-flex;align-items:center;padding:0 8px;font-size:13px;font-weight:600;max-width:12em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.login-dialog{border:0;border-radius:14px;padding:22px 24px;max-width:360px;width:calc(100% - 32px);box-shadow:0 12px 40px rgba(0,0,0,.25);background:var(--panel-solid,#fff);color:inherit}
.login-dialog::backdrop{background:rgba(10,20,25,.45)}.login-dialog h3{margin:0 0 8px}.login-dialog p{font-size:14px;line-height:1.5}.login-dialog small{opacity:.65;font-size:12px}
.login-close{position:absolute;right:10px;top:8px}.login-close button{border:0;background:none;font-size:22px;cursor:pointer;color:inherit}#google-button{min-height:44px;margin:14px 0}`;document.head.append(st)})();
