/* Restore confirmed observations before first paint; source dates remain unchanged. */
function readSavedMarket(key,fallback={}){try{const value=JSON.parse(localStorage.getItem('atlas-saved-'+key)||'null');return value?.schema===1?value.data:fallback}catch{return fallback}}
function writeSavedMarket(key,data){try{localStorage.setItem('atlas-saved-'+key,JSON.stringify({schema:1,data}));return true}catch{return false}}
function saveQuoteCheckpoint(){
 if(typeof quotes==='undefined')return;
 const chosen=new Set(typeof visibleRankingMinuteSymbols==='function'?visibleRankingMinuteSymbols().slice(0,100):[]);if(typeof selectedCompany!=='undefined'&&selectedCompany)chosen.add(selectedCompany);
 const out={};for(const [symbol,q]of Object.entries(quotes)){const {bars,series,...rest}=q;out[symbol]={...rest,...(chosen.has(symbol)?{bars:(bars||[]).slice(-260)}:{})}}
 if(!writeSavedMarket('quotes',out))writeSavedMarket('quotes',Object.fromEntries(Object.entries(out).map(([k,{bars,...r}])=>[k,r])));
 if(typeof intradayVolume!=='undefined')writeSavedMarket('live',Object.fromEntries(Object.entries(intradayVolume).filter(([,r])=>r?.sessionDate&&Number.isFinite(r.price)).map(([k,{series,...r}])=>[k,r])));
}
let savedMarketTimer;
function scheduleMarketCheckpoint(){if(savedMarketTimer)return;savedMarketTimer=setTimeout(()=>{savedMarketTimer=null;saveQuoteCheckpoint()},800)}
if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{if(document.hidden)saveQuoteCheckpoint()});
window.addEventListener('pagehide',()=>{saveQuoteCheckpoint();if(typeof monthlyRevenueCache!=='undefined')writeSavedMarket('monthly',monthlyRevenueCache)});

function saveFinancialCheckpoint(){
 const rows=Object.entries(fundamentals).sort((a,b)=>(b[1]._attemptAt||0)-(a[1]._attemptAt||0));
 const out={};let size=0;for(const [symbol,data]of rows){const bytes=JSON.stringify(data).length;if(size+bytes>800000)continue;out[symbol]=data;size+=bytes}
 if(writeSavedMarket('finance',out)){try{localStorage.removeItem('atlas-finance-cache-v5')}catch{}}
}

// A zero-volume Taiwan equity bar is not a completed trading observation.
// 同一份報價（同一物件、K 線數與最後一根不變）重複呼叫時直接用上次結果；排行榜一次重畫會呼叫上萬次。
const tradingQuoteMemo=new WeakMap();
function tradingQuoteOnly(symbol,q){
 if(!q||!Array.isArray(q.bars))return q;const lb=q.bars.at(-1),m=tradingQuoteMemo.get(q);
 if(m&&m.n===q.bars.length&&m.c===lb?.c&&m.v===lb?.v&&m.d===lb?.date&&m.s===symbol)return m.r;
 const r=tradingQuoteOnlyRaw(symbol,q);tradingQuoteMemo.set(q,{n:q.bars.length,c:lb?.c,v:lb?.v,d:lb?.date,s:symbol,r});return r;
}
function tradingQuoteOnlyRaw(symbol,q){
 if(!q||! /\.(TW|TWO)$/.test(symbol)||!Array.isArray(q.bars)||!q.bars.some(b=>b.v===0))return q;
 const bars=q.bars.filter(b=>b.v!==0),last=bars.at(-1);if(!last)return {...q,bars:[],series:[],rvol:null};
 const prior=bars.slice(-21,-1),average=prior.length===20&&prior.every(b=>Number.isFinite(b.v))?prior.reduce((n,b)=>n+b.v,0)/20:null;
 const result={...q,bars,series:bars.slice(-90).map(b=>b.c),rvol:average>0&&Number.isFinite(last.v)?last.v/average:null};
 if(last.date!==q.date){result.date=last.date;result.price=last.c;result.asOf=last.t||null;result.partial=false;for(const n of [1,5,20,60]){const prev=bars.at(-1-n);result['r'+n]=prev?.c>0?(last.c/prev.c-1)*100:null}result.referencePrice=bars.at(-2)?.c??null}
 return result;
}
