// 試驗 A／B 通知檢查：把 trialNotify 抽出來，用假資料走過開盤、盤中、預告、收盤、隔天清單。node scripts/check-trial-b-notify.mjs
import fs from 'node:fs';import assert from 'node:assert/strict';
const src=fs.readFileSync('dist/server/index.js','utf8'),i=src.indexOf('async function trialNotify('),body=src.slice(i,src.indexOf('async function notifyScan(',i));
const pf={A:{asOf:'2026-12-28',free:1,market:{above:true},holdings:[],orders:[{symbol:'1101.TW',prevClose:50,maxOpen:51.5}]},
 B:{asOf:'2026-12-28',free:1,market:{above:true,close:100,ma60:95},holdings:[{symbol:'2330.TW',stopPrice:88,ma60:95,lastClose:100},{symbol:'2454.TW',stopPrice:88,ma60:95,lastClose:100}],orders:[{symbol:'2317.TW',prevClose:200,maxOpen:206},{symbol:'2382.TW',prevClose:100,maxOpen:103}]}};
let live={},off={},events=[],state={};
const db={prepare:q=>({bind:(...a)=>({all:async()=>({results:[]}),first:async()=>({value:state[a[0]]}),run:async()=>{state[a[0]]=a[1]},ins:q.includes('alert_events')?a:null}),all:async()=>({results:[{user_id:'u'}]})}),batch:async s=>{for(const x of s)if(x.ins)events.push(x.ins[3])}};
const env={DB:db,ASSETS:{fetch:async r=>{const u=r.url;return Response.json(u.includes('portfolio-b')?pf.B:u.includes('portfolio')?pf.A:{rows:[]})}}};
const F=['price','sessionOpen','sessionDate','status','limitDown'];
const deps={notifyTables:async()=>{},ensureAlertTables:async()=>{},alertAccess:async()=>true,liveObject:()=>({fetch:async()=>Response.json({fields:F,rows:live})}),liveStatuses:['open','closed'],fetchOfficialDailyLimits:async s=>Object.fromEntries(s.filter(x=>off[x]).map(x=>[x,off[x]])),sendPush:async()=>{}};
const fn=new Function(...Object.keys(deps),body+';return trialNotify')(...Object.values(deps));
const go=async t=>{events=[];await fn(env,'https://x',Date.parse('2026-12-29T'+t+':00+08:00'));return events.join('\n')};
const q=(p,o=p)=>[p,o,'2026-12-29',0,80],of=(o,ref)=>({sessionDate:'2026-12-29',officialOpen:o,referencePrice:ref});
live={'1101.TW':q(50),'2330.TW':q(94),'2454.TW':q(91),'2317.TW':q(170,210),'2382.TW':q(85,101)};
off={'1101.TW':of(50,50),'2317.TW':of(210,200),'2382.TW':of(101,100),'2330.TW':of(97,100),'2454.TW':of(92,92)};   // 2454 除息：100 → 92
let m=await go('09:06');console.log(m,'\n');
assert.match(m,/【試驗】今天開盤買進 1 檔.*停損 46.5/);assert.match(m,/【試驗 B】今天開盤買進 1 檔：2382\(2382\) 101（停損 88.88）。開高不追：2317/);
assert.match(m,/【試驗 B】2330\(2330\) 現價 94 已碰到60 日線 95/);assert.doesNotMatch(m,/2454/,'除息日不應誤報');assert.doesNotMatch(m,/2382\(2382\) 現價/,'B 買進當天不檢查出場');
m=await go('13:20');console.log(m,'\n');assert.match(m,/【試驗 B】13:20 預告.*2330/);
live['2330.TW'][0]=96;m=await go('13:36');console.log(m,'\n');assert.match(m,/【試驗 B】收盤確認：收盤已站回、不用賣：2330/);
pf.B.asOf='2026-12-29';pf.A.asOf='2026-12-29';m=await go('23:00');console.log(m);assert.match(m,/【試驗 B】明天開盤依序買（預定 1 檔）：2317\(2317\)≤206.*候補 2382/);assert.match(m,/【試驗】明天開盤依序買/);
pf.B.orders=[];pf.B.market={above:false,close:89,ma60:99};m=await go('23:00');assert.match(m,/【試驗 B】明天不買新股：0050收盤 89 在 60 日線 99 下/);
console.log('✅ 試驗 A／B 通知全部正確');
