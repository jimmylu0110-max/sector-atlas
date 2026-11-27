import site from './dist/server/index.js';
export const MarketLive=site.MarketLive;
// Sites' identity header is trusted only behind Sites dispatch. Outside Sites,
// fail closed until an independently verified identity/payment adapter is added.
export default {
 fetch(request,env,ctx){const p=new URL(request.url).pathname;if(p.startsWith('/api/member')||p.startsWith('/api/subscription')||p.startsWith('/signin-with-chatgpt')||p.startsWith('/signout-with-chatgpt'))return Response.json({status:'external_identity_not_configured',message:'獨立主機尚未設定會員登入與付款。'},{status:503});return site.fetch(request,env,ctx)},
 scheduled(event,env,ctx){return site.scheduled(event,env,ctx)}
};
