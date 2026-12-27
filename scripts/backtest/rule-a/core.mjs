// 規則 A 回測核心（重建版）：資料＝bt-data-<年> 分支的 prices/flows ＋ backfill-score-history 算出的每日技術／籌碼名次
import fs from 'node:fs';import {extraExit} from '../exits.mjs';
// Y=<年>：單一年度；Y=all：2020～今天連續（各年分支＋data/long＋data/days；2026-10 起的名次用 TIERS26＝資料庫匯出檔）
const Y=process.env.Y,ALL=Y==='all',SITE='/home/claude/sector-atlas/dist/client/data/';
const PR=ALL?{}:JSON.parse(fs.readFileSync(`/tmp/bt${Y}/prices.json`));const SH=ALL?'/tmp/sh2024/':`/tmp/sh${Y}/`;const H=new Map();
if(ALL){const RY=[2020,2021,2022,2023,2024];const suf=new Map();
 for(const y of RY)for(const [d,o] of Object.entries(JSON.parse(fs.readFileSync(`/tmp/bt${y}/prices.json`))))if(d<'2024-11-01'){PR[d]??=o;for(const k in o)suf.set(k.slice(0,4),k)}
 const days=fs.readdirSync(SITE+'days').filter(f=>/^\d{4}-/.test(f)).map(f=>JSON.parse(fs.readFileSync(SITE+'days/'+f)));for(const j of days)for(const k in j.quotes)suf.set(k.split('.')[0],k);
 for(const f of fs.readdirSync(SITE+'long')){let j;try{j=JSON.parse(fs.readFileSync(SITE+'long/'+f))}catch{continue}const c=f.replace('.json',''),k=suf.get(c)||c+'.TW';for(const b of j?.bars||[])(PR[b[0]]??={})[k]=[b[1],b[2],b[3],b[4],b[5],b[4]*b[5],b[6]]}
 for(const j of days)if(j.date>'2026-12-07')PR[j.date]=j.quotes;
 const add=(c,h,a,b)=>{const x=H.get(c)||H.set(c,{d:[],tr:[],cr:[]}).get(c);h.d.forEach((d,i)=>{if(d>=a&&d<=b){x.d.push(d);x.tr.push(h.tr[i]);x.cr.push(h.cr[i])}})};
 for(const y of [2020,2021,2022,2023,2024,2025])for(const f of fs.readdirSync(`/tmp/sh${y}`))if(/^\d{4}\.json$/.test(f))add(f.slice(0,4),JSON.parse(fs.readFileSync(`/tmp/sh${y}/`+f)),y===2020?'2019-11-01':`${y}-01-01`,y===2025?'2025-12-05':`${y}-12-31`);
 for(const f of fs.readdirSync(SITE+'score-history'))if(/^\d{4}\.json$/.test(f))add(f.slice(0,4),JSON.parse(fs.readFileSync(SITE+'score-history/'+f)),'2025-12-06','2026-09-30');
 const T=JSON.parse(fs.readFileSync(process.env.TIERS26||'/tmp/tiers26.json'))[0].results.map(r=>[r.date,new Map(r.s.split(',').map(x=>{const [c,t,k]=x.split(':');return [c,[+t,+k]]}))]);
 for(const [c,x] of H)for(const [d,m] of T){const v=m.get(c)||[999,9999];x.d.push(d);x.tr.push(v[0]);x.cr.push(v[1])}
}
export const dates=Object.keys(PR).sort();
const COST=0.001425*2+0.003;
// 個股還原價格（用官方參考價還原除權息）
export const bars={};{const raw={};for(const d of dates)for(const [s,q] of Object.entries(PR[d])){if(!/^\d{4}\.TWO?$/.test(s)&&s!=='0050.TW')continue;if(!(q[3]>0&&q[0]>0))continue;(raw[s]??=[]).push({date:d,o:q[0],h:q[1],l:q[2],c:q[3],v:q[4],t:q[5],ref:q[6]})}
 for(const [s,a] of Object.entries(raw)){let f=1;const out=new Array(a.length);for(let i=a.length-1;i>=0;i--){const b=a[i];out[i]={date:b.date,o:b.o*f,h:b.h*f,l:b.l*f,c:b.c*f,v:b.v,t:b.t};if(i>0&&!(b.ref>0)&&Date.parse(b.date)-Date.parse(a[i-1].date)>=7*864e5&&Math.abs(Math.log(b.o/a[i-1].c))>0.34)b.ref=b.o;/* 停牌換發後恢復交易但缺參考價（減資、分割）：用開盤價近似 */if(i>0&&b.ref>0&&a[i-1].c>0){const r=b.ref/a[i-1].c;if(Math.abs(r-1)>0.0005&&r>0.05&&r<10)f*=r}}bars[s.split('.')[0]]=out}}
export const idx={};for(const [c,a] of Object.entries(bars))idx[c]=new Map(a.map((b,i)=>[b.date,i]));
const ma=(a,i,n)=>{if(i<n-1)return null;let s=0;for(let k=i-n+1;k<=i;k++)s+=a[k].c;return s/n};
// 大盤（0050 還原）狀態
const M=bars['0050'];export const mk={};M.forEach((b,i)=>{const m20=ma(M,i,20),m60=ma(M,i,60),m20p=i>=25?ma(M,i-5,20):null;if(m20==null)return;mk[b.date]={c:b.c,m20,src:'0050',a20:b.c>m20,a60:m60!=null&&b.c>m60,up:m20p!=null&&m20>m20p}});
// 正式規則看加權指數；加權日線從 2023-12 起才有，之前用 0050 代替
{const ix=JSON.parse(fs.readFileSync('/home/claude/sector-atlas/dist/client/data/index-days.json')).TWSE;ix.forEach((r,i)=>{if(i<19||!mk[r.date])return;let x=0;for(let k=i-19;k<=i;k++)x+=ix[k].c;Object.assign(mk[r.date],{c:r.c,m20:x/20,src:'加權指數',a20:r.c>x/20})})}
export const regOf=d=>{const x=mk[d];if(!x)return 'W';return x.a20&&x.a60&&x.up?'S':(x.a20||x.a60)?'M':'W'};
// 每日技術名次 → 分層（含緩衝）、在層天數、是否降層
const bounds=[[5,8],[20,25],[50,60],[100,120],[200,230]];
const tierFor=(r,p)=>{if(!Number.isInteger(r))return null;for(let k=0;k<5;k++){if(r<=bounds[k][0])return k;if(Number.isInteger(p)&&p<=k&&r<=bounds[k][1])return k}return null};
const adv=(ps,t)=>{const s=[];for(let k=0;k<5;k++){const p=ps?.[k]||[0,0];if(Number.isInteger(t)&&t<=k)s.push([p[0]+1,p[1]===1?2:0]);else if(p[0]>0&&p[1]!==1)s.push([p[0],1]);else s.push([0,0])}return s};
// 主力近 5 日合計為正的名單（只有 2025-12-18 以後有資料）
const MF=new Map();if(process.env.MF5&&fs.existsSync(process.env.MF5))for(const r of JSON.parse(fs.readFileSync(process.env.MF5))[0].results)MF.set(r.date,new Set(r.s.match(/.{4}/g)));
export const F=[];
for(const f of ALL?[...H.keys()].map(c=>c+'.json'):fs.readdirSync(SH)){if(!/^\d{4}\.json$/.test(f))continue;const c=f.slice(0,4),h=ALL?H.get(c):JSON.parse(fs.readFileSync(SH+f)),a=bars[c];if(!a)continue;let pt=null,st=null;
 h.d.forEach((d,i)=>{const t=tierFor(h.tr[i],pt);st=adv(st,t);const down=Number.isInteger(pt)&&(!Number.isInteger(t)||t>pt);const prev=pt;pt=t;if(!Number.isInteger(t)||t>2)return;const j=idx[c].get(d);if(j==null||j<60)return;
  const b=a[j],hi20=Math.max(...a.slice(j-20,j).map(x=>x.h)),m20=ma(a,j,20),m60=ma(a,j,60);let turn=0;for(let k=j-19;k<=j;k++)turn+=a[k].t||a[k].c*(a[k].v||0);turn/=20;
  F.push({c,d,i:j,rank:h.tr[i],cr:h.cr[i],tier:t+1,days:st[t][0],down,turn20:turn,below60:b.c<m60,ext:(b.c/hi20-1)*100,mf:MF.get(d)?MF.get(d).has(c):null,m:mk[d]})})}
const pass=(f,p)=>{const m=f.m||{};if(p.mkt==='20'&&!m.a20)return false;if(p.mkt==='60'&&!m.a60)return false;if(p.mkt==='both'&&!(m.a20&&m.a60))return false;return f.turn20>=p.liq&&!f.down&&f.days<=p.fresh&&!f.below60&&(f.cr<=200||f.mf===true)&&f.ext<=p.extMax};
const cache=new Map();
function tradeOf(f,p){const a=bars[f.c],i=f.i;if(i+1>=a.length)return null;const e=a[i+1];if(e.o/a[i].c-1>p.gap)return 'gap';
 const key=f.c+f.d+p.stop+p.lb+p.trig+JSON.stringify([p.target,p.trailPct,p.trailFrom,p.maN,p.maFrom,p.oh,p.ohMa,p.tiers,p.half])+'/'+(p.maDays||1)+'/'+(p.maBuf||0);if(cache.has(key))return cache.get(key);
 const entry=e.o,xt={};let hf=null,under=0,peak=-1,j=a.length-1,why='持有中';const locked=k=>a[k].c<=a[k-1].c*0.905&&a[k].c<=a[k].l+1e-9;
 for(let k=i+1;k<a.length;k++){const b=a[k];let r=null;if(b.c<=entry*(1-p.stop))r='停損';else if(peak>=entry*(1+p.trig)&&k-p.lb>=0){let lo=Infinity;for(let q=k-p.lb;q<k;q++)lo=Math.min(lo,a[q].l);if(b.c<lo)r='移動停利'}if(!r){const m60=ma(a,k,60);under=m60!=null&&b.c<m60?under+1:0;if(under>=(p.maDays||1)&&b.c<m60*(1-(p.maBuf||0)))r='跌破60日線'}peak=Math.max(peak,b.c);if(!r)r=extraExit(p,a,k,entry,peak,xt);if(!r&&p.half&&!hf&&b.c>=entry*(1+p.half))hf={d:b.date,px:b.c};if(r){j=k;why=r;break}}
 let px=a[j].c,jj=j;if(why!=='持有中'&&locked(j)){let k=j+1;for(;k<a.length;k++){if(a[k].o>a[k-1].c*0.905+1e-9){px=a[k].o;break}if(!locked(k)){px=a[k].c;break}}if(k>=a.length){k=a.length-1;px=a[k].c}jj=k}
 const t={c:f.c,d:f.d,i,j:jj,pk:peak,hf,px,out:a[jj].date,why};cache.set(key,t);return t}
export function portfolio(p,from,to){const sig=F.filter(f=>f.d>=from&&f.d<=to&&pass(f,p)).sort((x,y)=>x.d<y.d?-1:x.d>y.d?1:x.rank-y.rank);const by=new Map();for(const f of sig)(by.get(f.d)||by.set(f.d,[]).get(f.d)).push(f);
 const ds=dates.filter(d=>d>=from&&d<=to);let cash=1,peak=1,mdd=0,n=0,w=0,v=1;const watch=new Map(),open=[],held=new Set(),log=[],curve=[];
 const px=(c,d)=>{const i=idx[c].get(d);if(i!=null)return bars[c][i].c;const a=bars[c];for(let k=a.length-1;k>=0;k--)if(a[k].date<=d)return a[k].c;return null};
 for(const d of ds){for(const t of open)if(t.hf&&!t.hfd&&t.hf.d<=d&&t.hf.d<t.out){t.hfd=1;cash+=t.sh/2*t.hf.px*(1-0.001425-0.003);t.sh/=2}
  for(let k=open.length-1;k>=0;k--){const t=open[k];if(t.out<=d){cash+=t.sh*t.px*(1-0.001425-0.003);if(t.px/t.entry-1-COST>0)w++;log.push({...t,ret:t.px/t.entry-1-COST});held.delete(t.c);open.splice(k,1);if(p.rebuy&&t.why==='跌破60日線')watch.set(t.c,ds.indexOf(d))}}
  v=cash+open.reduce((s,t)=>s+t.sh*(px(t.c,d)??t.entry),0);peak=Math.max(peak,v);mdd=Math.min(mdd,v/peak-1);curve.push([d,v]);
  const r=p.regime?regOf(d):null,rp=r?{...p,...p.regime[r]}:p,cap=r?p.regime[r].slots:p.slots;
  let td=by.get(d)||[];if(p.rebuy&&watch.size){const n0=ds.indexOf(d),re=[];for(const [c,x] of [...watch]){if(n0-x>p.rebuy||held.has(c)){watch.delete(c);continue}const i=idx[c].get(d);if(i==null||n0===x)continue;const m6=ma(bars[c],i,60);if(m6!=null&&bars[c][i].c>=m6&&(p.rebuyAnyMkt||mk[d]?.a20)){re.push({c,d,i,re:1});watch.delete(c)}}td=[...re,...td]}
  for(const f of td){if(open.length>=cap||held.has(f.c))continue;const t=tradeOf(f,rp);if(!t||t==='gap')continue;const entry=bars[f.c][t.i+1].o;const amt=Math.min(v/p.slots,cash/(1+0.001425));if(amt<=0)break;cash-=amt*(1+0.001425);open.push({...t,sh:amt/entry,entry,sig:f});held.add(f.c);n++}}
 return {eq:v,mdd,n,win:log.length?w/log.length:0,log,open,curve}}
export function bench(from,to){const a=M.filter(b=>b.date>=from&&b.date<=to);const p0=M.filter(b=>b.date<from).at(-1)?.c??a[0].o;let pk=p0,m=0;for(const b of a){pk=Math.max(pk,b.c);m=Math.min(m,b.c/pk-1)}return {ret:a.at(-1).c/p0-1,mdd:m}}
