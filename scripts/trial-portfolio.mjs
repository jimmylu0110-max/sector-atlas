// 「試驗」：照焦點規則 A 自動模擬一個帳戶（從 2026-12-22 開始），每天收盤後更新一次。
// 用法：node scripts/trial-portfolio.mjs   （GitHub Actions 每天跑；同一天重跑不會重複處理）
// 規則和回測一樣：
//  - 前一天收盤「符合」、大盤收盤在 20 日線上 → 隔天開盤買；開盤比前一天收盤高超過 3% 就不買
//  - 資金分 10 份，最多 10 檔；有空位時依技術名次從前面補；前面的開高超過 3% 不買，就往下一檔遞補（同回測）
//  - 每天收盤檢查（用收盤價賣）：跌破買進價 7%；收盤曾經 ≥ 買進價 10% 後，跌破前 10 天最低價；跌破 60 日線
//  - 成本：買 0.1425%、賣 0.1425% + 證交稅 0.3%
import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';

const SITE=process.env.SITE||'https://sector-atlas.jimmylu0110.workers.dev';
const ROOT=path.resolve('dist/client');const DATA=path.join(ROOT,'data');
const OUT=path.join(DATA,'trial','portfolio.json');
const START=process.env.TRIAL_START||'2026-12-22';     // 第一個買進日
const SLOTS=10,CAPITAL=1_000_000,FEE=0.001425,TAX=0.003,STOP=0.07,TRIG=0.10,LB=10,GAP=0.03;

const ctx={};vm.runInNewContext(fs.readFileSync(path.join(ROOT,'focus-trial-rule.js'),'utf8'),ctx);
const {focusTrialJudge:judge,focusTrialPriceStats:priceStats,focusTrialMarket:marketOf}=ctx;
const readJson=p=>{try{return JSON.parse(fs.readFileSync(p,'utf8'))}catch{return null}};
const LOCAL={'/api/daily-tiers':process.env.TIERS_FILE,'/api/main-force-board':process.env.MFB_FILE};
const getJson=async u=>{if(LOCAL[u])return readJson(LOCAL[u]);for(let i=0;i<3;i++){try{const r=await fetch(SITE+u,{headers:{'user-agent':'trial-portfolio-bot'}});if(r.ok)return await r.json()}catch{}await new Promise(r=>setTimeout(r,3000))}return null};
const r2=x=>Math.round(x*100)/100;

// ---- 日線：data/days（最近約 50 天，官方）＋ data/long（較長歷史，只補收盤算 60 日線）
const dayFiles=fs.readdirSync(path.join(DATA,'days')).filter(f=>/^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
const days=dayFiles.map(f=>readJson(path.join(DATA,'days',f))).filter(d=>d?.date&&d.quotes);
const dates=days.map(d=>d.date);
const barCache=new Map();
function barsOf(sym){
 if(barCache.has(sym))return barCache.get(sym);
 const code=sym.split('.')[0],map=new Map();
 const long=readJson(path.join(DATA,'long',code+'.json'));
 for(const b of long?.bars||[])if(Number.isFinite(b[4]))map.set(b[0],{date:b[0],o:b[1],h:b[2],l:b[3],c:b[4],v:null,long:true});
 for(const d of days){const q=d.quotes[sym];if(q&&Number.isFinite(q[3])&&q[3]>0)map.set(d.date,{date:d.date,o:q[0],h:q[1],l:q[2],c:q[3],v:q[4]})}
 const out=[...map.values()].sort((a,b)=>a.date<b.date?-1:1);barCache.set(sym,out);return out;
}
const barOn=(sym,d)=>barsOf(sym).find(b=>b.date===d)||null;
const barsUpTo=(sym,d)=>barsOf(sym).filter(b=>b.date<=d);
function ma60(sym,d){const c=barsUpTo(sym,d).slice(-60).map(b=>b.c);return c.length===60?c.reduce((s,x)=>s+x,0)/60:null}
function low10Before(sym,d){const a=barsUpTo(sym,d).filter(b=>b.date<d).slice(-LB);return a.length?Math.min(...a.map(b=>b.l)):null}
function low10Through(sym,d){const a=barsUpTo(sym,d).slice(-LB);return a.length?Math.min(...a.map(b=>b.l)):null}

// ---- 狀態
let st=readJson(OUT)||{version:1,rule:'A',start:START,capital:CAPITAL,cash:CAPITAL,asOf:null,holdings:[],orders:[],closed:[],skipped:[],nav:[],log:[]};

const tiers=await getJson('/api/daily-tiers');
if(!tiers?.rows||!tiers.asOf){console.log('拿不到每日層級，先不處理');process.exit(0)}
const D=tiers.asOf;
if(!dates.includes(D)){console.log(`日線還沒有 ${D}，等行情檔更新後再跑`);process.exit(0)}
const ix=readJson(path.join(DATA,'index-days.json'))?.TWSE||[];
if(!ix.some(r=>r.date===D)){console.log(`加權日線還沒有 ${D}`);process.exit(0)}
if(!st.asOf&&nextTradingDayGuess(D)<START){console.log(`試驗從 ${START} 開始；${D} 收盤還不用排清單`);process.exit(0)}
// 同一天再跑：不重算買賣，只用最新資料（主力等晚間才補齊）重排「下個交易日要買」的清單；開盤後就不再改
const REPLAN=st.asOf===D&&(()=>{const t=new Date(Date.now()+8*36e5),today=t.toISOString().slice(0,10),mins=t.getUTCHours()*60+t.getUTCMinutes();return today===D||mins<9*60})();
if(st.asOf&&D<=st.asOf&&!REPLAN){console.log(`已處理到 ${st.asOf}，沒有新的一天`);process.exit(0)}

const navAt=d=>st.cash+st.holdings.reduce((s,h)=>{const b=barsUpTo(h.symbol,d).at(-1);return s+h.shares*(b?.c??h.entry)},0);

// ---- 逐日處理：從上次處理日的下一個交易日到 D
const todo=st.asOf?dates.filter(d=>d>st.asOf&&d<=D):[];
for(const X of todo){
 // a) 開盤買進（前一天收盤排好的清單）
 const navPrev=st.nav.at(-1)?.nav??st.capital;
 for(const o of st.orders){
  if(st.holdings.length>=SLOTS)break;             // 名額滿了，後面的候補今天用不到
  const b=barOn(o.symbol,X);
  if(!b||!(b.o>0)){st.skipped.push({symbol:o.symbol,date:X,reason:'今天沒有成交'});continue}
  const gap=b.o/o.prevClose-1;
  if(gap>GAP){st.skipped.push({symbol:o.symbol,date:X,reason:`開盤比前一天收盤高 ${(gap*100).toFixed(1)}%，超過 3% 不追`,open:b.o});continue}
  const amount=Math.min(navPrev/SLOTS,st.cash/(1+FEE));if(amount<=0)continue;
  st.cash-=amount*(1+FEE);
  st.holdings.push({symbol:o.symbol,entryDate:X,entry:b.o,shares:amount/b.o,cost:amount,peak:b.o,trailOn:false,tierAtEntry:o.tier,rankAtEntry:o.rank});
 }
 st.orders=[];
 // a2) 前一天該賣但收盤鎖跌停賣不掉的：今天開盤沒鎖跌停就用開盤價賣；開盤也鎖住就等收盤，收盤還鎖住就再等一天
 const prevC=(sym,d)=>barsUpTo(sym,d).filter(x=>x.date<d).at(-1)?.c??null;
 const lockedDown=(sym,b,d)=>{const pc=prevC(sym,d);return pc!=null&&b.c<=pc*0.905&&b.c<=b.l+1e-9};
 const sell=(h,X,px,reason)=>{const proceeds=h.shares*px*(1-FEE-TAX);st.cash+=proceeds;const held=dates.filter(d=>d>=h.entryDate&&d<=X).length;st.closed.push({symbol:h.symbol,entryDate:h.entryDate,entry:h.entry,exitDate:X,exit:px,ret:proceeds/(h.cost*(1+FEE))-1,reason,days:held,cost:h.cost});st.holdings=st.holdings.filter(x=>x!==h)};
 for(const h of [...st.holdings].filter(h=>h.pendingSell)){
  const b=barOn(h.symbol,X);if(!b)continue;const pc=prevC(h.symbol,X);
  if(pc!=null&&b.o>pc*0.905+1e-9){sell(h,X,b.o,h.pendingSell+'（前一天鎖跌停賣不掉，今天開盤賣出）');continue}
  if(!lockedDown(h.symbol,b,X)){sell(h,X,b.c,h.pendingSell+'（前一天鎖跌停賣不掉，今天收盤賣出）');continue}
  h.pendingDays=(h.pendingDays||1)+1;
 }
 // b) 收盤檢查出場（順序同回測：停損 → 移動停利 → 60 日線）
 for(const h of [...st.holdings]){
  if(h.pendingSell)continue;
  const b=barOn(h.symbol,X);if(!b)continue;               // 停牌：不動
  h.peak=Math.max(h.peak,b.c);if(h.peak>=h.entry*(1+TRIG))h.trailOn=true;
  let reason=null;
  if(b.c<=h.entry*(1-STOP))reason='停損：收盤跌破買進價 7%';
  else if(h.trailOn){const lo=low10Before(h.symbol,X);if(lo!=null&&b.c<lo)reason=`移動停利：收盤跌破前 10 天最低價 ${r2(lo)}`}
  if(!reason){const m=ma60(h.symbol,X);if(m!=null&&b.c<m)reason=`跌破 60 日線 ${r2(m)}`}
  if(reason){
   // 收盤鎖跌停（收在跌停價且是當天最低）＝掛賣也賣不掉：記下來，下個交易日開盤再賣
   if(lockedDown(h.symbol,b,X)){h.pendingSell=reason;h.pendingSince=X;h.pendingDays=1;continue}
   sell(h,X,b.c,reason);
  }
 }
 // c) 收盤淨值
 const t=ix.find(r=>r.date===X)?.c??null;
 st.nav.push({date:X,nav:navAt(X),taiex:t});
}

// ---- 用 D 收盤排出「明天開盤要買」的清單
const mfb=await getJson('/api/main-force-board');
function mf5(sym){const r=mfb?.rows?.[sym];if(!r||!mfb.dates)return null;const pts=mfb.dates.map((d,i)=>[d,r.v[i]]).filter(([d,v])=>d<=D&&Number.isFinite(v)).slice(-5);return pts.length?pts.reduce((s,[,v])=>s+v,0):null}
const market=marketOf(ix,D);
const held=new Set(st.holdings.map(h=>h.symbol));
const cands=[];
for(const [sym,r] of Object.entries(tiers.rows)){
 const t=r.t;if(!t||!Number.isInteger(t.tier)||t.tier>2||held.has(sym))continue;
 const ps=priceStats(barsUpTo(sym,D));if(!ps||ps.date!==D)continue;
 const j=judge({...ps,broken:r.cont?.broken==null?ps.below60:!!r.cont.broken,tier:t.tier,tmove:t.move,tdays:t.days,crank:r.c?.rank,mf5:mf5(sym)});
 if(j.status==='pass')cands.push({symbol:sym,rank:t.rank,tier:t.tier,prevClose:ps.close,atr:r2(ps.atr),signalDate:D,maxOpen:r2(ps.close*(1+GAP))});
}
cands.sort((a,b)=>a.rank-b.rank);
const free=Math.max(0,SLOTS-st.holdings.length);
const startOk=dates.indexOf(D)>=0&&(START<=nextTradingDayGuess(D));
st.orders=market?.above&&startOk&&free>0?cands.slice(0,free+15):[];   // 前 free 檔是預定，後面是候補（開高不追時依序遞補）
st.free=free;
st.waiting=market?.above?[]:cands.slice(0,free).map(c=>c.symbol);  // 大盤在 20 日線下：符合但先不買
st.market=market?{date:market.date,close:r2(market.close),ma20:r2(market.ma20),above:market.above}:null;

// ---- 每檔持股的明天提醒
for(const h of st.holdings){
 const b=barsUpTo(h.symbol,D).at(-1),m=ma60(h.symbol,D),lo=low10Through(h.symbol,D);
 h.lastClose=b?.c??null;h.lastDate=b?.date??null;
 h.days=dates.filter(d=>d>=h.entryDate&&d<=D).length;
 h.stopPrice=r2(h.entry*(1-STOP));h.trigPrice=r2(h.entry*(1+TRIG));
 h.trailLine=h.trailOn&&lo!=null?r2(lo):null;h.ma60=m!=null?r2(m):null;
 h.ret=b?b.c/h.entry-1:0;
}
if(!st.asOf&&!st.nav.length&&!REPLAN)st.nav.push({date:D,nav:st.capital,taiex:ix.find(r=>r.date===D)?.c??null});
st.asOf=D;st.updatedAt=new Date().toISOString();
st.closed=st.closed.slice(-200);st.skipped=st.skipped.slice(-60);st.nav=st.nav.slice(-400);
fs.mkdirSync(path.dirname(OUT),{recursive:true});fs.writeFileSync(OUT,JSON.stringify(st));
console.log(`試驗：處理到 ${D}，持有 ${st.holdings.length} 檔，明天要買 ${st.orders.length} 檔，大盤${market?.above?'在':'不在'} 20 日線上，淨值 ${Math.round(navAt(D)).toLocaleString()}`);

function nextTradingDayGuess(d){const t=new Date(d+'T00:00:00Z');do{t.setUTCDate(t.getUTCDate()+1)}while([0,6].includes(t.getUTCDay()));return t.toISOString().slice(0,10)}
