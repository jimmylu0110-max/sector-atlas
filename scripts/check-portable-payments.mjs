// Cloudflare entry (portable-worker.js): Google session -> member identity -> NewebPay routes.
// Without NEWEBPAY_* secrets nothing can be ordered; with test secrets only listed testers get a checkout.
import fs from 'node:fs';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import crypto from 'node:crypto';
const sql=new DatabaseSync(':memory:');for(const f of fs.readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+f,'utf8'));
function prepared(query,args=[]){const st=()=>sql.prepare(query);return {bind:(...v)=>prepared(query,v),first:async()=>st().get(...args)||null,all:async()=>({results:st().all(...args)}),run:async()=>{const r=st().run(...args);return {meta:{changes:Number(r.changes)}}}}}
const DB={prepare:prepared,batch:async list=>{sql.exec('BEGIN');try{const out=[];for(const q of list)out.push(await q.run());sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}}};
const kp=await crypto.webcrypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...(await crypto.webcrypto.subtle.exportKey('jwk',kp.publicKey)),kid:'k1',alg:'RS256',use:'sig'};
globalThis.fetch=async url=>{if(String(url).includes('googleapis.com/oauth2/v3/certs'))return Response.json({keys:[jwk]});throw Error('unexpected network call '+url)};
const b64=b=>Buffer.from(b).toString('base64url'),now=Math.floor(Date.now()/1000),CID='cid.apps.googleusercontent.com';
async function token(sub){const h=b64(JSON.stringify({alg:'RS256',kid:'k1'})),p=b64(JSON.stringify({iss:'https://accounts.google.com',aud:CID,sub,email:sub+'@x.tw',email_verified:true,iat:now,exp:now+600}));return h+'.'+p+'.'+b64(await crypto.webcrypto.subtle.sign('RSASSA-PKCS1-v1_5',kp.privateKey,new TextEncoder().encode(h+'.'+p)))}
const {default:worker}=await import('../portable-worker.js');
const ASSETS={fetch:async()=>new Response('{}',{status:404})};
const O='https://atlas.test',call=(env,path,init={})=>worker.fetch(new Request(O+path,init),{DB,ASSETS,GOOGLE_CLIENT_ID:CID,...env},{waitUntil(){}});
async function login(sub){const r=await call({},'/auth/google',{method:'POST',headers:{origin:O,'content-type':'application/json'},body:JSON.stringify({credential:await token(sub)})});assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0]}
const alice=await login('111'),post=(env,path,cookie,body)=>call(env,path,{method:'POST',headers:{origin:O,'content-type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify(body)});
// No secrets: routes answer (no blanket 503 from the entry), but nothing can be bought.
const plan=await (await call({},'/api/subscription-plan')).json();assert.equal(plan.checkoutEnabled,false);assert.equal(plan.introAmount,59);assert.equal(plan.renewalMonth,499);
assert.equal((await post({},'/api/subscribe',alice,{email:'a@x.tw',agree:true})).status,503);
assert.equal((await call({},'/api/subscription/newebpay/notify',{method:'POST',body:'Period=00'})).status,503);
assert.equal((await post({},'/api/subscribe',null,{email:'a@x.tw',agree:true})).status,401,'sign-in required');
const m=await (await call({},'/api/member',{headers:{cookie:alice}})).json();assert.equal(m.subscription.checkoutEnabled,false);
// A browser-sent identity header is ignored.
assert.equal((await post({},'/api/subscribe',null,{email:'a@x.tw',agree:true}).then(()=>call({},'/api/member',{headers:{'oai-authenticated-user-id':'google:111'}}))).status,401);
// Test secrets + tester list: only the listed Google account gets a checkout, aimed at the test gateway.
const test={NEWEBPAY_MERCHANT_ID:'MS1234567',NEWEBPAY_HASH_KEY:'A'.repeat(32),NEWEBPAY_HASH_IV:'B'.repeat(16),NEWEBPAY_MODE:'test',NEWEBPAY_TEST_USERS:'google:111'};
const mt=await (await call(test,'/api/member',{headers:{cookie:alice}})).json();assert.equal(mt.subscription.checkoutEnabled,true);assert.equal(mt.accountId,'google:111');
const start=await (await post(test,'/api/subscribe',alice,{email:'a@x.tw',agree:true})).json();assert.equal(start.status,'redirect');assert.equal(start.action,'https://ccore.newebpay.com/MPG/period');assert.equal(start.firstAmount,59);
const bob=await login('222');assert.equal((await post(test,'/api/subscribe',bob,{email:'b@x.tw',agree:true})).status,503,'non-tester closed');
assert.equal((await call(test,'/api/subscription/newebpay/notify',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:'Period=00'})).status,400,'garbage notice rejected');
console.log('Cloudflare entry passes subscription routes to NewebPay code: closed without secrets, tester-only in test mode, Google session identity only.');
