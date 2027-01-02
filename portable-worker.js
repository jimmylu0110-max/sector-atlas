import site from './dist/server/index.js';
import {authRoute,withIdentity} from './auth-worker.js';
import {radarRoute} from './radar-worker.js';
export const MarketLive=site.MarketLive;
// Identity comes only from our own verified Google session (auth-worker.js); browser-sent identity
// headers are stripped. Subscription routes go to the site's own NewebPay code, which stays closed
// (no order, no charge) until NEWEBPAY_* secrets are set; see docs/NEWEBPAY-SETUP.md.
export default {
 async fetch(request,env,ctx){
  const p=new URL(request.url).pathname;
  const auth=await authRoute(request,env);if(auth)return auth;
  if(p.startsWith('/signin-with-chatgpt'))return Response.redirect(new URL('/?login=1',request.url).href,302);
  if(p.startsWith('/signout-with-chatgpt'))return Response.redirect(new URL('/auth/logout',request.url).href,302);
  const verified=await withIdentity(request,env);
  return await radarRoute(verified,env,ctx,site)||site.fetch(verified,env,ctx);
 },
 scheduled(event,env,ctx){return site.scheduled(event,env,ctx)}
};
