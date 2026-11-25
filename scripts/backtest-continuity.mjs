import fs from 'node:fs';
import vm from 'node:vm';
const context=vm.createContext({Response,Request,URL,Date,AbortSignal,console});
vm.runInContext(fs.readFileSync('dist/server/index.js','utf8').split('export default')[0],context);
const read=name=>JSON.parse(fs.readFileSync(`dist/client/${name}.json`,'utf8'));
const universe=read('market-universe'),seed=read('snapshot'),flows=read('institutional-history').days,directory=read('stock-directory');
const quotes={...universe.quotes};for(const [symbol,q]of Object.entries(seed.quotes||{}))if(!quotes[symbol]||(q.date>quotes[symbol].date||q.date===quotes[symbol].date&&(q.bars?.length||0)>(quotes[symbol].bars?.length||0)))quotes[symbol]=q;
const allowed=new Set(directory.rows.map(r=>r.yahoo));
const lastDate=Object.values(quotes).map(q=>q.date).filter(Boolean).sort().at(-1);
const dates=Object.keys(flows).filter(d=>flows[d]?.markets?.TWSE==='ok'&&flows[d]?.markets?.TPEX==='ok').map(d=>`${d.slice(0,4)}-${d.slice(4,6)}-${d.slice(6)}`).filter(d=>d<=lastDate).sort().slice(-20);
const snapshots=[];
for(const date of dates){
 const historical={};
 for(const [symbol,q]of Object.entries(quotes)){
  const bars=(q.bars||[]).filter(b=>b.date<=date),last=bars.at(-1);if(last?.date!==date||bars.length<65)continue;
  const volumes=bars.slice(-21,-1).map(b=>b.v);if(volumes.length!==20||!volumes.every(Number.isFinite)||!Number.isFinite(last.v))continue;
  const mean=volumes.reduce((a,b)=>a+b,0)/20;
  historical[symbol]={...q,bars,date,price:last.c,rvol:mean>0?last.v/mean:null,partial:false};
 }
 const snapshot=context.continuityClosingSnapshot(historical,flows,allowed,Date.parse(date+'T16:00:00+08:00'));
 if(snapshot)snapshots.push({...snapshot,source:'historical reconstruction',eligibleCount:snapshot.known.length});
}
const summary=context.summarizeContinuity(snapshots,dates);
const output={...summary,generatedAt:new Date().toISOString(),scope:allowed.size,method:'每日僅使用當日及之前K線與法人日報，技術60%＋籌碼40%，跌破60MA排除；延續性＝近20日強勢頻率60%＋近期加權歷史排名百分位40%；僅完整20日計分。',limitations:'現存股票名單回溯，存在存活者偏誤；歷史行情不足的公司不參與當日比較。這是回溯排名頻率，不是預測勝率或報酬回測。',snapshots};
fs.writeFileSync('dist/client/continuity-backtest.json',JSON.stringify(output));
console.log(JSON.stringify({days:snapshots.length,asOf:summary.asOf,scope:allowed.size,eligibleRange:[Math.min(...snapshots.map(s=>s.known.length)),Math.max(...snapshots.map(s=>s.known.length))],fullObservations:Object.values(summary.rows).filter(r=>r.observed===20).length,leaders:Object.entries(summary.rows).filter(([,r])=>r.score!==null).sort((a,b)=>b[1].score-a[1].score).slice(0,10)}));
