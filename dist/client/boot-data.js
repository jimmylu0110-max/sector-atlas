/* 開站精簡資料（data/boot、data/hist，由 scripts/build-boot-data.mjs 產生）的還原與共用工具。
   首頁只載排行榜要用的；單一個股的長歷史（融資、月營收、集保來源）打開那檔時才讀。 */
const bootJson=(name,options={})=>fetch('/data/boot/'+name+'.json',options).then(r=>{if(!r.ok)throw Error('boot '+name);return r.json()});
function unpackBootQuotes(pack){
 const out={},dates=pack?.dates||[];
 for(const [symbol,p] of Object.entries(pack?.q||{})){
  const ix=p.d.length===2&&p.d[1]<0?Array.from({length:-p.d[1]},(_,i)=>p.d[0]+i):p.d,cols=p.b.map(c=>Array.isArray(c)?c:null),consts=p.b.map(c=>Array.isArray(c)?null:c.v),bars=new Array(ix.length);
  for(let i=0;i<ix.length;i++){const b={date:dates[ix[i]]};for(let k=0;k<p.k.length;k++){const v=cols[k]?cols[k][i]:consts[k];if(v!=='~')b[p.k[k]]=v}bars[i]=b}
  const q={...p.m,bars};if(typeof p.s==='number')q.series=bars.slice(-p.s).map(b=>b.c);else if(p.s)q.series=p.s;out[symbol]=q;
 }
 return out;
}
function unpackBootFlows(pack){
 const n=pack.days.length,skip=n-pack.dealerDays,out={};
 pack.days.forEach((date,i)=>{const markets={};if(pack.ok[i]&1)markets.TWSE='ok';if(pack.ok[i]&2)markets.TPEX='ok';out[date]={date,rows:{},details:{},markets,unit:'shares',source:'TWSE T86 / TPEx dailyTrade',status:'ok'}});
 for(const [symbol,[mk,foreign,trust,dealer,moved=0]] of Object.entries(pack.rows)){const now=mk?'TPEX':'TWSE',before=mk?'TWSE':'TPEX';
  for(let i=0;i<n;i++){const f=foreign[i],t=trust[i];if(f===null||t===null)continue;const day=out[pack.days[i]],market=i<moved?before:now;day.details[symbol]={foreign:f,trust:t,market};if(i>=skip){const d=dealer[i-skip];day.details[symbol].dealer=d;day.rows[symbol]=f+t+d}}}
 return out;
}
/* 多份資料幾乎同時到達時，只重畫一次 */
let bootPaintTimer=0;
function bootPaint(){clearTimeout(bootPaintTimer);bootPaintTimer=setTimeout(()=>{if(typeof drawMap==='function')drawMap();if(typeof renderMomentumBoard==='function')renderMomentumBoard();if(typeof refreshAnalysisWorkspace==='function')refreshAnalysisWorkspace();if(typeof renderPanel==='function'&&typeof active!=='undefined'&&active)renderPanel()},150)}
/* 個股歷史檔：同一檔案含代號後兩碼相同的約 20 檔，讀過就留在記憶體 */
const stockHistFiles=new Map();
function loadStockHist(symbol){
 if(!/^\d{4,6}$/.test(symbol||''))return Promise.resolve(null);const key=symbol.slice(-2);
 if(!stockHistFiles.has(key))stockHistFiles.set(key,fetch('/data/hist/'+key+'.json').then(r=>{if(!r.ok)throw Error('hist');return r.json()}).catch(()=>{setTimeout(()=>stockHistFiles.delete(key),30000);return null}));
 return stockHistFiles.get(key).then(d=>{const x=d?.rows?.[symbol];if(!x)return null;const iso=n=>{const s=String(n);return s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6)};return {margin:x.g.flatMap((value,i)=>value===null?[]:[{date:iso(d.days[i]),value}]),marginSource:d.source,monthly:x.r,ownSource:x.o[0],ownStatus:x.o[1]}});
}
