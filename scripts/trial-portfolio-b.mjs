// 「試驗 B」：熱門題材＋中長期線型，只抱 3 檔的模擬帳戶（和試驗 A 分開記帳）。每天收盤後更新一次，同一天重跑不會重複處理。
// 用法：node scripts/trial-portfolio-b.mjs
//   驗證用：REPLAY_FROM=2026-01-01 REPLAY_TO=2026-12-24 OUT=/tmp/b.json node scripts/trial-portfolio-b.mjs （從空帳戶重播歷史，對照 scripts/backtest/theme）
// 規則（同 scripts/backtest/theme，slots=3）：
//  - 大盤：0050 收盤在 60 日線上才買新股
//  - 題材：網站產業分組（至少 4 檔）成員近 60 日漲幅中位數最高的 5 組，且近 20 日中位數 > 0
//  - 個股：收盤 > 60 日線 > 120 日線、120 日線比 20 天前高；近 60 天至少 85% 收在 60 日線上；離 20 日線不超過 10%；20 日均成交額 ≥ 5000 萬
//  - 依近 120 日漲幅排序，隔天開盤買；開盤比參考價高超過 3% 不追，換下一檔；每檔 1/3 資金
//  - 買進隔天起，收盤 ≤ 買進價 -12% 或跌破 60 日線就用收盤價賣；收盤鎖跌停賣不掉就下個交易日開盤賣
//  - 價格都用官方參考價還原除權息；持股遇除權息時，買進價與股數同步調整（等於股息再投入）
import fs from 'node:fs';import path from 'node:path';
const DATA=path.resolve('dist/client/data'),OUT=process.env.OUT||path.join(DATA,'trial','portfolio-b.json');
const RF=process.env.REPLAY_FROM||'',RT=process.env.REPLAY_TO||'9999';
const FIRST_SIGNAL=RF||'2026-12-24';      // 第一次選股的收盤日 → 12/28 開盤是第一個買進日
const SLOTS=3,HOT=5,CAPITAL=1_000_000,FEE=0.001425,TAX=0.003,STOP=0.12,GAP=0.03,LIQ=5e7,SUPPORT=0.85,EXT=0.10,SPARE=24;
const readJson=p=>{try{return JSON.parse(fs.readFileSync(p,'utf8'))}catch{return null}};
const r2=x=>x==null?null:Math.round(x*100)/100,med=a=>{const s=a.slice().sort((x,y)=>x-y);return s[s.length>>1]};

// ---- 日線：data/long（歷史）＋ data/days（官方每日，優先）
const days=fs.readdirSync(path.join(DATA,'days')).filter(f=>/^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().map(f=>readJson(path.join(DATA,'days',f))).filter(d=>d?.date&&d.quotes&&d.complete!==false);
const groups=(readJson(path.join(DATA,'industry-members.json'))?.groups||[]);if(!groups.length){console.log('沒有產業成員名單，先不處理');process.exit(1)}
const old=!RF&&readJson(OUT);
const want=new Set(['0050',...groups.flatMap(g=>g.members),...(old?.holdings||[]).map(h=>h.symbol.split('.')[0]),...(old?.orders||[]).map(o=>o.symbol.split('.')[0])]);
const suffix=new Map(),S=new Map();
for(const d of days)for(const s of Object.keys(d.quotes))suffix.set(s.split('.')[0],s);
for(const c of want){const map=new Map();
 for(const b of readJson(path.join(DATA,'long',c+'.json'))?.bars||[])map.set(b[0],{date:b[0],o:b[1],h:b[2],l:b[3],c:b[4],t:b[4]*b[5],ref:b[6]});
 const sym=suffix.get(c);if(sym)for(const d of days){const q=d.quotes[sym];if(q)map.set(d.date,{date:d.date,o:q[0],h:q[1],l:q[2],c:q[3],t:q[5]||q[3]*q[4],ref:q[6]})}
 const a=[...map.values()].filter(b=>b.c>0&&b.o>0).sort((x,y)=>x.date<y.date?-1:1);if(!a.length)continue;
 // adj[i]：第 i 天除權息的調整比例（參考價 ÷ 前一天收盤），沒有除權息＝1
 for(let i=1;i<a.length;i++)if(!(a[i].ref>0)&&Date.parse(a[i].date)-Date.parse(a[i-1].date)>=7*864e5&&Math.abs(Math.log(a[i].o/a[i-1].c))>0.34)a[i].ref=a[i].o;   // 停牌換發後恢復交易但缺參考價（減資、分割）：用開盤價近似
 for(let i=1;i<a.length;i++){const r=a[i].ref>0?a[i].ref/a[i-1].c:1;a[i].adj=Math.abs(r-1)>0.0005&&r>0.05&&r<10?r:1}
 S.set(c,{sym:sym||c+'.TW',a,idx:new Map(a.map((b,i)=>[b.date,i]))})}
const M=S.get('0050');if(!M){console.log('沒有 0050 日線');process.exit(1)}
const dates=M.a.map(b=>b.date).filter(d=>d<=RT);
const code=sym=>sym.split('.')[0],barOn=(c,d)=>{const s=S.get(c),i=s?.idx.get(d);return i==null?null:s.a[i]};
const lastBar=(c,d)=>{const s=S.get(c);if(!s)return null;for(let i=s.a.length-1;i>=0;i--)if(s.a[i].date<=d)return s.a[i];return null};
// 到第 i 天為止、還原到第 i 天價位的收盤（最近 n 天）
function closes(s,i,n){const out=[];let f=1;for(let k=i;k>=0&&out.length<n;k--){out.push(s.a[k].c*f);f*=s.a[k].adj??1}return out}   // out[0]＝當天
const avg=(a,from,n)=>{if(a.length<from+n)return null;let x=0;for(let k=from;k<from+n;k++)x+=a[k];return x/n};
function stats(c,d){const s=S.get(c),i=s?.idx.get(d);if(i==null)return null;const a=closes(s,i,180);const b=s.a[i];
 let above=0;const okAb=i>=60&&a.length>=60;if(okAb)for(let k=0;k<60;k++){const m=avg(a,k,60);if(m!=null&&a[k]>m)above++}
 let t=0;if(i>=19)for(let k=0;k<20;k++)t+=s.a[i-k].t;
 return {c:b.c,m20:avg(a,0,20),m60:avg(a,0,60),m120:avg(a,0,120),m120p:avg(a,20,120),ab60:okAb?above/60:null,t20:i>=19?t/20:null,r20:a.length>20?a[0]/a[20]-1:null,r60:a.length>60?a[0]/a[60]-1:null,r120:a.length>120?a[0]/a[120]-1:null,n:s.a.length}}
const themeOk=groups.map(g=>({id:g.id,name:g.name,mem:g.members.filter(c=>(S.get(c)?.a.length||0)>=130)})).filter(g=>g.mem.length>=4);

// ---- 狀態
let st=old||{version:1,rule:'B',slots:SLOTS,start:RF?null:'2026-12-28',capital:CAPITAL,cash:CAPITAL,asOf:null,holdings:[],orders:[],closed:[],skipped:[],nav:[]};
const D=dates.at(-1);if(D<FIRST_SIGNAL){console.log('還沒到第一次選股日');process.exit(0)}
if(st.asOf&&D<=st.asOf){console.log(`試驗 B 已處理到 ${st.asOf}，沒有新的一天`);process.exit(0)}
const ix=new Map((readJson(path.join(DATA,'index-days.json'))?.TWSE||[]).map(r=>[r.date,r.c]));
if(!RF&&!ix.has(D)){console.log(`加權日線還沒有 ${D}`);process.exit(0)}
const navAt=d=>st.cash+st.holdings.reduce((s,h)=>s+h.shares*(lastBar(code(h.symbol),d)?.c??h.entry),0);
const heldDays=(from,to)=>dates.filter(d=>d>=from&&d<=to).length;
function sell(h,X,px,reason){const got=h.shares*px*(1-FEE-TAX);st.cash+=got;st.closed.push({symbol:h.symbol,theme:h.theme,buy:h.buy,entryDate:h.entryDate,entry:r2(h.entry),exitDate:X,exit:px,ret:got/(h.cost*(1+FEE))-1,reason,days:heldDays(h.entryDate,X),cost:h.cost});st.holdings=st.holdings.filter(x=>x!==h)}

function settle(X){
 // 0) 除權息：買進價、股數、賣出參考一起調整
 for(const h of st.holdings){const b=barOn(code(h.symbol),X);if(b?.adj&&b.adj!==1){h.entry*=b.adj;h.shares/=b.adj;h.adjusted=true}}
 const refOf=(c,b)=>{const i=S.get(c).idx.get(b.date);return b.ref>0?b.ref:S.get(c).a[i-1]?.c};
 const locked=(c,b)=>{const p=refOf(c,b);return p>0&&b.c<=p*0.905&&b.c<=b.l+1e-9};
 // a) 開盤買進：依名次，開高超過 3% 跳過，額滿為止
 const nav0=st.nav.at(-1)?.nav??st.capital;
 for(const o of st.orders){if(st.holdings.length>=SLOTS)break;const c=code(o.symbol),b=barOn(c,X);if(!b){st.skipped.push({symbol:o.symbol,date:X,reason:'今天沒有成交'});continue}
  const gap=b.o/refOf(c,b)-1;if(gap>GAP){st.skipped.push({symbol:o.symbol,date:X,reason:`開盤高 ${(gap*100).toFixed(1)}%，超過 3% 不追`,open:b.o});continue}
  const amt=Math.min(nav0/SLOTS,st.cash/(1+FEE));if(amt<nav0/SLOTS*0.5)break;
  st.cash-=amt*(1+FEE);st.holdings.push({symbol:o.symbol,theme:o.theme,entryDate:X,entry:b.o,shares:amt/b.o,cost:amt,rankAtEntry:o.rank,buy:o.buy})}
 st.orders=[];
 // b) 前一天鎖跌停沒賣掉的
 for(const h of [...st.holdings].filter(h=>h.pendingSell)){const c=code(h.symbol),b=barOn(c,X);if(!b)continue;
  if(b.o>refOf(c,b)*0.905+1e-9)sell(h,X,b.o,h.pendingSell+'（前一天鎖跌停賣不掉，今天開盤賣出）');else if(!locked(c,b))sell(h,X,b.c,h.pendingSell+'（前一天鎖跌停賣不掉，今天收盤賣出）')}
 // c) 收盤檢查（買進當天不檢查，和回測一致）
 for(const h of [...st.holdings]){if(h.pendingSell||h.entryDate===X)continue;const c=code(h.symbol),b=barOn(c,X);if(!b)continue;const m=stats(c,X)?.m60;
  const reason=b.c<=h.entry*(1-STOP)?'停損：收盤跌破買進價 12%':m!=null&&b.c<m?`跌破 60 日線 ${r2(m)}`:null;if(!reason)continue;
  if(locked(c,b)){h.pendingSell=reason;h.pendingSince=X;continue}sell(h,X,b.c,reason)}
 st.nav.push({date:X,nav:navAt(X),taiex:ix.get(X)??null});
}
function plan(X){
 const m=stats('0050',X);st.market={date:X,symbol:'0050',close:r2(m.c),ma60:r2(m.m60),above:m.m60!=null&&m.c>m.m60};
 const memo=new Map(),g=c=>{if(!memo.has(c))memo.set(c,stats(c,X));return memo.get(c)};
 const heat=[];for(const t of themeOk){const x=t.mem.map(g).filter(Boolean),v20=x.map(b=>b.r20).filter(v=>v!=null),v60=x.map(b=>b.r60).filter(v=>v!=null);if(v20.length>=4&&v60.length)heat.push({t,h20:med(v20),h60:med(v60)})}
 heat.sort((a,b)=>b.h60-a.h60);const hot=heat.slice(0,HOT);st.hot=hot.map(h=>({id:h.t.id,name:h.t.name,r60:+h.h60.toFixed(4),r20:+h.h20.toFixed(4)}));
 const held=new Set(st.holdings.map(h=>code(h.symbol))),seen=new Set(),cand=[];
 hot.forEach((h,hi)=>{if(h.h20<=0)return;for(const c of h.t.mem){if(held.has(c)||seen.has(c))continue;const b=g(c);if(!b||!(b.t20>=LIQ)||b.m120==null||b.m120p==null)continue;
  if(!(b.c>b.m60&&b.m60>b.m120&&b.m120>b.m120p&&b.ab60>=SUPPORT&&b.c/b.m20-1<=EXT))continue;
  seen.add(c);cand.push({symbol:S.get(c).sym,theme:h.t.name,r120:+b.r120.toFixed(4),support:+b.ab60.toFixed(3),prevClose:b.c,ma60:r2(b.m60),signalDate:X,maxOpen:r2(b.c*(1+GAP)),
   buy:{hk:hi+1,h60:+h.h60.toFixed(4),r120:+b.r120.toFixed(4),ab:+b.ab60.toFixed(3),ext:+(b.c/b.m20-1).toFixed(4),mc:st.market.close,mm:st.market.ma60,d:X}})}});   // buy＝為什麼選它（網頁顯示用）
 cand.sort((a,b)=>b.r120-a.r120);cand.forEach((c,i)=>{c.rank=i+1;c.buy.rk=i+1;c.buy.nc=cand.length});
 const free=Math.max(0,SLOTS-st.holdings.length);st.free=free;
 st.orders=st.market.above&&free?cand.slice(0,free+SPARE):[];st.waiting=st.market.above?[]:cand.slice(0,free).map(c=>c.symbol);st.waitingInfo=st.market.above?{}:Object.fromEntries(cand.slice(0,free).map(c=>[c.symbol,{theme:c.theme,prevClose:c.prevClose,buy:c.buy}]));
}
const todo=st.asOf?dates.filter(d=>d>st.asOf):RF?dates.filter(d=>d>=RF):[D];
todo.forEach((X,i)=>{if(st.asOf)settle(X);else st.nav.push({date:X,nav:st.capital,taiex:ix.get(X)??null});plan(X);st.asOf=X});

// ---- 每檔持股明天要看的價位
for(const h of st.holdings){const c=code(h.symbol),b=lastBar(c,D),s=stats(c,b.date);h.lastClose=b.c;h.lastDate=b.date;h.days=heldDays(h.entryDate,D);h.stopPrice=r2(h.entry*(1-STOP));h.ma60=r2(s?.m60);h.ret=b.c/h.entry-1}
st.updatedAt=new Date().toISOString();st.closed=st.closed.slice(RF?-9999:-200);st.skipped=st.skipped.slice(-60);st.nav=st.nav.slice(-400);
fs.mkdirSync(path.dirname(OUT),{recursive:true});fs.writeFileSync(OUT,JSON.stringify(st));
console.log(`試驗 B：處理到 ${D}，持有 ${st.holdings.length} 檔，明天預定買 ${Math.min(st.free,st.orders.length)} 檔（候選 ${st.orders.length}），0050 ${st.market.above?'在':'不在'} 60 日線上，淨值 ${Math.round(navAt(D)).toLocaleString()}`);
