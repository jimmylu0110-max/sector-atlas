/* Sign-in is a top-level platform navigation; identity comes only from the server. */
async function refreshMemberNavigation(){
 const member=document.getElementById('header-member'),signOut=document.getElementById('header-sign-out');if(!member)return;
 try{const response=await fetch('/api/member',{credentials:'same-origin',cache:'no-store'});if(response.ok){member.hidden=true;member.href='/account.html';member.removeAttribute('target');signOut.hidden=false}else if(response.status===401){member.hidden=false;member.textContent='登入／註冊';member.href='/signin-with-chatgpt?return_to=%2Faccount.html';member.target='_top';signOut.hidden=true}}catch{}
}
refreshMemberNavigation();window.addEventListener('pageshow',refreshMemberNavigation);

/* 題材雷達入口：至少有一期發布後才出現 */
setTimeout(()=>fetch('/api/radar?peek=1',{priority:'low'}).then(r=>r.ok?r.json():null).then(d=>{const a=document.getElementById('header-radar');if(a&&d?.latest)a.hidden=false}).catch(()=>{}),4000);
/* 手機登入後按鈕變多：有題材雷達時收起「方案與價格」（頁尾仍有連結），避免超出畫面 */
document.head.insertAdjacentHTML('beforeend','<style>@media(max-width:600px){#header-radar:not([hidden])~#header-plans:has(~#header-sign-out:not([hidden])){display:none!important}}</style>');
