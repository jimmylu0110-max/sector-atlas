// MarketLive Durable Object: background ticks, compact rows, deltas, retained prices.
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
let calls=0,price=100,blankPrice=false;
const mis=url=>{calls++;const ch=decodeURIComponent(new URL(url).searchParams.get('ex_ch')).split('|');const now=new Date(Date.now()+8*3600e3),d=now.toISOString().slice(0,10).replaceAll('-',''),t=now.toISOString().slice(11,19);
 return {msgArray:ch.map((c,i)=>{const [ex,rest]=c.split('_'),code=rest.split('.')[0];return {c:code,ex,d,t,z:blankPrice&&code==='1101'?'-':String(price+i*0.5),y:'99',u:'109',w:'89',o:'99.5',h:'101',l:'98',v:'1234'}})}};
const fakeFetch=async(url)=>{url=String(url);if(url.includes('mis.twse.com.tw'))return Response.json(mis(url));throw Error('unexpected '+url)};
const ctx=vm.createContext({Response,Request,URL,Date,console,AbortSignal,URLSearchParams,TextEncoder,TextDecoder,crypto:globalThis.crypto,fetch:fakeFetch,caches:{default:{match:async()=>null,put:async()=>{}}},setTimeout,Intl});
vm.runInContext(fs.readFileSync('dist/server/index.js','utf8').replace('export default','const worker='),ctx);
const Live=vm.runInContext('worker.MarketLive',ctx);
const store=new Map();let alarm=null;
const state={storage:{get:async k=>store.get(k),put:async(k,v)=>store.set(k,structuredClone(v)),getAlarm:async()=>alarm,setAlarm:async t=>{alarm=t}}};
const directory={rows:['1101','1102','2330','2317','6488'].map((c,i)=>({yahoo:c+(i===4?'.TWO':'.TW')}))};
const env={ASSETS:{fetch:async()=>Response.json(directory)}};
const live=new Live(state,env);
let r=await (await live.fetch(new Request('https://x/api/live-snapshot'))).json();
assert.equal(r.status,'ok');assert.equal(r.full,true);assert.equal(r.count,5);assert.deepEqual(r.fields.at(-1),'sessionDate');
const v1=r.version,iPrice=r.fields.indexOf('price');assert.equal(r.rows['1101.TW'][iPrice],100);assert.equal(r.rows['6488.TWO'][iPrice],102);
// no change -> empty delta
r=await (await live.fetch(new Request('https://x/api/live-snapshot?since='+v1))).json();assert.equal(Object.keys(r.rows).length,0);
// a tick with new prices on one slice -> only changed rows in the delta
price=101;await live.tick(false);r=await (await live.fetch(new Request('https://x/api/live-snapshot?since='+v1))).json();
assert.ok(r.version>v1);assert.ok(Object.keys(r.rows).length>0,'tick updates rows');
// a stock with no trade in this snapshot keeps its last price
blankPrice=true;price=105;await live.tick(true);r=await (await live.fetch(new Request('https://x/api/live-snapshot'))).json();
assert.ok(r.rows['1101.TW'][iPrice]<105,'retains last traded price, got '+JSON.stringify(r.rows['1101.TW']));assert.ok(r.rows['2330.TW'][iPrice]>=105,'traded stocks take the new price');
// a stale client version (e.g. object restarted) gets a full snapshot
r=await (await live.fetch(new Request('https://x/api/live-snapshot?since=999999'))).json();assert.equal(r.full,true);assert.equal(Object.keys(r.rows).length,5);
// persisted snapshot survives a restart
await live.persist();const again=new Live(state,env);r=await (await again.fetch(new Request('https://x/api/live-snapshot'))).json();assert.equal(r.count,5);
// Upstream relay: TWSE/TPEx/TDCC go through the pinned live object; MIS and other hosts go direct.
{const relayed=[];ctx.__stub={get:()=>({fetch:async req=>{const q=await req.json();relayed.push(q.url);return new Response('{"ok":1}',{headers:{'x-egress':'ok','content-type':'application/json'}})}}),idFromName:n=>n};
 vm.runInContext('globalThis.__liveDirect=false;liveEnvRef={MARKET_LIVE:__stub}',ctx);
 const rf=vm.runInContext('routedFetch',ctx);
 const a=await (await rf('https://www.tpex.org.tw/www/zh-tw/insti/dailyTrade?x=1')).json();assert.equal(a.ok,1);
 await rf('https://www.twse.com.tw/rwd/zh/fund/T86?date=20261126');
 await rf('https://mis.twse.com.tw/stock/api/getStockInfo.jsp?ex_ch=tse_2330.tw&json=1');
 assert.deepEqual(relayed,['https://www.tpex.org.tw/www/zh-tw/insti/dailyTrade?x=1','https://www.twse.com.tw/rwd/zh/fund/T86?date=20261126'],'only TWSE/TPEx/TDCC are relayed');
 vm.runInContext('globalThis.__liveDirect=true;liveEnvRef=null',ctx)}
console.log('Live market: full + delta snapshots, half-market ticks, retained prices, restart recovery passed');
