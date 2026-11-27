// Factor backtest for 產業星圖 scoring.
// Usage: node scripts/backtest/run.mjs <data-dir> [report.json]
// Data dir holds prices.json {iso:{symbol:[o,h,l,c,v,turnover,ref]}} and flows.json {iso:{code:[foreign,trust,dealer]}}.
// Every factor uses only data up to and including the signal date; returns are measured from that close.
import fs from 'node:fs';
const dir=process.argv[2]||'bt-data',reportPath=process.argv[3];
const prices=JSON.parse(fs.readFileSync(dir+'/prices.json','utf8')),flows=JSON.parse(fs.readFileSync(dir+'/flows.json','utf8'));
const owners=JSON.parse(fs.readFileSync('dist/client/ownership-history.json','utf8')).series;
const margin={};for(const f of ['margin-history-2025.json','margin-history-2026.json'])for(const [c,rows] of Object.entries(JSON.parse(fs.readFileSync('dist/client/'+f,'utf8')).rows))(margin[c]??=new Map(),rows.forEach(r=>margin[c].set(r.date,r.value)));
const dates=Object.keys(prices).filter(d=>Object.keys(prices[d]).length>500).sort(),N=dates.length;
const symbols=[...new Set(dates.flatMap(d=>Object.keys(prices[d])))].filter(s=>/^\d{4}\.TWO?$/.test(s));
const fin=Number.isFinite,mean=a=>a.reduce((s,v)=>s+v,0)/a.length,clamp=x=>Math.max(0,Math.min(1,x));

// ---- per-symbol aligned arrays ----
const S={};
for(const s of symbols){
 const code=s.split('.')[0],o=new Float64Array(N).fill(NaN),h=o.slice(),l=o.slice(),c=o.slice(),v=o.slice(),t=o.slice(),A=o.slice(),F=o.slice(),T=o.slice();
 let idx=1,lastC=NaN,first=-1;
 for(let i=0;i<N;i++){
  const r=prices[dates[i]][s];
  if(r&&fin(r[3])&&r[3]>0){[o[i],h[i],l[i],c[i],v[i],t[i]]=r.slice(0,6).map(x=>fin(x)?x:NaN);if(!fin(t[i])&&fin(v[i]))t[i]=v[i]*c[i];
   // Ex-rights safe daily return: close vs official reference price.
   const ref=fin(r[6])&&r[6]>0?r[6]:lastC;let ret=fin(ref)&&ref>0?c[i]/ref-1:0;if(Math.abs(ret)>0.11)ret=fin(lastC)?Math.max(-.1,Math.min(.1,c[i]/lastC-1)):0;
   if(first<0){first=i;idx=1}else idx*=1+ret;A[i]=idx;lastC=c[i]}
  const f=flows[dates[i]]?.[code];if(f){F[i]=f[0];T[i]=f[1]}
 }
 if(first>=0)S[s]={code,o,h,l,c,v,t,A,F,T,first};
}
const flowDayOk=dates.map(d=>flows[d]&&Object.keys(flows[d]).length>1000);
// weekly over-400 holder share
const own={};for(const [code,rows] of Object.entries(owners))own[code]=rows.filter(r=>fin(r.over400)).map(r=>({d:r.date,v:r.over400}));

// ---- helpers over windows ----
const sum=(a,i,n)=>{let x=0,k=0;for(let j=i-n+1;j<=i;j++){if(j<0||!fin(a[j]))continue;x+=a[j];k++}return k?x:NaN};
const cnt=(a,i,n)=>{let k=0;for(let j=i-n+1;j<=i;j++)if(j>=0&&fin(a[j]))k++;return k};
const avgLast=(a,i,n)=>{const vals=[];for(let j=i;j>=0&&vals.length<n;j--)if(fin(a[j]))vals.push(a[j]);return vals.length===n?mean(vals):NaN};
const flowWin=(a,i,n)=>{const out=[];for(let j=i;j>=0&&out.length<n;j--){if(!flowDayOk[j])continue;out.unshift(fin(a[j])?a[j]:0)}return out.length===n?out:null};

function flowPart(vals,avgVol){ // same as site's chipFlowPart (v2)
 if(!vals)return NaN;const buy=vals.filter(x=>x>0).length,net=vals.reduce((s,x)=>s+x,0),gross=vals.reduce((s,x)=>s+Math.abs(x),0);let st=0;for(let k=vals.length-1;k>=0&&vals[k]>0;k--)st++;
 const base=avgVol>0?5*avgVol:null,str=base?clamp(net/base/.10):gross?clamp(net/gross)*.5:0;return 25*buy/5+45*str+30*st/5}
function flowPartOld(vals){if(!vals)return NaN;const buy=vals.filter(x=>x>0).length,net=vals.reduce((s,x)=>s+x,0),gross=vals.reduce((s,x)=>s+Math.abs(x),0);let st=0;for(let k=4;k>=0&&vals[k]>0;k--)st++;return 30*buy/5+(gross?40*Math.max(0,net/gross):0)+30*st/5}

function flowGeneric(vals,avgVol,wF,wS,wK,mode,cap=.10){if(!vals)return NaN;const buy=vals.filter(x=>x>0).length,net=vals.reduce((s,x)=>s+x,0),gross=vals.reduce((s,x)=>s+Math.abs(x),0);let st=0;for(let k=vals.length-1;k>=0&&vals[k]>0;k--)st++;
 const str=mode==='vol'?(avgVol>0?clamp(net/(5*avgVol)/cap):NaN):gross?Math.max(0,net/gross):0;return wF*buy/5+wS*str+wK*st/5}
function techOld(x,i){ // the site's 11-item technical score on adjusted closes
 const a=[];for(let j=0;j<=i;j++)if(fin(x.c[j]))a.push({c:x.A[j]/x.A[i]*x.c[i],h:x.h[j]*x.A[j]/x.c[j]/x.A[i]*x.c[i],v:x.v[j]});
 if(a.length<65)return NaN;const cl=a.map(b=>b.c),ma=(arr,n)=>mean(arr.slice(-n)),price=cl.at(-1),m5=ma(cl,5),m20=ma(cl,20),m60=ma(cl,60),p20=ma(cl.slice(0,-5),20),p60=ma(cl.slice(0,-5),60),r5=price/cl.at(-6)-1,r20=price/cl.at(-21)-1,prev=cl.at(-2),high=Math.max(...a.slice(-21,-1).map(b=>b.h)),vol20=mean(a.slice(-21,-1).map(b=>b.v)),rv=vol20>0?a.at(-1).v/vol20:NaN;
 if(!fin(rv))return NaN;
 const raw=10*clamp((price/m5-1+.01)/.02)+10*clamp((m5/m20-1+.015)/.03)+10*clamp((m20/m60-1+.02)/.04)+10*clamp((m20/p20-1)/.03)+10*clamp((m60/p60-1)/.015)+10*clamp(r5/.06)+10*clamp(r20/.15)+10*clamp((price/high-.9)/.1)+(price>high?5:0)+10*clamp((rv-.5)/1.5)+(price>prev?5*clamp((rv-.8)/1.2):0);
 return Math.min(price<m60?25:100,raw);
}

// ---- factor computation per (symbol,date) ----
function factors(x,i){
 if(!fin(x.c[i])||cnt(x.c,i,65)<60||i-x.first<65)return null;
 const turn20=avgLast(x.t,i,20);if(!(turn20>=1e7))return null; // NT$10M average daily turnover
 const A=x.A,ret=k=>A[i]/A[i-k]-1;
 const dr=[];for(let j=i-19;j<=i;j++)if(fin(A[j])&&fin(A[j-1]))dr.push(A[j]/A[j-1]-1);const sd=Math.sqrt(mean(dr.map(r=>r*r))-mean(dr)**2)||NaN;
 let hi20=-Infinity,lo20=Infinity,hi60=-Infinity;for(let j=i-20;j<i;j++){if(!fin(A[j]))continue;const adj=A[j]/x.c[j];hi20=Math.max(hi20,x.h[j]*adj);lo20=Math.min(lo20,x.l[j]*adj)}for(let j=i-60;j<i;j++)if(fin(A[j]))hi60=Math.max(hi60,x.h[j]*A[j]/x.c[j]);
 const ma=(n,off=0)=>{let s=0,k=0;for(let j=i-off;j>i-off-n;j--)if(fin(A[j])){s+=A[j];k++}return k>=n-2?s/k:NaN};
 const m20=ma(20),m60=ma(60),m20p=ma(20,5),m60p=ma(60,5),vol20=avgLast(x.v,i-1,20),vol5=avgLast(x.v,i,5);
 // MA20 crossed above MA60 within last 10 days
 let crossAge=NaN;for(let k=0;k<=10;k++){const a=ma(20,k),b=ma(60,k),a1=ma(20,k+1),b1=ma(60,k+1);if(a>b&&a1<=b1){crossAge=k;break}}
 const f5=flowWin(x.F,i,5),t5=flowWin(x.T,i,5),f20=flowWin(x.F,i,20),t20=flowWin(x.T,i,20),fprev=flowWin(x.F,i-5,10),tprev=flowWin(x.T,i-5,10);
 const vol20sum=sum(x.v,i,20),vol5sum=sum(x.v,i,5);
 const out={
  techOld:techOld(x,i),r5:ret(5),r20:ret(20),r60:ret(60),volAdj20:fin(sd)&&sd>0?ret(20)/(sd*Math.sqrt(20)):NaN,
  near20:A[i]/hi20,near60:A[i]/hi60,breakout:A[i]>hi20?1:0,base20:(hi20-lo20)/A[i],ext20:A[i]/m20-1,
  slope20:m20/m20p-1,above60:A[i]>m60?1:0,trendUp:m20>m60?1:0,cross:fin(crossAge)?1:0,
  rvol5:vol20>0?vol5/vol20:NaN,
  chipOld:f5&&t5?(flowPartOld(f5)+flowPartOld(t5))/2:NaN,
  chipNew:f5&&t5?(flowPart(f5,vol20)+flowPart(t5,vol20))/2:NaN,
  f5v:f5?f5.reduce((s,v)=>s+v,0)/vol5sum:NaN,t5v:t5?t5.reduce((s,v)=>s+v,0)/vol5sum:NaN,
  f20v:f20?f20.reduce((s,v)=>s+v,0)/vol20sum:NaN,t20v:t20?t20.reduce((s,v)=>s+v,0)/vol20sum:NaN,
  fTurn:f5&&fprev?(fprev.reduce((s,v)=>s+v,0)<0&&f5.reduce((s,v)=>s+v,0)>0?1:0):NaN,
  tTurn:t5&&tprev?(tprev.reduce((s,v)=>s+v,0)<=0&&t5.reduce((s,v)=>s+v,0)>0?1:0):NaN,
  chipC:f5&&t5?(flowGeneric(f5,vol20,40,20,40,'ng')+flowGeneric(t5,vol20,40,20,40,'ng'))/2:NaN,
  chipD:f5&&t5?(flowGeneric(f5,vol20,40,20,40,'vol')+flowGeneric(t5,vol20,40,20,40,'vol'))/2:NaN,
  chipE:f5&&t5?.4*flowPartOld(f5)+.6*flowPartOld(t5):NaN,
  chipF:f5&&t5?(flowGeneric(f5,vol20,50,0,50,'ng')+flowGeneric(t5,vol20,50,0,50,'ng'))/2:NaN,
  chipG:f5&&t5?(flowGeneric(f5,vol20,30,40,30,'vol',.03)+flowGeneric(t5,vol20,30,40,30,'vol',.03))/2:NaN,
  tBuyDays:t5?t5.filter(v=>v>0).length:NaN,fBuyDays:f5?f5.filter(v=>v>0).length:NaN
 };
 // 20-day net buying vs this stock's own last ~120 days of 20-day windows (own-history percentile)
 for(const [key,arr] of [['fCumPct',x.F],['tCumPct',x.T]]){const now=flowWin(arr,i,20);if(!now)continue;const vNow=now.reduce((s,v)=>s+v,0)/sum(x.v,i,20),hist=[];for(let j=i-120;j<=i-5;j+=5){const w=flowWin(arr,j,20),vs=sum(x.v,j,20);if(w&&vs>0)hist.push(w.reduce((s,v)=>s+v,0)/vs)}if(hist.length>=15&&fin(vNow))out[key]=hist.filter(v=>v<vNow).length/hist.length}
 // margin balance change over 10 trading days (lots); falling margin with rising price = cleaner chips
 const mg=margin[x.code];if(mg&&i>=10){const a=mg.get(dates[i]),b=mg.get(dates[i-10]);if(fin(a)&&fin(b)&&b>50)out.margin10=(a-b)/b}
 // holders: 4-week change in >400-lot share, z vs own trailing 52-week distribution of 4-week changes
 const ser=own[x.code];if(ser){const d=dates[i];let k=-1;for(let j=ser.length-1;j>=0;j--)if(ser[j].d<=d){k=j;break}
  if(k>=26){const hist=ser.slice(Math.max(0,k-52),k).map(r=>r.v);out.holdPct=hist.filter(v=>v<ser[k].v).length/hist.length}
  if(k>=4){const ch=ser[k].v-ser[k-4].v,hist=[];for(let j=Math.max(4,k-52);j<k;j++)hist.push(ser[j].v-ser[j-4].v);if(hist.length>=20){const m=mean(hist),s=Math.sqrt(mean(hist.map(v=>(v-m)**2)));out.hold4=ch;out.holdZ=s>0?(ch-m)/s:NaN}}}
 return out;
}

// ---- build panel ----
const H=[5,10,20],panel=[];
const startIdx=dates.findIndex((d,i)=>i>=65&&flowDayOk.slice(0,i+1).filter(Boolean).length>=25);
for(let i=Math.max(startIdx,0);i<N-5;i++){
 const rows=[];for(const s of symbols){const x=S[s];if(!x)continue;const f=factors(x,i);if(!f)continue;const fwd={};for(const h of H){if(i+h<N&&fin(x.A[i+h])&&fin(x.A[i]))fwd[h]=x.A[i+h]/x.A[i]-1;
  // max run-up within 20 days (起漲 capture)
 }let mx=NaN;if(i+20<N){mx=-Infinity;for(let j=i+1;j<=i+20;j++)if(fin(x.A[j]))mx=Math.max(mx,x.h[j]*x.A[j]/x.c[j]/x.A[i]-1)}rows.push({s,f,fwd,mx})}
 if(rows.length<300)continue;
 for(const h of H){const v=rows.map(r=>r.fwd[h]).filter(fin);if(!v.length)continue;const m=mean(v);for(const r of rows)if(fin(r.fwd[h]))r.fwd['x'+h]=r.fwd[h]-m}
 panel.push({date:dates[i],rows});
}
console.log('dates',N,dates[0],dates.at(-1),'signal days',panel.length,panel[0]?.date,panel.at(-1)?.date,'avg universe',Math.round(mean(panel.map(p=>p.rows.length))));
export {panel,dates};
if(reportPath!==undefined||process.argv[1].endsWith('run.mjs'))fs.writeFileSync((reportPath||'/tmp/panel')+'.panel.json',JSON.stringify(panel));
