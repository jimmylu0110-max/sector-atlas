// 主力收集流程測試（不連網）：未公布不整批問、公布後 5 分鐘內抓完、斷線不耗次數、恢復後自動補。
import fs from 'node:fs';import {DatabaseSync} from 'node:sqlite';
const src=fs.readFileSync('dist/server/index.js','utf8'),cut=src.slice(src.indexOf('function parseMainForce'),src.indexOf('// 排行榜一次讀全市場'));
const sql=new DatabaseSync(':memory:');sql.exec('CREATE TABLE notify_state(key TEXT PRIMARY KEY,value TEXT)');sql.exec('CREATE TABLE tier_days(rule TEXT,date TEXT,payload TEXT)');
const st=(q,a=[])=>({bind:(...b)=>st(q,b),all:async()=>({results:sql.prepare(q).all(...a)}),first:async()=>sql.prepare(q).get(...a)??null,run:async()=>sql.prepare(q).run(...a)});
const db={prepare:q=>st(q),batch:async l=>{for(const x of l)await x.run()}};
const T='2026-12-31',P='2026-12-30',syms=['2330','2317','2454','2603',...Array.from({length:1900},(_,i)=>String(3000+i)).filter(x=>!['2330','2317','2454','2603'].includes(x))].map(x=>x+'.TW');
for(const d of [T,P])sql.prepare('INSERT INTO tier_days VALUES(?,?,?)').run('r',d,JSON.stringify({rows:Object.fromEntries(syms.map(s=>[s,1]))}));
let mode='wait',calls=0,clock=Date.parse(T+'T16:30:00+08:00');
const fetchFake=async u=>{calls++;const a=new URL(u).searchParams,c=a.get('a'),[y,m,d]=a.get('e').split('-').map(Number),want=`${y}/${String(m).padStart(2,'0')}/${String(d).padStart(2,'0')}`;
 if(mode==='down')return new Response('',{status:410});const day=mode==='wait'&&want==='2026/12/31'?'2026/12/30':want;
 return new Response(`主力 (${c}) 最後更新日：${day} 合計買超張數 1,200 合計賣超張數 900`)};
class D extends Date{constructor(...a){a.length?super(...a):super(clock)}static now(){return clock}}
const run=new Function('fetch','Date','tierRule','valid','routedFetch','caches','json',cut+';return {collect:mainForceCollect,reset(){mfCal=null;mfUni=null}}')(fetchFake,D,'r',Number.isFinite,fetchFake,{},x=>x);
const env={DB:db,ASSETS:{fetch:async()=>new Response('',{status:404})}},tick=async()=>{const r=await run.collect(env,{batch:450,conc:14,spread:4});clock+=60e3;return r},n=d=>sql.prepare('SELECT count(*) n FROM main_force_history WHERE date=?').get(d).n,miss=()=>sql.prepare('SELECT count(*) n FROM main_force_miss').get().n;
let bad=0;const ok=(t,c)=>{console.log((c?'✅ ':'❌ ')+t);if(!c)bad++};
for(let i=0;i<8;i++)await tick();ok(`未公布：前一天補齊 ${n(P)} 檔、當天 0 檔、不記失敗（${miss()}）`,n(P)===syms.length&&n(T)===0&&miss()===0);
calls=0;await tick();ok(`未公布時每分鐘只探 ${calls} 次`,calls<=4);
mode='ok';let k=0;while(n(T)<syms.length&&k<20){await tick();k++}ok(`公布後 ${k} 分鐘抓完 ${n(T)} 檔`,n(T)===syms.length&&k<=7);
sql.exec(`DELETE FROM main_force_history WHERE date='${T}'`);sql.exec("INSERT INTO main_force_history SELECT symbol,'"+T+"',payload FROM main_force_history WHERE date='"+P+"' LIMIT 1000");
mode='down';calls=0;for(let i=0;i<60;i++)await tick();ok(`斷線 1 小時：只問 ${calls} 次、不記失敗（${miss()}）、有記錄斷線`,calls<400&&miss()===0&&!!sql.prepare("SELECT value FROM notify_state WHERE key='mf:down'").get());
mode='ok';k=0;while(n(T)<syms.length&&k<40){await tick();k++}ok(`恢復後 ${k} 分鐘內自動補齊 ${n(T)} 檔`,n(T)===syms.length&&k<=25);
for(let i=0;i<11;i++)await tick();ok('斷線記錄已清除',!sql.prepare("SELECT value FROM notify_state WHERE key='mf:down'").get());
process.exit(bad?1:0);
