import site from './dist/server/index.js';
import {authRoute,withIdentity} from './auth-worker.js';
export const MarketLive=site.MarketLive;
// Identity comes only from our own verified Google session (auth-worker.js); browser-sent identity
// headers are stripped. Payments stay closed until the NewebPay setup is moved to this host.
export default {
 async fetch(request,env,ctx){
  const p=new URL(request.url).pathname;
  const auth=await authRoute(request,env);if(auth)return auth;
  if(p.startsWith('/signin-with-chatgpt'))return Response.redirect(new URL('/?login=1',request.url).href,302);
  if(p.startsWith('/signout-with-chatgpt'))return Response.redirect(new URL('/auth/logout',request.url).href,302);
  if(p.startsWith('/api/subscription'))return Response.json({status:'payments_not_configured',message:'付費功能尚未在新主機開放。'},{status:503});
  return site.fetch(await withIdentity(request,env),env,ctx);
 },
 scheduled(event,env,ctx){return site.scheduled(event,env,ctx)}
};
