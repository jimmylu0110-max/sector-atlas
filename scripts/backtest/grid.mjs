// Grid-search composite weights on a train period, report out-of-sample results.
// Usage: node scripts/backtest/grid.mjs <panel.json> [h=20] [top=50]
import fs from 'node:fs';
const panel=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),H=+(process.argv[3]||20),TOP=+(process.argv[4]||50);
const fin=Number.isFinite,mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:NaN;
// components: [key, direction]; percentile within day, missing -> 0.5 (neutral)
const comps=[['techOld',1],['volAdj20',1],['slope20',1],['near20',1],['near60',1],['ext20',-1],['r60',1],['chipNew',1],['chipOld',1],['tBuyDays',1],['fBuyDays',1],['t5v',-1],['f20v',1],['tTurn',1],['hold4',1],['margin10',-1]];
function prep(day){
 const rows=day.rows.filter(r=>fin(r.fwd['x'+H]));if(rows.length<200)return null;const n=rows.length,M=comps.map(([k,d])=>{const v=rows.map(r=>r.f[k]),ok=v.map((x,i)=>[d*x,i]).filter(x=>fin(x[0])).sort((a,b)=>a[0]-b[0]),out=new Float64Array(n).fill(.5);ok.forEach((x,j)=>out[x[1]]=ok.length>1?j/(ok.length-1):.5);return out});
 return {date:day.date,n,M,y:Float64Array.from(rows.map(r=>r.fwd['x'+H])),mx:Float64Array.from(rows.map(r=>fin(r.mx)?r.mx:NaN))};
}
const days=panel.map(prep).filter(Boolean),cut=Math.floor(days.length*.6),train=days.slice(0,cut),test=days.slice(cut);
function score(w,set){const tops=[],hits=[];for(const d of set){const s=new Float64Array(d.n);for(let c=0;c<w.length;c++){if(!w[c])continue;const m=d.M[c],wc=w[c];for(let i=0;i<d.n;i++)s[i]+=wc*m[i]+1e-9*i/d.n}const thr=Float64Array.from(s).sort()[d.n-TOP];let ys=0,hs=0,k=0;for(let i=0;i<d.n;i++)if(s[i]>=thr){ys+=d.y[i];hs+=d.y[i]>0?1:0;k++}tops.push(ys/k);hits.push(hs/k)}return {ex:mean(tops),hit:mean(hits),cons:mean(tops.map(v=>v>0?1:0))}}
const named=w=>comps.map(([k],i)=>w[i]?`${k}×${w[i]}`:null).filter(Boolean).join(' + ');
// Baselines
const base={
 '現行（技術60＋籌碼40）':comps.map(([k])=>({techOld:.6,chipNew:.4})[k]||0),
 '只看技術分':comps.map(([k])=>k==='techOld'?1:0),
 '只看籌碼分':comps.map(([k])=>k==='chipNew'?1:0),
 '舊版（技術60＋舊籌碼40）':comps.map(([k])=>({techOld:.6,chipOld:.4})[k]||0)
};
for(const [n,w] of Object.entries(base)){const a=score(w,train),b=score(w,test);console.log(n.padEnd(14),'train',(a.ex*100).toFixed(2)+'%','test',(b.ex*100).toFixed(2)+'%','hit',(b.hit*100).toFixed(0)+'%')}
// Coarse grid: tech block choose up to 3 comps, chip block up to 3 comps, weights in {0,1,2}
const techIdx=[0,1,2,3,4,5,6],chipIdx=[7,8,9,10,11,12,13,14,15],res=[];
function* subsets(arr,k){if(!k){yield[];return}for(let i=0;i<arr.length;i++)for(const r of subsets(arr.slice(i+1),k-1))yield[arr[i],...r]}
const choices=[];for(const kt of [1,2])for(const ts of subsets(techIdx,kt))for(const kc of [0,1,2])for(const cs of subsets(chipIdx,kc))choices.push([...ts,...cs]);
let tried=0;for(const set of choices){const opts=set.length;const vals=[1,2];const total=vals.length**opts;for(let m=0;m<total;m++){const w=new Array(comps.length).fill(0);let mm=m;for(const c of set){w[c]=vals[mm%2];mm=Math.floor(mm/2)}tried++;const a=score(w,train);res.push({w,a})}}
res.sort((x,y)=>y.a.ex-x.a.ex);
console.log('\ntried',tried,'train days',train.length,train[0]?.date,'-',train.at(-1)?.date,'test days',test.length,test[0]?.date,'-',test.at(-1)?.date);
const best=res.slice(0,15).map(r=>({...r,b:score(r.w,test)}));
for(const r of best)console.log(`train ${(r.a.ex*100).toFixed(2)}%  test ${(r.b.ex*100).toFixed(2)}% hit ${(r.b.hit*100).toFixed(0)}% posDays ${(r.b.cons*100).toFixed(0)}%  ${named(r.w)}`);
fs.writeFileSync('/tmp/grid-'+H+'.json',JSON.stringify({H,TOP,comps,best,baselines:Object.fromEntries(Object.entries(base).map(([n,w])=>[n,{train:score(w,train),test:score(w,test)}]))},null,1));
