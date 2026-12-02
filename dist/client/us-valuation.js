/* 海外個股（美股等）的每日本益比：台股用官方每日本益比；海外沒有官方資料，
   改用「每日收盤價 ÷ 當時最近四季 EPS 合計」自行計算，讓本益比河流圖與估值百分位也能用。
   免費來源只有近 5–6 季的季 EPS；更早的年份用「年度 EPS」當作該年度結束時的四季合計（較粗略），
   所以河流圖約可回看 4–5 年。 */
(()=>{
 if(typeof dailyPeSamples!=='function')return;
 const base=dailyPeSamples,memo=new Map();
 dailyPeSamples=function(co){
  if(!co||co.market==='TW')return base(co);
  const f=(typeof fundamentals!=='undefined'&&fundamentals[co.yahoo])||{},q=quoteFor(co),bars=q?.bars||[];
  const eps=[...new Map((f.quarterly?.DilutedEPS||[]).filter(r=>finite(r.value)&&(!r.currency||!q?.currency||r.currency===q.currency)).map(r=>[r.date,r])).values()].sort((a,b)=>a.date.localeCompare(b.date));
  const annual=(f.annual?.DilutedEPS||[]).filter(r=>finite(r.value)&&(!r.currency||!q?.currency||r.currency===q.currency));
  const key=co.yahoo,sig=annual.length+'|'+bars.length+'|'+bars.at(-1)?.date+'|'+bars.at(-1)?.c+'|'+eps.length+'|'+eps.at(-1)?.date+'|'+eps.at(-1)?.value,old=memo.get(key);
  if(old?.sig===sig)return old.rows;
  // 連續四季（相鄰 60–120 天）才算一個 TTM
  const ttm=[];for(let i=3;i<eps.length;i++){const four=eps.slice(i-3,i+1);if(four.some((r,j)=>j&&(()=>{const d=(Date.parse(r.date)-Date.parse(four[j-1].date))/864e5;return d<60||d>120})()))continue;ttm.push({date:eps[i].date,eps:four.reduce((s,r)=>s+r.value,0)})}
  const firstQ=ttm[0]?.date||'9999';for(const a of annual)if(a.date<firstQ&&!ttm.some(t=>Math.abs(Date.parse(t.date)-Date.parse(a.date))<45*864e5))ttm.push({date:a.date,eps:a.value,approx:true});ttm.sort((a,b)=>a.date.localeCompare(b.date));
  const rows=[];let k=-1;
  for(const b of bars){if(!(b?.c>0))continue;while(k+1<ttm.length&&ttm[k+1].date<=b.date)k++;if(k<0)continue;const t=ttm[k];if(!(t.eps>0)||(Date.parse(b.date)-Date.parse(t.date))/864e5>(t.approx?400:200))continue;rows.push({date:b.date,value:b.c/t.eps,price:b.c,eps:t.eps,basis:'daily'})}
  memo.set(key,{sig,rows});return rows;
 };
})();
/* 每月營收只有台股有（美股只公布季營收），海外個股不顯示這張空卡 */
(()=>{if(typeof terminalModuleSupported!=='function')return;const base=terminalModuleSupported;terminalModuleSupported=function(co,id){if(co&&co.market!=='TW'&&/^finance:monthlyRevenue/.test(id))return false;return base(co,id)}})();
