const accountPanel=document.querySelector('#member-panel');
const el=id=>document.getElementById(id);
const dateText=value=>value?new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value)):'—';
let accountBusy=false;
async function loadMember(method='GET'){
 if(accountBusy)return;accountBusy=true;accountPanel.setAttribute('aria-busy','true');el('retry').hidden=true;for(const id of ['register','cancel'])el(id).disabled=true;
 try{const response=await fetch('/api/member',{method,credentials:'same-origin',cache:'no-store',...(method==='POST'?{headers:{'content-type':'application/json'},body:'{}'}:{})});
 if(response.status===401){el('checkout').hidden=true;el('membership-status').textContent='尚未登入';el('member-message').textContent='登入後可建立會員資料。';el('sign-in').hidden=false;el('register').hidden=true;el('cancel').hidden=true;return;}if(!response.ok)throw Error('會員資料暫時無法讀取，請稍後重試。');
 const data=await response.json(),s=data.subscription;el('sign-in').hidden=true;el('register').hidden=data.registered;el('cancel').hidden=!s.hasAccess;el('cancel').disabled=s.cancellation!=='none';el('register').disabled=false;
 el('membership-status').textContent=s.owner?'站長帳號 · 免費使用全部功能':s.hasAccess?'訂閱有效':data.registered?'已建立會員 · 未訂閱':'尚未建立會員';el('access-status').textContent=s.hasAccess?'付費權限有效':'尚未扣款';el('period-end').textContent=dateText(s.periodEnd);el('renewal-at').textContent=s.cancellation==='confirmed'?'已停止續訂':dateText(s.renewalAt);el('auto-renewal').textContent=s.cancellation==='confirmed'?'已停止':s.cancellation==='requested'?'取消處理中':!s.hasAccess?'未啟用':s.renewalAt?'已啟用':'未安排續訂';el('intro-status').textContent=s.introEligible?'首次 NT$29（兩週）':'續訂每月 NT$299';
 el('member-message').textContent=s.cancellation==='requested'?'已提出取消申請，尚待金流確認停扣。':s.cancellation==='confirmed'?'金流已確認停止續訂，可使用至有效期限。':s.hasAccess?'訂閱依已確認付款紀錄開通。':s.checkoutEnabled?'填寫下方資料後，會轉到藍新金流的付款頁輸入信用卡。':'付款尚未開放，建立會員不會扣款。';renderCheckout(data);
 const list=el('billing-list');list.replaceChildren();el('billing-empty').hidden=!!data.billing.length;
 for(const row of data.billing){const item=document.createElement('div');item.className='billing-row';const label=document.createElement('span'),amount=document.createElement('strong'),time=document.createElement('time');label.textContent=({paid:'付款完成',failed:'付款失敗',refunded:'退款完成'})[row.kind]||'付款紀錄';amount.textContent=`NT$${row.amount}`;time.textContent=dateText(row.occurred_at);item.append(label,amount,time);list.append(item);}
 }catch(error){el('checkout').hidden=true;el('membership-status').textContent='暫時無法讀取';el('member-message').textContent=error.message;el('retry').hidden=false;el('register').hidden=true;el('cancel').hidden=true;}finally{accountBusy=false;accountPanel.setAttribute('aria-busy','false');}
}
el('register').addEventListener('click',()=>loadMember('POST'));el('retry').addEventListener('click',()=>loadMember());
el('cancel').addEventListener('click',async()=>{if(accountBusy)return;accountBusy=true;el('cancel').disabled=true;try{const response=await fetch('/api/subscription/cancel',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:'{}'});if(!response.ok)throw Error('取消申請未完成，請稍後重試。');}catch(error){el('member-message').textContent=error.message;el('cancel').disabled=false;accountBusy=false;return;}accountBusy=false;await loadMember();});
loadMember();

function openAccountSection(){const id=location.hash.slice(1);if(!['customer-service','refund-policy','consumer-rights','service-terms','privacy-policy','document-applicability'].includes(id))return;const section=el(id);if(section)section.open=true}
window.addEventListener('hashchange',openAccountSection);
document.addEventListener('click',event=>{const link=event.target.closest('a[href^="#"]');if(!link)return;const id=link.getAttribute('href').slice(1);if(['customer-service','refund-policy','consumer-rights','service-terms','privacy-policy','document-applicability'].includes(id))el(id).open=true});openAccountSection();

let policyPrintState=[];window.addEventListener('beforeprint',()=>{policyPrintState=[...document.querySelectorAll('details.subscription-details')].map(el=>[el,el.open]);policyPrintState.forEach(([el])=>el.open=true)});window.addEventListener('afterprint',()=>{policyPrintState.forEach(([el,open])=>el.open=open);policyPrintState=[]});

function taipeiDay(ms){return new Date(ms+8*3600000).toISOString().slice(0,10)}
function renderCheckout(data){
 const s=data.subscription,show=!!s.checkoutEnabled&&!s.hasAccess;el('checkout').hidden=!show;el('checkout-mode').hidden=data.paymentMode!=='test';
 el('account-id').hidden=data.paymentMode!=='test';el('account-id').textContent='測試用帳號代碼：'+(data.accountId||'');
 if(s.checkoutEnabled)el('plan-summary').textContent=`前兩週合計 NT$${s.introAmount} · 第 15 天起每月 NT$${s.renewalMonth}，可隨時取消續訂。`;
 if(!show)return;const now=Date.now();
 if(s.introEligible){const first=taipeiDay(now+14*86400000),[y,m,d]=first.split('-');el('checkout-terms').textContent=`今天刷卡 NT$${s.introAmount}，可使用前兩週。${y}年${Number(m)}月${Number(d)}日起，每月${Number(d)}日自動扣款 NT$${s.renewalMonth}，直到你取消為止（該月沒有這一天時，改在月底扣款）。`;}
 else{const d=Number(taipeiDay(now).slice(8,10));el('checkout-terms').textContent=`今天刷卡 NT$${s.renewalMonth}，之後每月${d}日自動扣款 NT$${s.renewalMonth}，直到你取消為止（該月沒有這一天時，改在月底扣款）。你已使用過首期優惠。`;}
 el('checkout-consent-text').textContent=`我同意以信用卡定期定額每月自動扣款 NT$${s.renewalMonth}，可隨時在本頁取消續訂；我已閱讀退款政策與服務條款。`;
}
el('checkout').addEventListener('submit',async event=>{
 event.preventDefault();if(accountBusy)return;const email=el('payer-email').value.trim();
 if(!el('payer-email').checkValidity()||!email){el('member-message').textContent='請輸入正確的電子郵件。';el('payer-email').focus();return;}
 if(!el('checkout-agree').checked){el('member-message').textContent='請先勾選同意自動續訂。';return;}
 accountBusy=true;el('checkout-submit').disabled=true;el('member-message').textContent='正在建立付款…';
 try{const response=await fetch('/api/subscribe',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({email,agree:true})});const data=await response.json().catch(()=>({}));
  if(!response.ok||data.status!=='redirect'||!/^https:\/\/c?core\.newebpay\.com\/MPG\/period$/.test(data.action))throw Error(data.message||'暫時無法建立付款，請稍後重試。');
  const form=document.createElement('form');form.method='POST';form.action=data.action;form.target='_top';for(const [name,value] of Object.entries(data.fields)){const input=document.createElement('input');input.type='hidden';input.name=name;input.value=value;form.append(input);}document.body.append(form);form.submit();
 }catch(error){el('member-message').textContent=error.message;el('checkout-submit').disabled=false;accountBusy=false;}
});
(function paymentResult(){const state=new URLSearchParams(location.search).get('payment');if(!state)return;const text={success:'付款完成，訂閱已開通。',failed:'付款未成功，沒有開通訂閱。你可以重新嘗試或改用其他信用卡。',unknown:'正在確認付款結果；如果已扣款但幾分鐘後仍未開通，請聯絡客服。'}[state];if(!text)return;const note=document.createElement('p');note.className='payment-result';note.setAttribute('role','status');note.textContent=text;document.querySelector('header').append(note);history.replaceState(null,'',location.pathname+location.hash);})();
