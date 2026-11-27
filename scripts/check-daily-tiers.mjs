// Runs the daily tier pipeline against real seed files and a simulated TWSE/TPEx feed for later dates.
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
const sql=new DatabaseSync(':memory:');
function prepared(query,args=[]){const st=()=>sql.prepare(query);return {bind:(...v)=>prepared(query,v),first:async()=>st().get(...args)||null,all:async()=>({results:st().all(...args)}),run:async()=>{const r=st().run(...args);return {meta:{changes:Number(r.changes)}}}}}
const DB={prepare:prepared,batch:async l=>{for(const q of l)await q.run()}};
const ASSETS={fetch:async req=>{const p='dist/client'+new URL(req.url).pathname;return fs.existsSync(p)?new Response(fs.readFileSync(p)):new Response('',{status:404})}};
const universe=JSON.parse(fs.readFileSync('dist/client/market-universe.json','utf8'));
let seedRand=7;const rnd=()=>(seedRand=(seedRand*1103515245+12345)%2147483648)/2147483648;
const last={};for(const [s,q]of Object.entries(universe.quotes)){const b=q.bars?.at(-1);if(b)last[s]=b.c}
const holidays=new Set(['2026-10-26']);const simDays={};
function simDay(date){if(simDays[date])return simDays[date];const rows={};for(const s of Object.keys(last)){const drift=(s.charCodeAt(0)+s.charCodeAt(2))%7===0?0.012:0;let c=last[s]*(1+drift+(rnd()-.5)*.04);let ref=last[s];if(s==='1101.TW'&&date==='2026-11-04'){ref=last[s]-1;c=ref*1.01}rows[s]={o:last[s],h:Math.max(c,last[s])*1.01,l:Math.min(c,last[s])*.99,c,v:1e6+rnd()*5e6,ref};last[s]=c}return simDays[date]=rows}
const table=(date,ex)=>{if(holidays.has(date))return {stat:'很抱歉，沒有符合條件的資料!'};const rows=simDay(date),f=ex==='TWSE'?['證券代號','證券名稱','成交股數','成交筆數','成交金額','開盤價','最高價','最低價','收盤價','漲跌(+/-)','漲跌價差']:['代號','名稱','收盤','漲跌','開盤','最高','最低','成交股數','成交金額(元)'];
 const data=Object.entries(rows).filter(([s])=>ex==='TWSE'?s.endsWith('.TW'):s.endsWith('.TWO')).map(([s,r])=>{const code=s.split('.')[0],chg=r.c-r.ref;return ex==='TWSE'?[code,'x',String(Math.round(r.v)),'1',String(Math.round(r.v*r.c)),r.o.toFixed(2),r.h.toFixed(2),r.l.toFixed(2),r.c.toFixed(2),chg<0?'<p style=color:green>-</p>':'+',Math.abs(chg).toFixed(2)]:[code,'x',r.c.toFixed(2),chg.toFixed(2),r.o.toFixed(2),r.h.toFixed(2),r.l.toFixed(2),String(Math.round(r.v)),String(Math.round(r.v*r.c))]});
 return {date:date.replaceAll('-',''),tables:[{fields:f,data}]}};
const calls={bars:0,flows:0,margin:0};
const fakeFetch=async url=>{url=decodeURIComponent(String(url));const m=url.match(/date=([0-9/]+)/);const raw=m?decodeURIComponent(m[1]).replaceAll('/',''):'';const date=raw.slice(0,4)+'-'+raw.slice(4,6)+'-'+raw.slice(6);
 if(url.includes('MI_INDEX')){calls.bars++;return Response.json(table(date,'TWSE'))}
 if(url.includes('dailyQuotes')){calls.bars++;return Response.json(table(date,'TPEx'))}
 if(url.includes('/fund/T86')){calls.flows++;if(holidays.has(date))return Response.json({stat:'no'});const codes=Object.keys(last).filter(s=>s.endsWith('.TW')).map(s=>s.split('.')[0]);return Response.json({date:raw,fields:['證券代號','證券名稱','外陸資買賣超股數(不含外資自營商)','投信買賣超股數','自營商買賣超股數','三大法人買賣超股數'],data:codes.map(c=>{const f=Math.round((rnd()-.4)*1e5),t=Math.round((rnd()-.45)*1e4),d=Math.round((rnd()-.5)*1e3);return [c,'x',String(f),String(t),String(d),String(f+t+d)]})})}
 if(url.includes('insti/dailyTrade')){calls.flows++;const codes=Object.keys(last).filter(s=>s.endsWith('.TWO')).map(s=>s.split('.')[0]);const fields=['代號','名稱',...Array(21).fill('x'),'三大法人買賣超股數合計'];fields[4]='買賣超股數';fields[13]='買賣超股數';return Response.json({date:raw.slice(0,4)+'/'+raw.slice(4,6)+'/'+raw.slice(6),tables:[{fields,data:codes.map(c=>{const r=Array(24).fill('0');r[0]=c;const f=Math.round((rnd()-.4)*1e4),t=Math.round((rnd()-.45)*1e3);r[4]=String(f);r[13]=String(t);r[22]='0';r[23]=String(f+t);return r})}]})}
 if(url.includes('MI_MARGN')||url.includes('margin/balance')){calls.margin++;const tw=url.includes('MI_MARGN');const codes=Object.keys(last).filter(s=>tw?s.endsWith('.TW'):s.endsWith('.TWO')).map(s=>s.split('.')[0]);return Response.json({date:raw,tables:[{fields:tw?['代號','名稱','今日餘額']:['代號','名稱','資餘額'],data:codes.map(c=>[c,'x',String(Math.round(1000+rnd()*100))])}]})}
 return new Response('{}',{status:404})};
const mem=new Map();const caches={default:{match:async k=>mem.get(k.url)?.clone(),put:async(k,v)=>mem.set(k.url,v.clone())}};
const ctx=vm.createContext({Response,Request,URL,Date,console,AbortSignal,URLSearchParams,TextEncoder,TextDecoder,crypto:globalThis.crypto,fetch:fakeFetch,caches,setTimeout});
vm.runInContext(fs.readFileSync('dist/server/index.js','utf8').replace('export default','const worker='),ctx);
const env={DB,ASSETS};const realNow=Date.now;
// Pretend it is 2026-11-25 18:00 Taipei.
ctx.Date.now=()=>Date.parse('2026-11-25T10:00:00Z');
let rounds=0,status;const t0=performance.now();
do{status=await ctx.runTierPipeline(env,'https://atlas.local',6);rounds++}while(['advanced'].includes(status.status)&&rounds<40);
const ms=performance.now()-t0;
console.log('pipeline',status,'rounds',rounds,'ms',Math.round(ms),'calls',calls);
const days=sql.prepare('SELECT date,length(payload) AS n FROM tier_days ORDER BY date').all();
console.log('days',days.length,days[0]?.date,days.at(-1)?.date,'max payload KB',Math.round(Math.max(...days.map(d=>d.n))/1024));
assert.ok(sql.prepare("SELECT status FROM tier_calendar WHERE date='2026-10-26'").get(),'holiday recorded');
assert.equal(days.at(-1).date,'2026-11-25');
const res=await ctx.dailyTiersResponse(new Request('https://atlas.local/api/daily-tiers'),env,null);const api=await res.json();
assert.equal(api.status,'ok');const rows=Object.values(api.rows);
const tierCounts=[0,1,2,3,4].map(k=>rows.filter(r=>r.t.tier===k).length);console.log('tech tier counts',tierCounts,'chip',[0,1,2,3,4].map(k=>rows.filter(r=>r.c.tier===k).length));
assert.ok(tierCounts[0]>=5&&tierCounts[0]<=8,'leading tier size within buffer');
assert.ok(rows.filter(r=>Number.isInteger(r.t.tier)).length<=230);
const withCont=rows.filter(r=>Number.isFinite(r.cont?.score));console.log('continuity scored',withCont.length,'focus',api.focus.length,api.focus.slice(0,5));
assert.ok(withCont.length>500,'continuity available after 20 ranked days');
console.log('stages',Object.entries(rows.reduce((m,r)=>(m[r.stage]=(m[r.stage]||0)+1,m),{})));
// Pure logic checks
assert.equal(ctx.tierFor(22,1),1,'exit buffer keeps 前段');assert.equal(ctx.tierFor(26,1),2);assert.equal(ctx.tierFor(22,0),1,'leader falling to 22 lands in 前段 by buffer');assert.equal(ctx.tierFor(240,4),null);
let s=null;s=ctx.tierAdvance(s,1);s=ctx.tierAdvance(s,1);s=ctx.tierAdvance(s,3);assert.equal(JSON.stringify(s[1]),'[2,1]','one miss keeps streak');s=ctx.tierAdvance(s,1);assert.equal(JSON.stringify(s[1]),'[3,2]','recovered, marked');s=ctx.tierAdvance(s,3);s=ctx.tierAdvance(s,3);assert.equal(JSON.stringify(s[1]),'[0,0]','two misses reset');
assert.equal(ctx.tierMove(4,2),'jump');assert.equal(ctx.tierMove(2,1),'up');assert.equal(ctx.tierMove(null,4),'new');
// Ex-rights: synthetic 1101 dividend on 2026-11-04 must not appear as a price gap after adjustment.
const seeds=await ctx.tierSeeds(env,'https://atlas.local');for(const d of ['2026-11-03','2026-11-04']){const b=JSON.parse(sql.prepare('SELECT payload FROM tier_bars WHERE date=?').get(d).payload)['1101.TW'];seeds.bars['1101.TW'].set(d,{date:d,o:b[0],h:b[1],l:b[2],c:b[3],v:b[4],t:b[5],ref:b[6]})}
const adj=ctx.tierAdjustedBars(seeds.bars['1101.TW'],'2026-11-04');const a=adj.at(-2).c,bb=adj.at(-1).c;assert.ok(Math.abs(bb/a-1)<.03,'adjusted close continuous across ex-dividend');
// Idempotent: another run changes nothing.
assert.equal((await ctx.runTierPipeline(env,'https://atlas.local')).status,'current');
{const ls=rows.map(r=>r.ls).filter(Number.isFinite);assert.ok(ls.length>0&&ls.every(v=>v>=0&&v<=100),'launch score 0-100');const ord={double:0,tech:1,chip:2};for(let i=1;i<api.focus.length;i++){const a=api.focus[i-1],b=api.focus[i];if(a.kind===b.kind)assert.ok((a.ls??-1)>=(b.ls??-1),'focus sorted by launch score')}}
{const weeks=Array.from({length:40},(_,i)=>({date:new Date(Date.UTC(2026,0,2+7*i)).toISOString().slice(0,10),v:50+i*0.1}));const at=weeks.at(-1).date;
assert.equal(ctx.tierHolderPercentile(weeks,at),100,'holder share at a one-year high scores 100');
assert.equal(ctx.tierHolderPercentile(weeks.map((w,i)=>({...w,v:60-i*0.1})),at),0,'one-year low scores 0');
assert.equal(ctx.tierHolderPercentile(weeks.slice(0,20),weeks[19].date),null,'fewer than 26 weeks is not scored');
assert.equal(ctx.tierHolderPercentile(weeks,'2026-12-31'),null,'stale holder data is not scored')}
console.log('Daily tiers passed: holiday skip, gap backfill, hysteresis tiers, one-day grace, ex-rights adjustment, continuity after 20 days, focus list, idempotent.');
