/* Per-stock participation relative to other members, using aligned daily closes. */
const stockSectorLinkCache=new Map();
coMoveMetric=function(co){
 const broad=co.groupId.startsWith('official-');
 const members=uniqCompanies().filter(x=>x.market===co.market&&x.groupId===co.groupId),peers=members.filter(x=>x.yahoo!==co.yahoo);
 const signature=members.map(x=>{const bars=quoteFor(x)?.bars||[];return [x.yahoo,bars.length,bars.at(-1)?.date,bars.at(-1)?.c].join(':')}).join('|');
 const cached=stockSectorLinkCache.get(co.yahoo);if(cached?.signature===signature)return cached.result;
 const insufficient=(reason,days=0)=>({label:'樣本不足',value:null,n:peers.length,days,detail:reason});
 let result;
 if(peers.length<2)result=insufficient('同板塊至少需要另外兩檔有行情的股票');
 else{
  const own=dailyReturns(co),peerReturns=peers.map(dailyReturns),latest=members.map(x=>quoteFor(x)?.bars?.at(-1)?.date||'').sort().at(-1)||'';
  const ownLatest=[...own.keys()].at(-1)||'';
  const stale=!ownLatest||!latest||Date.parse(latest)-Date.parse(ownLatest)>7*86400000;
  const aligned=[...own].filter(([date])=>peerReturns.filter(p=>p.has(date)).length>=2)
   .slice(-20).map(([date,stock])=>({date,stock,peer:mean(peerReturns.filter(p=>p.has(date)).map(p=>p.get(date)))}));
  if(stale)result=insufficient('個股日線與板塊最新交易日相差超過七日',aligned.length);
  else if(aligned.length<12)result=insufficient('需至少十二個共同交易日與兩檔同板塊股票',aligned.length);
  else{
   const mx=mean(aligned.map(x=>x.stock)),my=mean(aligned.map(x=>x.peer));
   const numerator=aligned.reduce((sum,x)=>sum+(x.stock-mx)*(x.peer-my),0);
   const dx=Math.sqrt(aligned.reduce((sum,x)=>sum+(x.stock-mx)**2,0));
   const dy=Math.sqrt(aligned.reduce((sum,x)=>sum+(x.peer-my)**2,0));
   if(!dx||!dy)result=insufficient('共同交易日價格變化不足，無法計算相關係數',aligned.length);
   else{
    const corr=Math.max(-1,Math.min(1,numerator/dx/dy));
    const recent=aligned.slice(-10),concordance=recent.filter(x=>x.stock*x.peer>0).length/recent.length;
    const lastFive=aligned.slice(-5),ownFive=lastFive.reduce((sum,x)=>sum+x.stock,0);
    const eligiblePeers=peerReturns.filter(p=>lastFive.every(x=>p.has(x.date)));
    const peerBreadth=eligiblePeers.filter(p=>{
     const values=lastFive.map(x=>p.get(x.date));return values.every(finite)&&values.reduce((a,b)=>a+b,0)>0;
    }).length/eligiblePeers.length;
    const score=Math.round(50*Math.max(0,corr)+25*concordance+25*(ownFive>0?peerBreadth:0));
    if(eligiblePeers.length<2)result=insufficient('近五日需至少兩檔同板塊股票有完整日線',aligned.length);
    else result={label:(broad?'同業':'')+(score>=65?'強連動':score>=40?'中連動':'弱連動'),value:score/100,n:eligiblePeers.length,days:aligned.length,
     detail:`截至 ${aligned.at(-1).date}；與同板塊其他 ${eligiblePeers.length} 檔的等權日報酬比較，共同 ${aligned.length} 日。${broad?'官方大類僅供同業比較，成分可能不是同一題材。':''}分數＝正相關 50 分＋近十日同向 25 分＋近五日個股上漲時同業上漲廣度 25 分；相關係數 ${corr.toFixed(2)}、同向 ${Math.round(concordance*100)}%、同業上漲 ${Math.round(peerBreadth*100)}%。不同於上漲機率。`};
   }
  }
 }
 stockSectorLinkCache.set(co.yahoo,{signature,result});return result;
};
if(typeof renderMomentumBoard==='function')renderMomentumBoard();
if(typeof active!=='undefined'&&active&&typeof renderPanel==='function')renderPanel();
