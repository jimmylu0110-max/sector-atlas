// Simulates NewebPay 信用卡定期定額 end to end against a real SQLite database.
// No network: provider calls are answered by a local mock using the same AES-256-CBC scheme.
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import crypto from 'node:crypto';
const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');for(const f of fs.readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+f,'utf8'));
function prepared(query,args=[]){const statement=()=>sql.prepare(query);return {bind:(...values)=>prepared(query,values),first:async()=>statement().get(...args)||null,all:async()=>({results:statement().all(...args)}),run:async()=>{const r=statement().run(...args);return {meta:{changes:Number(r.changes)}}}}}
const DB={prepare:prepared,batch:async list=>{sql.exec('BEGIN');try{const out=[];for(const q of list)out.push(await q.run());sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}}};
const KEY='A'.repeat(16)+'B'.repeat(16),IV='C'.repeat(16),MID='MS1234567';
const enc=(obj,key=KEY)=>{const c=crypto.createCipheriv('aes-256-cbc',Buffer.from(key),Buffer.from(IV));return Buffer.concat([c.update(typeof obj==='string'?obj:JSON.stringify(obj)),c.final()]).toString('hex')};
const dec=hex=>{const d=crypto.createDecipheriv('aes-256-cbc',Buffer.from(KEY),Buffer.from(IV));return Buffer.concat([d.update(Buffer.from(hex,'hex')),d.final()]).toString()};
const calls=[];let providerReply=()=>({Status:'SUCCESS',Message:'ok'});
const fakeFetch=async(url,init)=>{const form=new URLSearchParams(init.body);assert.equal(form.get('MerchantID_'),MID);const params=Object.fromEntries(new URLSearchParams(dec(form.get('PostData_'))));calls.push({url:String(url),params});const reply=providerReply(url,params);return new Response(reply.encrypted?JSON.stringify({period:enc(reply.body)}):JSON.stringify(reply))};
const ctx=vm.createContext({Response,Request,URL,Date,console,AbortSignal,URLSearchParams,TextEncoder,TextDecoder,crypto:globalThis.crypto,fetch:fakeFetch});
vm.runInContext(fs.readFileSync('dist/server/index.js','utf8').replace('export default','const worker='),ctx);const fetchWorker=vm.runInContext('worker.fetch',ctx);
const day=ms=>new Date(ms+8*3600000).toISOString().slice(0,10),now=Date.now();
const baseEnv={DB,NEWEBPAY_MERCHANT_ID:MID,NEWEBPAY_HASH_KEY:KEY,NEWEBPAY_HASH_IV:IV,NEWEBPAY_MODE:'test',NEWEBPAY_TEST_USERS:'alice,bob'};
const json=(user,path,body)=>new Request('https://atlas.local'+path,{method:'POST',headers:{'oai-authenticated-user-id':user,origin:'https://atlas.local','content-type':'application/json'},body:JSON.stringify(body)});
const form=(path,period)=>new Request('https://atlas.local'+path,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:'Period='+period});
const member=async(user,env=baseEnv)=>(await fetchWorker(new Request('https://atlas.local/api/member',{headers:{'oai-authenticated-user-id':user}}),env)).json();

// Test mode is closed to everyone not on the tester list.
assert.equal((await fetchWorker(json('mallory','/api/subscribe',{email:'m@x.tw',agree:true}),baseEnv)).status,503);
assert.equal((await member('mallory')).subscription.checkoutEnabled,false);
assert.equal((await fetchWorker(json('alice','/api/subscribe',{email:'a@x.tw',agree:false}),baseEnv)).status,400,'Consent required');
assert.equal((await fetchWorker(json('alice','/api/subscribe',{email:'bad',agree:true}),baseEnv)).status,400,'Email required');

// Intro checkout: NT$59 now, monthly mandate anchored 3 days later.
const start=await (await fetchWorker(json('alice','/api/subscribe',{email:'a@x.tw',agree:true}),baseEnv)).json();
assert.equal(start.action,'https://ccore.newebpay.com/MPG/period');assert.equal(start.fields.MerchantID_,MID);
const sent=Object.fromEntries(new URLSearchParams(dec(start.fields.PostData_)));
assert.equal(sent.PeriodAmt,'29');assert.equal(sent.PeriodType,'M');assert.equal(sent.PeriodStartType,'2');assert.equal(sent.Version,'1.5');assert.equal(sent.PeriodPoint,day(now+14*864e5).slice(8,10));assert.equal(sent.PayerEmail,'a@x.tw');assert.equal(sent.NotifyURL,'https://atlas.local/api/subscription/newebpay/notify');assert.equal(start.firstRenewal,day(now+14*864e5));
const order=start.orderNo;

// Forged or tampered callbacks change nothing.
assert.equal((await fetchWorker(form('/api/subscription/newebpay/notify',enc({Status:'SUCCESS',Result:{MerchantID:MID,MerchantOrderNo:order,PeriodAmt:29,PeriodNo:'P1',DateArray:day(now)}},'Z'.repeat(32))),baseEnv)).status,400);
assert.equal((await fetchWorker(form('/api/subscription/newebpay/notify',enc({Status:'SUCCESS',Result:{MerchantID:MID,MerchantOrderNo:order,PeriodAmt:1,PeriodNo:'P1',DateArray:day(now)}})),baseEnv)).status,400,'Amount must match the stored order');
assert.equal((await fetchWorker(form('/api/subscription/newebpay/notify',enc({Status:'SUCCESS',Result:{MerchantID:'OTHER',MerchantOrderNo:order,PeriodAmt:29,PeriodNo:'P1',DateArray:day(now)}})),baseEnv)).status,400,'Merchant must match');
assert.equal((await member('alice')).subscription.hasAccess,false);

// First AlterAmt attempt is refused (same-day rule); access still starts, change stays pending.
providerReply=()=>({Status:'PER10071',Message:'not yet'});
const created={Status:'SUCCESS',Message:'ok',Result:{MerchantID:MID,MerchantOrderNo:order,PeriodType:'M',PeriodAmt:29,AuthTimes:99,DateArray:[day(now),day(now+14*864e5),day(now+314*864e5)].join(','),PeriodNo:'P2611240001',AuthTime:'20261124001500',TradeNo:'T1',RespondCode:'00'}};
const back=await fetchWorker(form('/api/subscription/newebpay/return',enc(created)),baseEnv);assert.equal(back.status,303);assert.equal(back.headers.get('location'),'/account.html?payment=success');
let a=await member('alice');assert.equal(a.subscription.hasAccess,true);assert.equal(a.subscription.introEligible,false);assert.equal(day(Date.parse(a.subscription.renewalAt)),day(now+14*864e5));assert.equal(a.billing.length,1);assert.equal(a.billing[0].amount,29);
assert.equal(sql.prepare('SELECT alter_status FROM payment_orders WHERE order_no=?').get(order).alter_status,'pending');
assert.equal(calls.at(-1).params.AlterAmt,'299');assert.equal(calls.at(-1).params.PeriodNo,'P2611240001');assert.ok(calls.at(-1).url.endsWith('/MPG/period/AlterAmt'));
// Same notice again (Notify after Return) is idempotent.
assert.equal((await fetchWorker(form('/api/subscription/newebpay/notify',enc(created)),baseEnv)).status,200);assert.equal((await member('alice')).billing.length,1);

// Background retry succeeds later (provider answers with encrypted body).
providerReply=()=>({encrypted:true,body:{Status:'SUCCESS',Message:'ok',Result:{NewNextAmt:299}}});
await ctx.sweepPendingAlters(baseEnv);assert.equal(sql.prepare('SELECT alter_status FROM payment_orders WHERE order_no=?').get(order).alter_status,'done');

// Day-3 renewal of NT$299 extends access; duplicate notice ignored; failed charge does not extend.
const charge=(n,ok=true,amt=299,next=day(now+314*864e5))=>enc({Status:ok?'SUCCESS':'TRA10035',Message:'',Result:{MerchantID:MID,MerchantOrderNo:order,OrderNo:order+'_'+n,TradeNo:'T'+n,AuthDate:day(now),TotalTimes:99,AlreadyTimes:n,AuthAmt:amt,NextAuthDate:next,PeriodNo:'P2611240001'}});
assert.equal((await fetchWorker(form('/api/subscription/newebpay/notify',charge(2)),baseEnv)).status,200);
a=await member('alice');assert.equal(day(Date.parse(a.subscription.renewalAt)),day(now+314*864e5));assert.ok(Date.parse(a.subscription.periodEnd)>now+314*864e5);assert.equal(a.billing.length,2);
await fetchWorker(form('/api/subscription/newebpay/notify',charge(2)),baseEnv);assert.equal((await member('alice')).billing.length,2,'Duplicate charge notice');
const endBefore=(await member('alice')).subscription.periodEnd;
await fetchWorker(form('/api/subscription/newebpay/notify',charge(3,false,299,day(now+614*864e5))),baseEnv);a=await member('alice');assert.equal(a.subscription.periodEnd,endBefore,'Failed charge keeps old end');assert.equal(a.billing[0].kind,'failed');
assert.equal((await fetchWorker(json('alice','/api/subscribe',{email:'a@x.tw',agree:true}),baseEnv)).status,409,'No double subscription while active');

// Cancellation: provider termination failure leaves "requested"; success confirms.
providerReply=()=>({Status:'PER10000',Message:'not enabled'});
let c=await fetchWorker(json('alice','/api/subscription/cancel',{}),baseEnv);assert.equal(c.status,202);assert.equal((await member('alice')).subscription.cancellation,'requested');
providerReply=()=>({Status:'SUCCESS',Message:'ok',Result:{AlterType:'terminate'}});
c=await fetchWorker(json('alice','/api/subscription/cancel',{}),baseEnv);assert.equal(c.status,200);a=await member('alice');assert.equal(a.subscription.cancellation,'confirmed');assert.equal(a.subscription.hasAccess,true,'Paid period remains');assert.equal(calls.at(-1).params.AlterType,'terminate');

// Returning customer: no intro, NT$299 charged at once, monthly on the same date.
sql.prepare("UPDATE subscriptions SET period_end=? WHERE user_id='alice'").run(new Date(now-1000).toISOString());
const again=await (await fetchWorker(json('alice','/api/subscribe',{email:'a@x.tw',agree:true}),baseEnv)).json();const p2=Object.fromEntries(new URLSearchParams(dec(again.fields.PostData_)));assert.equal(p2.PeriodAmt,'299');assert.equal(p2.PeriodPoint,day(now).slice(8,10));

// Notify-before-return (buyer closed the tab): first period notice alone activates and schedules the price change.
const bob=await (await fetchWorker(json('bob','/api/subscribe',{email:'b@x.tw',agree:true}),baseEnv)).json();providerReply=()=>({Status:'PER1',Message:'later'});
assert.equal((await fetchWorker(form('/api/subscription/newebpay/notify',enc({Status:'SUCCESS',Result:{MerchantID:MID,MerchantOrderNo:bob.orderNo,OrderNo:bob.orderNo+'_1',TradeNo:'TB1',AlreadyTimes:1,AuthAmt:29,NextAuthDate:day(now+14*864e5),PeriodNo:'PB'}})),baseEnv)).status,200);
const b=await member('bob');assert.equal(b.subscription.hasAccess,true);assert.equal(b.subscription.introEligible,false);assert.equal(sql.prepare('SELECT alter_status,status FROM payment_orders WHERE order_no=?').get(bob.orderNo).alter_status,'pending');

// Production mode opens only with NEWEBPAY_CHECKOUT=open.
const prod={...baseEnv,NEWEBPAY_MODE:'production'};assert.equal((await fetchWorker(json('carol','/api/subscribe',{email:'c@x.tw',agree:true}),prod)).status,503);
assert.equal((await fetchWorker(json('bob','/api/subscribe',{email:'b@x.tw',agree:true}),{...prod,NEWEBPAY_TEST_USERS:'dave'})).status,503,'Unlisted user stays closed in production');
const trial=await (await fetchWorker(json('dave','/api/subscribe',{email:'d@x.tw',agree:true}),{...prod,NEWEBPAY_TEST_USERS:'dave'})).json();assert.equal(trial.action,'https://core.newebpay.com/MPG/period','Private real-card trial for listed users');
const prodOpen={...prod,NEWEBPAY_CHECKOUT:'open'};const pc=await (await fetchWorker(json('carol','/api/subscribe',{email:'c@x.tw',agree:true}),prodOpen)).json();assert.equal(pc.action,'https://core.newebpay.com/MPG/period');
console.log('NewebPay recurring flow passed: tester-only test mode, consent/email, AES payload, forged/tampered/duplicate rejection, NT$29→NT$299 change with retry, renewals, failed charge, cancellation, notify-before-return, production gate.');
