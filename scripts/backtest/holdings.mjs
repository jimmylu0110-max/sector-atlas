// Robustness: per-quarter top-N excess return for factors and composites; choose by worst quarter.
// Usage: node scripts/backtest/robust.mjs <panel.json> [h=20] [top=50]
import fs from 'node:fs';
const panel=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),H=+(process.argv[3]||20),TOP=+(process.argv[4]||50);
const fin=Number.isFinite,mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:NaN;
const comps=[['techOld',1],['volAdj20',1],['slope20',1],['near20',1],['near60',1],['ext20',-1],['r60',1],['breakout',1],['chipNew',1],['chipOld',1],['tBuyDays',1],['fBuyDays',1],['f20v',1],['tTurn',1],['hold4',1],['holdZ',1],['margin10',-1],['r20',-1],['holdPct',1],['holdPctLow',-1],['fCumPct',1],['tCumPct',1],['chipC',1],['chipD',1],['chipE',1],['chipF',1],['chipG',1]];
const ci=Object.fromEntries(comps.map(([k],i)=>[k,i]));
const q=d=>{const m=+d.slice(5,7),y=d.slice(0,4);return y+'Q'+Math.ceil(m/3)};
function prep(day){const rows=day.rows.filter(r=>fin(r.fwd['x'+H]));if(rows.length<200)return null;const n=rows.length;
 const M=comps.map(([k0,dir])=>{const k=k0==='holdPctLow'?'holdPct':k0;const ok=rows.map((r,i)=>[dir*r.f[k],i]).filter(x=>fin(x[0])).sort((a,b)=>a[0]-b[0]),o=new Float64Array(n).fill(.5);ok.forEach((x,j)=>o[x[1]]=ok.length>1?j/(ok.length-1):.5);return o});
 return {date:day.date,q:q(day.date),n,M,y:Float64Array.from(rows.map(r=>r.fwd['x'+H])),up:Float64Array.from(rows.map(r=>fin(r.mx)?r.mx:NaN))}}
const days=panel.map(prep).filter(Boolean),quarters=[...new Set(days.map(d=>d.q))];
function run(wmap){const w=comps.map(([k])=>wmap[k]||0),byQ={},all=[],hits=[],ups=[];
 for(const d of days){const s=new Float64Array(d.n);for(let c=0;c<w.length;c++){if(!w[c])continue;const m=d.M[c];for(let i=0;i<d.n;i++)s[i]+=w[c]*m[i]}for(let i=0;i<d.n;i++)s[i]+=1e-9*i;
  const thr=Float64Array.from(s).sort()[d.n-TOP];let y=0,h=0,u=0,uk=0,k=0;for(let i=0;i<d.n;i++)if(s[i]>=thr){y+=d.y[i];h+=d.y[i]>0;k++;if(fin(d.up[i])){u+=d.up[i]>=.15;uk++}}
  (byQ[d.q]??=[]).push(y/k);all.push(y/k);hits.push(h/k);if(uk)ups.push(u/uk)}
 const qs=quarters.map(x=>mean(byQ[x]||[]));return {all:mean(all),hit:mean(hits),up15:mean(ups),qs,worst:Math.min(...qs.filter(fin)),posQ:qs.filter(v=>v>0).length}}
const fmt=(name,r)=>`${name.padEnd(38)} all ${(r.all*100).toFixed(2).padStart(6)}%  worstQ ${(r.worst*100).toFixed(2).padStart(6)}%  posQ ${r.posQ}/${quarters.length}  hit ${(r.hit*100).toFixed(0)}%  大漲15% ${(r.up15*100).toFixed(0)}%  | ${r.qs.map(v=>(v*100).toFixed(1)).join(' ')}`;
console.log('H',H,'TOP',TOP,'quarters',quarters.join(' '));
// universe baseline for 大漲 rate
console.log('universe 大漲15% rate',(mean(days.map(d=>{const u=[...d.up].filter(fin);return mean(u.map(v=>v>=.15?1:0))}))*100).toFixed(0)+'%');

for(const k of ['holdPct','holdPctLow','hold4','holdZ','fCumPct','tCumPct','f20v','tBuyDays'])console.log(fmt(k,run({[k]:1})));
console.log('-- 加進現行動能（技術60＋籌碼40）各20%');
console.log(fmt('現行',run({techOld:.6,chipNew:.4})));
for(const k of ['holdPct','holdPctLow','fCumPct','tCumPct'])console.log(fmt('現行×0.8 + '+k+'×0.2',run({techOld:.48,chipNew:.32,[k]:.2})));
console.log(fmt('起漲分',run({techOld:.45,chipNew:.35,r20:.2})));
for(const k of ['holdPct','fCumPct','tCumPct'])console.log(fmt('起漲分×0.8 + '+k+'×0.2',run({techOld:.36,chipNew:.28,r20:.16,[k]:.2})));
