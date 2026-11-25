/* Sign-in is a top-level platform navigation; identity comes only from the server. */
async function refreshMemberNavigation(){
 const member=document.getElementById('header-member'),signOut=document.getElementById('header-sign-out');if(!member)return;
 try{const response=await fetch('/api/member',{credentials:'same-origin',cache:'no-store'});if(response.ok){member.hidden=true;member.href='/account.html';member.removeAttribute('target');signOut.hidden=false}else if(response.status===401){member.hidden=false;member.textContent='登入／註冊';member.href='/signin-with-chatgpt?return_to=%2Faccount.html';member.target='_top';signOut.hidden=true}}catch{}
}
refreshMemberNavigation();window.addEventListener('pageshow',refreshMemberNavigation);
