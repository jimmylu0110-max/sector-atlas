const Y=process.env.Y;const C=await import('./core.mjs');
const A={liq:3e7,fresh:10,extMax:15,stop:.07,trig:.10,lb:10,gap:.03,slots:10,mkt:'20'};
const R=[`${Y}-01-01`,`${Y}-12-31`];const b=C.bench(...R);
const N={slots:10},T={slots:5},Z={slots:0};
const V=[['現行20日線',{}],['20+60',{mkt:'both'}],['60日線',{mkt:'60'}],['不看大盤',{mkt:null}],['R1強10中5弱0',{mkt:null,regime:{S:N,M:T,W:Z}}],['R5只在強',{mkt:null,regime:{S:N,M:Z,W:Z}}],['天數≤1',{fresh:1}],['天數≤3',{fresh:3}],['天數≤5',{fresh:5}],['天數≤20',{fresh:20}]];
const out={year:Y,bench:+(b.ret*100).toFixed(1),benchMdd:+(b.mdd*100).toFixed(0)};
for(const [n,x] of V){const r=C.portfolio({...A,...x},...R);out[n]=[+((r.eq-1)*100).toFixed(1),+(r.mdd*100).toFixed(0),r.n,+(r.win*100).toFixed(0)]}
console.log(JSON.stringify(out));
