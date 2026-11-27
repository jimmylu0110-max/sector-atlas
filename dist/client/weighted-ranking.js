/* Reuse the report's audited weights; incomplete observations never become a total. */
rankingColumns.push(['weightedTotal','加權總分']);
const weightedSortValue=rankingSortValue;
rankingSortValue=function(co,key,item={}){return key==='weightedTotal'?(sharedWeightedReport(co).stale?.length?null:sharedWeightedReport(co).total):weightedSortValue(co,key,item)};
function weightedScoreCell(co){const report=sharedWeightedReport(co),labels={momentum:'動能',basic:'基本',industry:'產業',chips:'籌碼',technical:'技術',news:'新聞'},missing=Object.entries(report.scores).filter(([k,v])=>!finite(v)&&report.weights?.[k]!==0).map(([k])=>labels[k]),adjusted=report.newsStatus==='empty',stale=(report.stale||[]).map(k=>labels[k]),weights=Object.entries(labels).map(([k,label])=>label+decimal((report.weights?.[k]||0)*100,2)+'%').join('＋');return `<td class="weighted-score" title="${esc(weights)}${adjusted?'；已查無近30日新聞，新聞權重按比例分配':''}；資料日 ${esc(Object.entries(report.sourceDates||{}).map(([k,v])=>(labels[k]||k)+' '+(v||'未取得')).join('、'))}；缺項不補零"><button class="score-value-button" data-score-detail="${esc(co.yahoo)}">${decimal(report.total,1)}</button><small>${finite(report.total)?stale.length?'待更新 '+esc(stale.join('／')):adjusted?'／100 · 無新聞已調權':'／100 · 基本 '+decimal(report.scores.basic,0):'缺'+esc(missing.join('／'))}</small></td>`}
const weightedCells=rankingCells;rankingCells=function(co){return weightedCells(co)+weightedScoreCell(co)};
let weightedRefreshTimer=null,weightedLoadTimer=null,weightedScanRunning=false;
let sharedWeightedSnapshot=null,sharedWeightedPending=null,sharedWeightedRows=new Map(),sharedWeightedNextAt=0,sharedWeightedError=false;
const emptySharedReport={weights:{basic:.35,industry:.2,chips:.25,technical:.15,news:.05},scores:{basic:null,industry:null,chips:null,technical:null,news:null},coverage:0,subtotal:0,total:null};
function sharedWeightedReport(co){const frame=typeof rankingBatchPublished!=='undefined'?rankingBatchPublished.get(co.yahoo):null;return frame?.report?.synchronized?frame.report:sharedWeightedRows.get(co.yahoo)?.report||emptySharedReport}
function synchronizedWeightedReport(co,entry){
 const base=sharedWeightedRows.get(co.yahoo)?.report||emptySharedReport,scores={...base.scores},dates={...base.sourceDates},stale=new Set(base.stale||[]),iso=d=>/^\d{8}$/.test(d||'')?d.slice(0,4)+'-'+d.slice(4,6)+'-'+d.slice(6):d||'';
 for(const [key,value,date]of [['technical',entry.technical,entry.quoteDate],['chips',entry.chips,entry.chipDate]])if(finite(value)&&iso(date)>=iso(dates[key])&&date){scores[key]=value;dates[key]=date;if(Date.now()-Date.parse(iso(date))<7*86400000)stale.delete(key)}
 return {...base,...weightedComposition(scores,base.newsStatus),sourceDates:dates,stale:[...stale],synchronized:true,quoteAsOf:entry.quoteAsOf};
}
const localWeightedReport=companyReportScores;
companyReportScores=function(co){return sharedWeightedRows.has(co.yahoo)?sharedWeightedReport(co):localWeightedReport(co)};
function weightedSourceUniverse(){
 const known=new Map(uniqCompanies().map(co=>[co.yahoo,co]));
 return (sharedWeightedSnapshot?.rows||[]).map(row=>known.get(row.yahoo)||{...row,market:'TW',groupId:'official-'+row.industry,groupName:'官方產業分類'});
}
function weightedSyncStatus(){
 if(!sharedWeightedSnapshot)return sharedWeightedError?'加權總分：讀取失敗':'加權總分：讀取中';
 const s=sharedWeightedSnapshot;
 const ready=s.rows.filter(r=>finite(sharedWeightedReport(r).total)&&!sharedWeightedReport(r).stale?.length).length;
 const complete=s.total>0&&ready===s.total&&!sharedWeightedError&&!sharedWeightedPending;
 const state=sharedWeightedError?'更新失敗':sharedWeightedPending?'待套用':complete?'更新完成':'資料未齊';
 const latestQuote=typeof rankingBatchPublished!=='undefined'?Math.max(0,...[...rankingBatchPublished.values()].map(r=>Number(r.quoteAsOf)||0)):0;
 const updated=s.updatedAt?new Date(s.updatedAt):null,stamp=updated&&!Number.isNaN(updated.getTime())?updated.toLocaleString('sv-SE',{timeZone:'Asia/Taipei',hour12:false}).slice(0,16):'';
 return `加權總分：行情 ${latestQuote?new Date(latestQuote*1000).toLocaleString('sv-SE',{timeZone:'Asia/Taipei',hour12:false}).slice(0,19):'待取得'} · ${complete?'更新完成':`尚缺 ${s.total-ready} 檔`}${sharedWeightedError?' · 重試中':''}`;
}
function commitSharedWeighted(){
 if(!sharedWeightedPending)return;
 if(typeof batchInteractionBusy==='function'&&batchInteractionBusy()){setTimeout(commitSharedWeighted,500);return}
 sharedWeightedSnapshot=sharedWeightedPending;sharedWeightedPending=null;
 sharedWeightedRows=new Map(sharedWeightedSnapshot.rows.map(r=>[r.yahoo,r]));
 if(typeof rankingBatchPending!=='undefined')rankingBatchPending=true;else renderMomentumBoard({userAction:true});
}
function scheduleWeightedRankingRefresh(){if(weightedRefreshTimer!==null)return;weightedRefreshTimer=setTimeout(()=>{weightedRefreshTimer=null;renderMomentumBoard();if(active&&!selectedCompany)renderPanel()},160)}
async function loadVisibleWeightedScores(){
 weightedLoadTimer=null;if(document.hidden||weightedScanRunning||Date.now()<sharedWeightedNextAt)return;
 weightedScanRunning=true;sharedWeightedNextAt=Date.now()+(sharedWeightedSnapshot?.complete<sharedWeightedSnapshot?.total?5000:30000);
 try{
  const response=await fetch('/api/weighted-ranking',{cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error('unavailable');const data=await response.json();
  if(data.rule!=='weighted-35-20-25-15-5-v3'||data.status!=='ok'||!Array.isArray(data.rows)||!Number.isInteger(data.version))throw Error('invalid snapshot');
  sharedWeightedError=false;
  if(data.version>(sharedWeightedPending?.version??sharedWeightedSnapshot?.version??-1)){sharedWeightedPending=data;commitSharedWeighted()}
 }catch{sharedWeightedError=true}finally{weightedScanRunning=false;if(typeof paintBatchStatus==='function')paintBatchStatus()}
}
const weightedBoardRender=renderMomentumBoard;renderMomentumBoard=function(...args){weightedBoardRender(...args);if(weightedLoadTimer===null&&!weightedScanRunning)weightedLoadTimer=setTimeout(loadVisibleWeightedScores,200)};
document.addEventListener('visibilitychange',()=>{if(!document.hidden){sharedWeightedNextAt=0;loadVisibleWeightedScores()}});
setInterval(loadVisibleWeightedScores,5000);
document.addEventListener('click',e=>{if(!e.target.closest('[data-weighted-ranking]'))return;momentumMode='rank';rankingSortStates.set('momentum-rank',{key:'weightedTotal',dir:'desc'});renderMomentumBoard({userAction:true});loadVisibleWeightedScores()});
renderMomentumBoard();
