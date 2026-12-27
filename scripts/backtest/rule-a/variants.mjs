// 規則 A 變形比較（Y=all）：逐年、連續、24 個起始日
process.env.Y='all';process.env.MF5??='/tmp/mf5pos.json';const C=await import('./core.mjs');const {stat}=await import('../exits.mjs');
const B={liq:3e7,fresh:10,extMax:15,stop:.07,trig:.10,lb:10,gap:.03,slots:10,mkt:'20'},E='2026-12-24',Y=[2020,2021,2022,2023,2024,2025,2026],pc=x=>(x*100).toFixed(0)+'%';
const ds=C.dates.filter(d=>d>='2020-01-01'),S=[...Array(24)].map((_,i)=>ds[i*21]),q=(a,p)=>a.slice().sort((x,y)=>x-y)[Math.floor((a.length-1)*p)],yr=s=>(Date.parse(E)-Date.parse(s))/864e5/365.25;
for(const [n,x] of JSON.parse(process.argv[2])){const p={...B,...x},r=Y.map(y=>C.portfolio(p,`${y}-01-01`,y===2026?E:`${y}-12-31`).eq-1),a=C.portfolio(p,'2020-01-01',E),m=S.map(s=>C.portfolio(p,s,E).eq**(1/yr(s))-1);const k=a.log.filter(t=>t.why==='跌破60日線');
 const z9=stat(a.log);console.log(n,'| 漲過20%的',z9.n,'筆 離高點',pc(z9.off),'留住',pc(z9.keep),'|',r.map(pc).join(' '),'| 連續',pc(a.eq-1),'回落',pc(a.mdd),'筆',a.n,'勝率',pc(a.win),'| 年化中位',pc(q(m,.5)),'最差',pc(q(m,0)),'最好',pc(q(m,1)),'| 60線出場',k.length,'均',pc(k.reduce((s,t)=>s+t.ret,0)/k.length))}
