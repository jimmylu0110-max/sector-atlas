// 試驗 B 修正版比較：逐年、連續 7 年，再加「24 個不同起始日」的平均年化（避免單一路徑的運氣）
import * as T from './core.mjs';import {stat} from '../exits.mjs';
const B={slots:3,hot:5,heatKey:'h60',needUp:true,liq:5e7,support:0.85,ext:0.10,rank:'r120',stop:0.12,exit:'ma60',trail:0.2,mkt:'a60'};
const V=JSON.parse(process.argv[2]);const Y=[2020,2021,2022,2023,2024,2025,2026],E='2026-12-24';const pc=x=>(x*100).toFixed(0)+'%';
const ds=T.dates.filter(d=>d>='2020-01-01'),starts=[...Array(24)].map((_,i)=>ds[i*21]);
const yrs=(a,b)=>(Date.parse(b)-Date.parse(a))/864e5/365.25,q=(a,p)=>a.slice().sort((x,y)=>x-y)[Math.floor((a.length-1)*p)];
const bm=Y.map(y=>T.bench(`${y}-01-01`,y===2026?E:`${y}-12-31`));console.log('0050',bm.map(pc).join(' '),'連續',pc(T.bench('2020-01-01',E)),'年化中位',pc(q(starts.map(s=>(1+T.bench(s,E))**(1/yrs(s,E))-1),.5)));
for(const [n,x] of V){const p={...B,...x},r=Y.map(y=>T.run(p,`${y}-01-01`,y===2026?E:`${y}-12-31`).eq-1),a=T.run(p,'2020-01-01',E),m=starts.map(s=>{const z=T.run(p,s,E);return [z.eq**(1/yrs(s,E))-1,z.mdd]});
 const big=a.log.slice().sort((x,y)=>y.ret-x.ret).slice(0,3).map(t=>t.c+' '+pc(t.ret)).join(',');
 const z9=stat(a.log);console.log(n,'| 漲過20%的',z9.n,'筆 離高點',pc(z9.off),'留住',pc(z9.keep),'|',r.map(pc).join(' '),'| 贏0050',r.filter((v,i)=>v>bm[i]).length,'| 連續',pc(a.eq-1),'回落',pc(a.mdd),'筆',a.n,'勝率',pc(a.win),'抱',a.avgDays.toFixed(0),'| 24起點 年化 中位',pc(q(m.map(z=>z[0]),.5)),'最差',pc(q(m.map(z=>z[0]),0)),'最好',pc(q(m.map(z=>z[0]),1)),'回落中位',pc(q(m.map(z=>z[1]),.5)),'|',big)}
