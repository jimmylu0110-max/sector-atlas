// 題材＋中長期線型 回測核心：題材＝網站產業分組（現在的成員名單），熱度＝組內成員近 N 日報酬中位數
import fs from 'node:fs';import {extraExit} from '../exits.mjs';
const ROOT='/home/claude/sector-atlas/dist/client/data/';
// 1) 價格：2019-08～2024-10 用 bt-data 分支，2024-11～2026-12-07 用 data/long，之後用 data/days
const raw={};const put=(d,s,q)=>{(raw[s]??=new Map()).set(d,q)};
for(const y of [2020,2021,2022,2023,2024]){const P=JSON.parse(fs.readFileSync(`/tmp/bt${y}/prices.json`));for(const [d,o] of Object.entries(P)){if(d>='2024-11-01')continue;for(const [s,q] of Object.entries(o))put(d,s.split('.')[0],q)}}
for(const f of fs.readdirSync(ROOT+'long')){let j;try{j=JSON.parse(fs.readFileSync(ROOT+'long/'+f))}catch{continue}if(!j?.bars)continue;const c=f.replace('.json','');for(const b of j.bars)put(b[0],c,[b[1],b[2],b[3],b[4],b[5],b[4]*b[5],b[6]])}
let lastLong='';for(const m of Object.values(raw))for(const d of m.keys())if(d>lastLong)lastLong=d;
for(const f of fs.readdirSync(ROOT+'days').filter(f=>/^\d{4}-/.test(f))){const j=JSON.parse(fs.readFileSync(ROOT+'days/'+f));if(j.date<='2026-12-07')continue;for(const [s,q] of Object.entries(j.quotes||{}))put(j.date,s.split('.')[0],q)}
export const dates=[...new Set([].concat(...Object.values(raw).map(m=>[...m.keys()])))].sort();
const COST=0.001425*2+0.003;
export const S={};
for(const [c,m] of Object.entries(raw)){if(!/^\d{4}$/.test(c))continue;const a=[...m].sort((x,y)=>x[0]<y[0]?-1:1).map(([d,q])=>({date:d,o:q[0],h:q[1],l:q[2],c:q[3],v:q[4],t:q[5]||q[3]*q[4],ref:q[6]})).filter(b=>b.c>0&&b.o>0);if(a.length<130)continue;
 let f=1;for(let i=a.length-1;i>=0;i--){const b=a[i];b.o*=f;b.h*=f;b.l*=f;b.c*=f;if(i>0&&!(b.ref>0)&&Date.parse(b.date)-Date.parse(a[i-1].date)>=7*864e5&&Math.abs(Math.log((b.o/f)/a[i-1].c))>0.34)b.ref=b.o/f;/* 停牌換發後缺參考價：用開盤價近似 */if(i>0&&b.ref>0&&a[i-1].c>0){const r=b.ref/(a[i-1].c);if(Math.abs(r-1)>0.0005&&r>0.05&&r<10)f*=r}}
 const n=a.length,cs=new Float64Array(n+1),ts=new Float64Array(n+1);for(let i=0;i<n;i++){cs[i+1]=cs[i]+a[i].c;ts[i+1]=ts[i]+a[i].t}
 const ma=(i,k)=>i>=k-1?(cs[i+1]-cs[i+1-k])/k:null;const ab=new Int32Array(n+1);
 for(let i=0;i<n;i++){const m60=ma(i,60);a[i].m20=ma(i,20);a[i].m60=m60;a[i].m120=ma(i,120);a[i].t20=i>=19?(ts[i+1]-ts[i-19])/20:null;ab[i+1]=ab[i]+(m60!=null&&a[i].c>m60?1:0);a[i].ab60=i>=60?(ab[i+1]-ab[i-59])/60:null;
  a[i].r20=i>=20?a[i].c/a[i-20].c-1:null;a[i].r60=i>=60?a[i].c/a[i-60].c-1:null;a[i].r120=i>=120?a[i].c/a[i-120].c-1:null;a[i].m120p=i>=20?a[i-20].m120:null;if(i>=120){// 走勢穩定度：近 120 日 對數價格的線性迴歸（斜率年化 × R²）、報酬÷波動
   let sx=0,sy=0,sxy=0,sxx=0,syy=0,v1=0,v2=0;for(let k=0;k<120;k++){const y=Math.log(a[i-119+k].c),r=Math.log(a[i-119+k].c/a[i-120+k].c);sx+=k;sy+=y;sxy+=k*y;sxx+=k*k;syy+=y*y;v1+=r;v2+=r*r}
   const cov=120*sxy-sx*sy,vx=120*sxx-sx*sx,vy=120*syy-sy*sy,r2=vy>0?cov*cov/(vx*vy):0;a[i].r2=r2;a[i].clenow=(Math.exp(cov/vx*250)-1)*r2;a[i].sharpe=v1/Math.sqrt(Math.max(1e-9,v2-v1*v1/120))}
  let hi=0;for(let k=Math.max(0,i-59);k<=i;k++)hi=Math.max(hi,a[k].c);a[i].dd60=a[i].c/hi-1}
 S[c]={a,idx:new Map(a.map((b,i)=>[b.date,i]))}}
// 動能排行的技術名次（RANKS=1 才載入）：各年回補＋網站歷史＋資料庫匯出
export const TR=new Map();if(process.env.RANKS){const add=(c,h,a,b)=>{const m=TR.get(c)||TR.set(c,new Map()).get(c);h.d.forEach((d,i)=>{if(d>=a&&d<=b)m.set(d,h.tr[i])})};
 for(const y of [2020,2021,2022,2023,2024,2025])for(const f of fs.readdirSync(`/tmp/sh${y}`))if(/^\d{4}\.json$/.test(f))add(f.slice(0,4),JSON.parse(fs.readFileSync(`/tmp/sh${y}/`+f)),y===2020?'2019-11-01':`${y}-01-01`,y===2025?'2025-12-05':`${y}-12-31`);
 for(const f of fs.readdirSync(ROOT+'score-history'))if(/^\d{4}\.json$/.test(f))add(f.slice(0,4),JSON.parse(fs.readFileSync(ROOT+'score-history/'+f)),'2025-12-06','2026-09-30');
 for(const r of JSON.parse(fs.readFileSync('/tmp/tiers26.json'))[0].results)for(const x of r.s.split(',')){const [c,t]=x.split(':');(TR.get(c)||TR.set(c,new Map()).get(c)).set(r.date,+t)}}
export const IND=new Map(JSON.parse(fs.readFileSync('/home/claude/sector-atlas/dist/client/stock-directory.json')).rows.map(r=>[r.symbol,r.industry]));
let G;
if(process.env.GSRC==='official'){// 交易所官方產業別（不是事後挑的題材名單，用來檢查有沒有「後見之明」）
 const dir=JSON.parse(fs.readFileSync('/home/claude/sector-atlas/dist/client/stock-directory.json')).rows;const m=new Map();for(const r of dir){if(!S[r.symbol]||!r.industry)continue;const k=r.exchange+'-'+r.industry;(m.get(k)||m.set(k,[]).get(k)).push(r.symbol)}
 G=[...m].map(([id,mem])=>({id,name:id,mem})).filter(g=>g.mem.length>=4);
}else G=JSON.parse(fs.readFileSync(ROOT+'industry-members.json')).groups.map(g=>({id:g.id,name:g.name,mem:g.members.filter(c=>S[c])})).filter(g=>g.mem.length>=4);
export const groups=G;
const med=a=>{const s=a.slice().sort((x,y)=>x-y);return s.length?s[s.length>>1]:null};
// 2) 每天各題材熱度
export const heat=new Map();
for(const d of dates){const rows=[];for(const g of G){const v20=[],v60=[];for(const c of g.mem){const i=S[c].idx.get(d);if(i==null)continue;const b=S[c].a[i];if(b.r20!=null)v20.push(b.r20);if(b.r60!=null)v60.push(b.r60)}if(v20.length>=4)rows.push({g,h20:med(v20),h60:med(v60)})}heat.set(d,rows)}
const M=S['0050'];export const mkt=d=>{const i=M.idx.get(d);if(i==null)return null;const b=M.a[i];return {a60:b.c>b.m60,a20:b.c>b.m20,a120:b.m120!=null&&b.c>b.m120}};
export function bench(from,to){const a=M.a.filter(b=>b.date>=from&&b.date<=to);const p0=M.a.filter(b=>b.date<from).at(-1)?.c??a[0].o;return a.at(-1).c/p0-1}
// 3) 回測
export function run(p,from,to){
 const ds=dates.filter(d=>d>=from&&d<=to);let cash=1,v=1,peakV=1,mdd=0;const open=[],log=[],curve=[],watch=new Map();
 const px=(c,d)=>{const s=S[c],i=s.idx.get(d);if(i!=null)return s.a[i].c;let r=null;for(const b of s.a){if(b.date>d)break;r=b.c}return r};
 const hotSet=(d,k)=>{const r=(heat.get(d)||[]).slice().sort((x,y)=>(y[p.heatKey]??-9)-(x[p.heatKey]??-9));return r.slice(0,k)};
 for(let di=0;di<ds.length;di++){const d=ds[di];
  // 收盤出場檢查
  const hotNow=new Set(hotSet(d,p.hot*2).map(x=>x.g.id));
  for(let k=open.length-1;k>=0;k--){const t=open[k],s=S[t.c],i=s.idx.get(d);if(i==null||i<=t.ei)continue;const b=s.a[i];t.peak=Math.max(t.peak,b.c);if(b.c>=b.m60)t.under=0;let why=null;
   if(b.c<=t.entry*(1-p.stop))why='停損';else if(p.exit==='ma60'&&b.c<b.m60&&(t.under=(t.under||0)+1)>=(p.maDays||1)&&b.c<b.m60*(1-(p.maBuf||0)))why='跌破60日線';else if(p.exit==='ma20'&&b.c<b.m20)why='跌破20日線';else if(p.exit==='trail'&&b.c<=t.peak*(1-p.trail))why='高點回落';else if(p.exit==='ma60theme'&&(b.c<b.m60||(!hotNow.has(t.g)&&b.c<b.m20)))why='線型或題材轉弱';
   if(!why)why=extraExit(p,s.a,i,t.entry,t.peak,t);
   if(!why&&p.half&&!t.half&&b.c>=t.entry*(1+p.half)){t.half=b.c;cash+=t.sh/2*b.c*(1-0.001425-0.003);t.sh/=2}
   if(why){cash+=t.sh*b.c*(1-0.001425-0.003);log.push({...t,pk:t.peak,out:d,px:b.c,ret:b.c/t.entry-1-COST,why,days:i-t.ei});if(p.rebuy&&why==='跌破60日線')watch.set(t.c,{di,g:t.g,gname:t.gname});open.splice(k,1)}}
  v=cash+open.reduce((s,t)=>s+t.sh*(px(t.c,d)??t.entry),0);peakV=Math.max(peakV,v);mdd=Math.min(mdd,v/peakV-1);curve.push([d,v]);
  // 收盤選股，隔天開盤買
  if(open.length>=p.slots||di+1>=ds.length)continue;const m=mkt(d);const mOk=!p.mkt||(m&&m[p.mkt]);if(!mOk&&!(p.rebuy&&p.rebuyAnyMkt))continue;
  const hot=mOk?hotSet(d,p.hot):[];const held=new Set(open.map(t=>t.c));const cand=[];
  for(const {g,h20,h60} of hot){if((h20??0)<=0&&p.needUp)continue;for(const c of g.mem){if(held.has(c)||p.ban?.includes(c))continue;const s=S[c],i=s.idx.get(d);if(i==null)continue;const b=s.a[i];
   if(!(b.t20>=p.liq&&b.m120!=null&&b.m120p!=null))continue;
   if(!(b.c>b.m60&&b.m60>b.m120&&b.m120>b.m120p))continue;              // 中長期多頭排列、120 日線向上
   if(!(b.ab60>=p.support))continue;                                     // 近 60 天大多站在 60 日線上（有支撐）
   if(p.extLow!=null&&b.c/b.m20-1<-p.extLow)continue;                    // 跌離 20 日線太多＝可能轉弱
   if(b.c/b.m20-1>p.ext)continue;                                        // 不追離 20 日線太遠
   if(p.trMax&&!((TR.get(c)?.get(d)??9999)<=p.trMax))continue;if(p.r120Max!=null&&b.r120>p.r120Max)continue;
   cand.push({b,c,g:g.id,gname:g.name,score:['clenow','sharpe','r2'].includes(p.rank)?b[p.rank]:p.rank==='r120'?b.r120:p.rank==='r60'?b.r60:-b.dd60,i})}}
  cand.sort((x,y)=>y.score-x.score);
  if(p.pool||p.skip||p.by){// 前段班：先依漲幅排，取前面一群，再用別的標準挑
   const u=[],sn=new Set();for(const x of cand)if(!sn.has(x.c)){sn.add(x.c);u.push(x)}
   const n=p.pool==='half'?Math.ceil(u.length/2):p.pool||u.length;let q=u.slice(p.skip&&u.length>p.skip?p.skip:0,Math.max(n,1)+(p.skip||0));
   const K={near:x=>-Math.abs(x.b.c/x.b.m20-1),turn:x=>x.b.t20,ab:x=>x.b.ab60,sharpe:x=>x.b.sharpe,tr:x=>-(TR.get(x.c)?.get(d)??9999),low:x=>-x.b.r120,rnd:x=>{let h=p.seed*7919;for(const ch of x.c+d)h=(h*31+ch.charCodeAt(0))>>>0;h^=h>>>13;h=Math.imul(h,0x5bd1e995)>>>0;return h}};
   if(p.by)q.sort((x,y)=>K[p.by](y)-K[p.by](x));cand.length=0;cand.push(...q)}
  // 站回買回：跌破 60 日線賣出後 rebuy 個交易日內，收盤站回 60 日線 → 優先買回
  if(p.rebuy)for(const [c,w] of [...watch]){if(di-w.di>p.rebuy||held.has(c)){watch.delete(c);continue}const s=S[c],i=s.idx.get(d);if(i==null||di===w.di)continue;if(s.a[i].c>=s.a[i].m60){cand.unshift({c,g:w.g,gname:w.gname,score:9,i,re:1});watch.delete(c)}}
  const seen=new Set();
  for(const x of cand){if(open.length>=p.slots)break;if(seen.has(x.c))continue;if(p.capInd&&open.filter(t=>IND.get(t.c)===IND.get(x.c)).length>=p.capInd)continue;if(p.capTheme&&open.some(t=>t.g===x.g))continue;seen.add(x.c);const s=S[x.c],e=s.a[x.i+1];if(!e||e.date!==ds[di+1])continue;if(e.o/s.a[x.i].c-1>0.03)continue;
   const amt=Math.min(v/p.slots,cash/(1+0.001425));if(amt<v/p.slots*0.5)break;cash-=amt*(1+0.001425);open.push({c:x.c,g:x.g,gname:x.gname,in:e.date,entry:e.o,ei:x.i+1,sh:amt/e.o,peak:e.o,re:x.re,rk:cand.indexOf(x)+1,nc:cand.length,sig:d})}
 }
 return {eq:v,mdd,n:log.length+open.length,win:log.length?log.filter(t=>t.ret>0).length/log.length:0,avgDays:log.length?log.reduce((s,t)=>s+t.days,0)/log.length:0,log,open,curve}}
