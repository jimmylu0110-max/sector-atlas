// 提醒通知：權限、上限、新增／刪除、已讀，以及排程檢查（模擬行情）。
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
const sql=new DatabaseSync(':memory:');for(const f of fs.readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+f,'utf8'));
function prepared(query,args=[]){const st=()=>sql.prepare(query);return {bind:(...v)=>prepared(query,v),first:async()=>st().get(...args)||null,all:async()=>({results:st().all(...args)}),run:async()=>st().run(...args)}}
const DB={prepare:prepared,batch:async qs=>{for(const q of qs)await q.run()}};
const sent=[];const ctx=vm.createContext({Response,Request,URL,Date,console,AbortSignal,URLSearchParams,setTimeout,crypto,btoa,TextEncoder,fetch:async(u,o)=>{sent.push([u,o]);return new Response(null,{status:201})}});vm.runInContext(fs.readFileSync('dist/server/index.js','utf8').replace('export default','const worker='),ctx);
const fetchWorker=vm.runInContext('worker.fetch',ctx),checkAlerts=vm.runInContext('checkAlerts',ctx);
const live={price:1500,changePct:3.2,status:0};
const MARKET_LIVE={idFromName:()=>1,get:()=>({fetch:async()=>Response.json({fields:['price','asOf','changePct','currentVolume','sessionOpen','sessionHigh','sessionLow','referencePrice','limitUp','limitDown','status','sessionDate'],statuses:['open','stale','closed','no_trade','preopen'],rows:{'2330.TW':[live.price,0,live.changePct,1,0,0,0,0,0,0,live.status,'x']}})})};
const env={DB,MARKET_LIVE,SITE_OWNERS:'google:owner',ASSETS:{fetch:async()=>new Response('{}')}};
const call=(user,method='GET',body,q='')=>fetchWorker(new Request('https://atlas.local/api/alerts'+q,{method,headers:{'oai-authenticated-user-id':user,...(method!=='GET'?{origin:'https://atlas.local','content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),env).then(async r=>({status:r.status,data:await r.json()}));
let r=await call('google:free','POST',{symbol:'2330.TW',kind:'price_above',threshold:1400});assert.equal(r.status,402,'free users cannot add');
r=await call('google:owner','POST',{symbol:'2330.TW',name:'台積電',kind:'price_above',threshold:1400});assert.equal(r.status,200);assert.equal(r.data.alerts.length,1);assert.equal(r.data.access,true);
r=await call('google:owner','POST',{symbol:'bad',kind:'price_above',threshold:1});assert.equal(r.status,400);
r=await call('google:owner','POST',{symbol:'2330.TW',kind:'change_down',threshold:5});
await checkAlerts(env,'https://atlas.local');
r=await call('google:owner');assert.equal(r.data.events.length,1,'only price alert fires');assert.equal(r.data.unread,1);assert.match(r.data.events[0].message,/台積電 股價 1,500/);
await checkAlerts(env,'https://atlas.local');r=await call('google:owner');assert.equal(r.data.events.length,1,'once per day');
live.status=2;live.changePct=-6;await checkAlerts(env,'https://atlas.local');r=await call('google:owner');assert.equal(r.data.events.length,1,'closed market does not fire');
r=await call('google:owner','POST',{},'?read=1');assert.equal(r.data.unread,0);
r=await call('google:other');assert.equal(r.data.alerts.length,0,'users only see their own');
const id=(await call('google:owner')).data.alerts[0].id;await call('google:other','DELETE',null,'?id='+id);assert.equal((await call('google:owner')).data.alerts.length,2,'cannot delete others');
r=await call('google:owner','DELETE',null,'?id='+id);assert.equal(r.data.alerts.length,1);
r=await call('google:owner','POST',{symbol:'2330.TW',kind:'price_touch',threshold:1600});assert.equal(r.data.alerts[0].kind,'price_above');r=await call('google:owner','POST',{symbol:'2330.TW',kind:'price_touch',threshold:1000});assert.equal(r.data.alerts[0].kind,'price_below');
console.log('Alerts passed: member gate, owner access, validation, once-per-day firing, market-closed skip, read state, per-user isolation.');

// 推播：訂閱、送出帶 VAPID 簽章的空推播、可驗證簽章
const push=(user,method,body,path='/api/push/subscribe',q='')=>fetchWorker(new Request('https://atlas.local'+path+q,{method,headers:{'oai-authenticated-user-id':user,...(method!=='GET'?{origin:'https://atlas.local','content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),env).then(async r=>({status:r.status,data:await r.json()}));
assert.equal((await push('google:owner','POST',{endpoint:'https://evil.example/x'})).status,400,'only known push services');
r=await push('google:owner','POST',{endpoint:'https://fcm.googleapis.com/fcm/send/abc'});assert.equal(r.data.devices,1);
const key=(await fetchWorker(new Request('https://atlas.local/api/push/key'),env).then(r=>r.json())).key;
r=await push('google:owner','POST',{}, '/api/push/test');assert.equal(r.data.sent,1);
const [u,o]=sent.at(-1);assert.equal(u,'https://fcm.googleapis.com/fcm/send/abc');const m=o.headers.Authorization.match(/^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/);assert.ok(m);assert.equal(m[4],key);
const dec=x=>Uint8Array.from(Buffer.from(x.replace(/-/g,'+').replace(/_/g,'/'),'base64'));
const pub=await crypto.subtle.importKey('raw',dec(key),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
assert.ok(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pub,dec(m[3]),new TextEncoder().encode(m[1]+'.'+m[2])),'VAPID signature verifies');
assert.equal(JSON.parse(Buffer.from(m[2],'base64url')).aud,'https://fcm.googleapis.com');
console.log('Push passed: endpoint allow-list, subscribe, VAPID-signed empty push with valid ES256 signature.');
