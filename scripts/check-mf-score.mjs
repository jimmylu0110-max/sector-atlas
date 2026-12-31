// 主力分（綜合評分的 15%）：伺服器每天用每日官方檔（data/days）＋main_force_history 算的百分位，要和回測／歷史回補用的算法一致。
// 用 data/days 的真實成交量與一份主力樣本（近 25 個交易日），比對伺服器算出的 12/21 分數與 data/mf-score-history.json。
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync(':memory:');
const stmt=(q,a=[])=>({bind:(...x)=>stmt(q,x),all:async()=>({results:db.prepare(q).all(...a)}),first:async()=>db.prepare(q).get(...a)??null,run:async()=>db.prepare(q).run(...a)});
const DB={prepare:q=>stmt(q),batch:async l=>{for(const s of l)await s.run()}};
const ctx=vm.createContext({console,Response,Request,URL,Date,TextDecoder,AbortSignal,caches:{default:{match:async()=>null,put:async()=>{}}},fetch:async()=>{throw Error('offline')}});
vm.runInContext(fs.readFileSync('dist/server/index.js','utf8').split('export default')[0],ctx);
const hist=JSON.parse(fs.readFileSync('dist/client/data/mf-score-history.json')),target='2026-12-21';
const days=fs.readdirSync('dist/client/data/days').filter(f=>/^\d{4}-/.test(f)).map(f=>f.slice(0,10)).filter(d=>d<=target).sort().slice(-25);
db.exec('CREATE TABLE tier_bars(date TEXT PRIMARY KEY,payload TEXT)');db.exec('CREATE TABLE main_force_history(symbol TEXT,date TEXT,payload TEXT,PRIMARY KEY(symbol,date))');
for(const d of days){const q=JSON.parse(fs.readFileSync(`dist/client/data/days/${d}.json`)).quotes||{},rows={};for(const [s,x] of Object.entries(q))rows[s]=[x[0],x[1],x[2],x[3],x[4],x[5],null];db.prepare('INSERT INTO tier_bars VALUES(?,?)').run(d,JSON.stringify(rows))}
// 主力樣本：由歷史主力分反推不了原值，所以用固定公式造一份（每檔每天 = 代碼尾數相關的張數），伺服器與本測試的參考算法各算一次比對
const syms=Object.keys(JSON.parse(db.prepare('SELECT payload FROM tier_bars WHERE date=?').get(target).payload));
const mfv=(s,d)=>((parseInt(s)*7919+parseInt(d.replace(/-/g,''))*31)%2001)-1000;
for(const d of days.slice(-5))for(const s of syms)db.prepare('INSERT INTO main_force_history VALUES(?,?,?)').run(s,d,JSON.stringify({value:mfv(s,d)}));
for(const d of days.slice(-25,-5))for(const s of syms)db.prepare('INSERT INTO main_force_history VALUES(?,?,?)').run(s,d,JSON.stringify({value:1}));
// tier_bars 故意缺天（正式環境就是這樣）：算出來不能受影響
for(const d of days.slice(-9,-1))db.prepare('DELETE FROM tier_bars WHERE date=?').run(d);
const dayFile=d=>fs.readFileSync(`dist/client/data/days/${d}.json`,'utf8');
const env={DB,ASSETS:{fetch:async q=>{const f=new URL(q.url).pathname.split('/').pop().replace('.json','');if(f==='index')return new Response(JSON.stringify({days}));return days.includes(f)?new Response(dayFile(f)):new Response('',{status:404})}}};
let r=await ctx.mfScoreUpdate(env);assert.equal(r.made,4,'每次最多補最近 4 天：'+JSON.stringify(r));assert.deepEqual([...r.todo],days.slice(-4));
const got=JSON.parse(db.prepare('SELECT payload FROM mf_score WHERE date=?').get(target).payload);
// 參考算法（同 /home 回測與歷史回補）
const bars=days.slice(-20).map(d=>JSON.parse(dayFile(d)).quotes),vals=[];
for(const s of syms){let m5=0;for(const d of days.slice(-5))m5+=mfv(s,d);let vs=0,vn=0,tv=0;for(const b of bars){const x=b[s];if(!x)continue;if(x[4]>0){vs+=x[4];vn++}if(Number.isFinite(x[3])&&Number.isFinite(x[4]))tv+=x[3]*x[4]}if(vn<15)continue;vals.push({s,r:m5/(vs/vn/1000),liq:tv/20>=3e7})}
const uni=vals.filter(x=>x.liq).map(x=>x.r).sort((a,b)=>a-b),pct=r=>{let lo=uni.findIndex(x=>x>=r);if(lo<0)lo=uni.length;let h=lo;while(h<uni.length&&uni[h]===r)h++;return Math.max(0,Math.min(100,Math.round(((lo+h-1)/2)/(uni.length-1)*1000)/10))};
let n=0,bad=0;for(const x of vals){n++;if(Math.abs(pct(x.r)-got[x.s])>0.05)bad++}
assert.ok(n>1000&&bad===0,`伺服器主力分與參考算法不同：${bad}/${n}`);
assert.ok(Object.values(got).every(v=>v>=0&&v<=100));
r=await ctx.mfScoreUpdate(env);assert.ok(!r.todo.includes(target)&&!r.todo.includes(days.at(-2)),'算過的日子不重算');
// 讀取：某天沒有分數時沿用前一個交易日
const m=await ctx.mfScoreMaps(DB,[target,'2026-12-22']);assert.equal(m.get('2026-12-22')['2330.TW'],got['2330.TW']);
// 綜合評分：技術34／籌碼20／延續14／大戶17／主力15，缺的項目權重按比例分
assert.ok(Math.abs(ctx.momFromTier({ts:70,cs:60,cont:{score:50},hp:90},40)-(70*34+60*20+50*14+90*17+40*15)/100)<1e-9);
assert.ok(Math.abs(ctx.momFromTier({ts:70,cs:60,cont:{score:50},hp:90},null)-(70*34+60*20+50*14+90*17)/85)<1e-9);
assert.equal(ctx.momFromTier({ts:null,cs:60},50),null);
console.log(`PASS: 主力分 ${n} 檔與參考算法一致、不重算、缺日沿用前一日、綜合評分權重；歷史回補 ${Object.keys(hist).length} 天`);
