// 財報／新聞通知：開關、自選股過濾、基準（不把舊財報當新公布）、去重、推播。
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
const sql=new DatabaseSync(':memory:');for(const f of fs.readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+f,'utf8'));
sql.exec('CREATE TABLE IF NOT EXISTS user_preferences (user_id TEXT NOT NULL, pref_key TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY(user_id,pref_key))');
function prepared(query,args=[]){const st=()=>sql.prepare(query);return {bind:(...v)=>prepared(query,v),first:async()=>st().get(...args)||null,all:async()=>({results:st().all(...args)}),run:async()=>st().run(...args)}}
const DB={prepare:prepared,batch:async qs=>{for(const q of qs)await q.run()}};
const pushes=[];const ctx=vm.createContext({Response,Request,URL,Date,console,AbortSignal,URLSearchParams,setTimeout,crypto,btoa,TextEncoder,fetch:async(u,o)=>{pushes.push(u);return new Response(null,{status:201})}});
vm.runInContext(fs.readFileSync('dist/server/index.js','utf8').replace('export default','const worker='),ctx);
const fetchWorker=vm.runInContext('worker.fetch',ctx),scan=vm.runInContext('notifyScan',ctx);
const now=Date.now(),tw=t=>new Date(t+8*3600e3).toISOString(),day=tw(now).slice(0,10),hm=tw(now+60e3).slice(11,16);
let files={},ver=1;
const setFiles=()=>{files={'/stock-directory.json':{rows:[{symbol:'2330',name:'台積電',yahoo:'2330.TW'},{symbol:'2317',name:'鴻海',yahoo:'2317.TW'}]},
 '/data/news/announcements.json':{rows:{'2330':[{id:'a1',date:day,time:hm,title:'公告本公司董事會通過第三季財務報告'}],'2317':[{id:'a2',date:day,time:hm,title:'鴻海重大訊息'}]}},
 '/data/news/headlines.json':{rows:{'2330':{rows:[{title:'台積電新聞一',source:'https://news.example/x',time:now+60e3}]}}},
 '/data/mops/latest.json':{rows:{'2330':{'2026Q2':{eps:1}}}},'/monthly-revenue.json':{rows:{'2330':[{date:'2026-10-31',revenue:100,mom:1,yoy:2}]}}}};setFiles();
const env={DB,SITE_OWNERS:'google:owner',ASSETS:{fetch:async r=>{const p=new URL(r.url).pathname;return files[p]?new Response(JSON.stringify(files[p]),{headers:{etag:'"'+p+ver+'"'}}):new Response('',{status:404})}}};
const call=(user,method='GET',body,q='')=>fetchWorker(new Request('https://atlas.local/api/alerts'+q,{method,headers:{'oai-authenticated-user-id':user,origin:'https://atlas.local',...(body?{'content-type':'application/json'}:{})},body:body?JSON.stringify(body):undefined}),env,{waitUntil(){}});
await sql.exec("INSERT INTO user_preferences VALUES('google:owner','watch:2330.TW','true'),('google:owner','watch:2317.TW','false')");
// push subscription so sendPush has a target
await call('google:owner');sql.exec("CREATE TABLE IF NOT EXISTS push_subs (endpoint TEXT PRIMARY KEY,user_id TEXT,p256dh TEXT,auth TEXT,created_at TEXT)");
assert.equal((await (await call('google:free','POST',{reports:true},'?notify=1')).json()).status,'members_only');
let d=await (await call('google:owner','POST',{reports:true,news:false},'?notify=1')).json();assert.deepEqual(d.notify,{reports:true,news:false,trial:false});
let r=await scan(env,'https://atlas.local');
let ev=(await (await call('google:owner')).json()).events;
assert.equal(ev.length,1,'only the 2330 financial-report announcement (news off, 2317 not watched, baseline for Q/revenue)');assert.match(ev[0].message,/^【財報】台積電\(2330\)/);
r=await scan(env,'https://atlas.local');assert.equal((await (await call('google:owner')).json()).events.length,1,'no duplicates on rescan');
// new quarter + new revenue month appear
files['/data/mops/latest.json'].rows['2330']['2026Q3']={eps:2.5};files['/monthly-revenue.json'].rows['2330'].push({date:'2026-11-30',revenue:120,mom:20,yoy:30});ver++;
await call('google:owner','POST',{reports:true,news:true},'?notify=1');
r=await scan(env,'https://atlas.local');ev=(await (await call('google:owner')).json()).events.map(e=>e.message);
assert.ok(ev.some(m=>/公布 2026Q3 財報：EPS 2.5/.test(m)),ev.join('|'));assert.ok(ev.some(m=>/【營收】台積電\(2330\) 11月營收 120.0 億/.test(m)));
assert.ok(ev.some(m=>/【新聞】台積電\(2330\) 台積電新聞一/.test(m)),'news on now');assert.ok(!ev.some(m=>/鴻海/.test(m)));
const sym=await (await fetchWorker(new Request('https://atlas.local/api/notify-symbols'),env,{waitUntil(){}})).json();assert.deepEqual(sym.symbols,['2330.TW']);
console.log('PASS: notify settings, members only, watchlist filter, baseline, dedupe, quarterly/revenue/news events, news symbols');
