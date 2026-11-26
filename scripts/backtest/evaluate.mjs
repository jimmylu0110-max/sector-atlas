// Evaluate single factors and composites on a panel built by run.mjs.
// Usage: node scripts/backtest/evaluate.mjs <panel.json> [out.json]
import fs from 'node:fs';
const panel=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),out=process.argv[3];
const fin=Number.isFinite,mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:NaN,sd=a=>{const m=mean(a);return Math.sqrt(mean(a.map(v=>(v-m)**2)))};
function ranks(v){const idx=v.map((x,i)=>[x,i]).sort((a,b)=>a[0]-b[0]),r=new Array(v.length);for(let i=0;i<idx.length;){let j=i;while(j+1<idx.length&&idx[j+1][0]===idx[i][0])j++;for(let k=i;k<=j;k++)r[idx[k][1]]=(i+j)/2;i=j+1}return r}
const corr=(a,b)=>{const ma=mean(a),mb=mean(b);let s=0,x=0,y=0;for(let i=0;i<a.length;i++){s+=(a[i]-ma)*(b[i]-mb);x+=(a[i]-ma)**2;y+=(b[i]-mb)**2}return s/Math.sqrt(x*y)};
// Score function returns a number per row (higher = better). Cross-sectional percentile ranks are used for composites.
function evaluate(name,score,{h=10,top=50,days=panel}={}){
 const ics=[],tops=[],hits=[],runs=[],base=[];
 for(const p of days){
  const rows=p.rows.map(r=>({r,s:score(r,p)})).filter(x=>fin(x.s)&&fin(x.r.fwd['x'+h]));if(rows.length<200)continue;
  ics.push(corr(ranks(rows.map(x=>x.s)),ranks(rows.map(x=>x.r.fwd['x'+h]))));
  rows.sort((a,b)=>b.s-a.s);const t=rows.slice(0,top);tops.push(mean(t.map(x=>x.r.fwd['x'+h])));hits.push(mean(t.map(x=>x.r.fwd['x'+h]>0?1:0)));
  const mx=t.map(x=>x.r.mx).filter(fin);if(mx.length)runs.push(mean(mx.map(v=>v>=.15?1:0)));
  const all=rows.map(x=>x.r.mx).filter(fin);if(all.length)base.push(mean(all.map(v=>v>=.15?1:0)));
 }
 const n=ics.length,eff=Math.max(1,n/h);
 return {name,h,days:n,ic:mean(ics),icT:mean(ics)/(sd(ics)/Math.sqrt(eff)),topExcess:mean(tops),topHit:mean(hits),run15:mean(runs),run15Base:mean(base)};
}
// cross-sectional percentile helper (cached per day)
const pctCache=new Map();
function pct(p,key,dir=1){const k=p.date+key+dir;if(!pctCache.has(k)){const vals=p.rows.map(r=>r.f[key]),ok=vals.map((v,i)=>[v,i]).filter(x=>fin(x[0])),rk=ranks(ok.map(x=>dir*x[0])),m=new Map();ok.forEach((x,j)=>m.set(p.rows[x[1]].s,ok.length>1?rk[j]/(ok.length-1):.5));pctCache.set(k,m)}return pctCache.get(k)}
const P=(key,dir=1)=>(r,p)=>pct(p,key,dir).get(r.s);
export {panel,evaluate,P,pct,fin,mean};

if(process.argv[1].endsWith('evaluate.mjs')){
 const single=['techOld','r5','r20','r60','volAdj20','near20','near60','breakout','base20','ext20','slope20','trendUp','cross','rvol5','chipOld','chipNew','f5v','t5v','f20v','t20v','fTurn','tTurn','tBuyDays','fBuyDays','hold4','holdZ','margin10'];
 const res=[];for(const h of [5,10,20])for(const k of single){const r=evaluate(k,(row)=>row.f[k],{h});res.push(r)}
 const fmt=r=>`${r.name.padEnd(10)} h${String(r.h).padEnd(3)} n${String(r.days).padEnd(4)} IC ${(r.ic*100).toFixed(1).padStart(5)} t ${r.icT.toFixed(1).padStart(5)}  top50 ${(r.topExcess*100).toFixed(2).padStart(6)}%  hit ${(r.topHit*100).toFixed(0)}%  run15 ${(r.run15*100).toFixed(0)}% (base ${(r.run15Base*100).toFixed(0)}%)`;
 for(const h of [5,10,20]){console.log('\n=== horizon',h);res.filter(r=>r.h===h).sort((a,b)=>b.ic-a.ic).forEach(r=>console.log(fmt(r)))}
 if(out)fs.writeFileSync(out,JSON.stringify(res,null,1));
}
