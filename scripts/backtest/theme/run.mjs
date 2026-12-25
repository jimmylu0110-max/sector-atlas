import * as T from './core.mjs';
const B={slots:5,hot:5,heatKey:'h60',needUp:true,liq:5e7,support:0.85,ext:0.10,rank:'r120',stop:0.12,exit:'ma60',trail:0.2,mkt:'a60'};
const Y=[2020,2021,2022,2023,2024,2025,2026];const span=y=>[`${y}-01-01`,y===2026?'2026-12-24':`${y}-12-31`];
const f=(r)=>`${((r.eq-1)*100).toFixed(0)}%`;
console.log('0050'.padEnd(26),Y.map(y=>(T.bench(...span(y))*100).toFixed(0)+'%').join('\t'));
const V=JSON.parse(process.argv[2]||'[["基準",{}]]');
for(const [n,x] of V){const p={...B,...x};const rs=Y.map(y=>T.run(p,...span(y)));const all=T.run(p,'2020-01-01','2026-12-24');
 console.log(n.padEnd(24,'　'),rs.map(f).join('\t'),'| 連續7年',f(all),'回落',(all.mdd*100).toFixed(0)+'%','筆數',all.n,'勝率',(all.win*100).toFixed(0)+'%','平均抱',all.avgDays.toFixed(0)+'天')}
