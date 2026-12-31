/* Five-level summaries; never confuse transaction flows with ownership. */
function rankContextLevel(value,history,min=12){
 const a=history.filter(Number.isFinite);if(!Number.isFinite(value)||a.length<min)return null;
 const p=(a.filter(v=>v<value-1e-8).length+a.filter(v=>Math.abs(v-value)<=1e-8).length/2)/a.length;
 const i=p>=.8?4:p>=.6?3:p>=.4?2:p>=.2?1:0;
 return {label:['極低','偏低','中等','偏高','極高'][i],tone:['down','down-small','mid','up-small','up'][i],percentile:p*100,samples:a.length};
}
function rankContextMove(value,history,min=12){
 if(!Number.isFinite(value))return null;
 if(Math.abs(value)<1e-8)return {label:'持平',tone:'flat'};
 const a=history.filter(Number.isFinite).map(Math.abs).sort((a,b)=>a-b);if(a.length<min)return null;
 const bound=a[Math.ceil(a.length*.8)-1],big=Math.abs(value)>=bound;
 return {label:value>0?(big?'大增':'小增'):(big?'大減':'小減'),tone:value>0?(big?'up':'up-small'):(big?'down':'down-small'),bound,samples:a.length};
}
function rankContextWindow(sessions,map,n,unit=1){
 return sessions.map((date,i)=>{if(i<n-1)return null;const a=sessions.slice(i-n+1,i+1).map(d=>map.get(d));return a.length===n&&a.every(Number.isFinite)?a.reduce((s,v)=>s+v,0)/unit:null});
}
function rankFlowSummary(rows,bars,unit=1000){
 const clean=[...new Map(rows.filter(r=>finite(r.value)).map(r=>[r.date,r])).values()].sort((a,b)=>a.date.localeCompare(b.date)),last=clean.at(-1);if(!last)return {};
 const sessions=[...new Set(bars.map(b=>b.date).filter(d=>d<=last.date))].sort(),map=new Map(clean.map(r=>[r.date,r.value]));
 const week=rankContextWindow(sessions,map,5,unit),month=rankContextWindow(sessions,map,20,unit),aligned=sessions.at(-1)===last.date;
 return {date:last.date,latest:last.value/unit,weekly:aligned?week.at(-1):null,change:aligned?month.at(-1):null,weekMove:aligned?rankContextMove(week.at(-1),week.slice(-105,-1),20):null,move:aligned?rankContextMove(month.at(-1),month.slice(-105,-1),20):null,
 level:rankContextLevel(last.value/unit,clean.filter(r=>r.date<last.date&&Date.parse(last.date)-Date.parse(r.date)<=366*86400000).slice(-252).map(r=>r.value/unit),20)};
}
const rankChipContextCache=new Map();
function rankChipContext(co,key){
 if(co.market!=='TW')return {};
 if(!key.startsWith('holder'))return rankFlowSummary(companyFlow(co,key),quoteFor(co)?.bars||[]);
 const field=key==='holder400'?'over400':'over1000',map=new Map([...(ownership.series?.[co.symbol]||[]),...(ownership.weeks?.[co.symbol]||[])].map(r=>[r.date,r])),current=ownership.rows?.[co.symbol];if(current)map.set(current.date,{...map.get(current.date),...current});
 const rows=[...map.values()].filter(r=>finite(r[field])&&r[field]>=0&&r[field]<=100.02).sort((a,b)=>a.date.localeCompare(b.date)),last=rows.at(-1);if(!last)return {};
 const changeAt=(end,days)=>{const target=Date.parse(end.date)-days*86400000,base=rows.findLast(r=>Date.parse(r.date)<=target);return base&&target-Date.parse(base.date)<=4*86400000?end[field]-base[field]:null};
 const history=rows.filter(r=>r.date<last.date&&Date.parse(last.date)-Date.parse(r.date)<=366*86400000),weekly=changeAt(last,7),change=changeAt(last,28);
 return {holding:last[field],date:last.date,weekly,change,level:rankContextLevel(last[field],history.map(r=>r[field])),weekMove:rankContextMove(weekly,history.map(r=>changeAt(r,7))),move:rankContextMove(change,history.map(r=>changeAt(r,28)))};
}
function rankContextTag(item,prefix=''){return item?`<span class="rank-chip-tag chip-${item.tone}">${prefix}${item.label}</span>`:`<span class="rank-chip-tag chip-flat">${prefix}—</span>`}
const rankFiveNote='水位依自身近一年歷史百分位分五檔：後20%極低、20–40%偏低、40–60%中等、60–80%偏高、前20%極高。大戶至少12期，法人至少20日。增減分大增／小增／持平／小減／大減：零為持平，非零變化的絕對值達過往同窗變化前20%為大增減，其餘為小增減；歷史不足不判定。這是網站比較規則，非同業比較。';
function rankCompactContext(c,label,unit,note){
 const number=v=>finite(v)?(v>0?'+':'')+decimal(v,unit==='百分點'?2:1)+unit:'資料未齊';
 const detail=`${note}\n資料日期：${c.date||'未取得'}\n${label}：${c.level?.label||'歷史不足'}${finite(c.holding)?'，持股 '+decimal(c.holding,2)+'%':''}${finite(c.ratio)?'，買盤占比 '+decimal(c.ratio,1)+'%':''}\n週：${number(c.weekly)}（${c.weekMove?.label||'無法判定'}）\n月：${number(c.change)}（${c.move?.label||'無法判定'}）\n${finite(c.latest)?'當日淨額：'+number(c.latest)+'\n':''}${rankFiveNote}`;
 return `<button type="button" class="rank-chip-summary" data-chip-detail="${esc(detail)}" aria-label="查看籌碼分級與數值"><span>${label} ${rankContextTag(c.level)}</span><span class="rank-chip-periods">週 ${rankContextTag(c.weekMove)}<i>·</i>月 ${rankContextTag(c.move)}</span></button>`;
}
const contextHolderCell=rankingHolderCell;
rankingHolderCell=function(co,key){
 const original=contextHolderCell(co,key);if(co.market!=='TW')return original;
 const c=rankChipContext(co,key);
 return `<td class="rank-context-cell">${original.match(/<b[^>]*>[\s\S]*?<\/b>/)?.[0]||'<b>—</b>'}${rankCompactContext(c,'持股','百分點','週＝最近7天、月＝最近28天的持股比例差，以對齊的週快照比較，缺期不補零。400張以上包含1,000張以上，不可相加。')}</td>`;
};
const contextDayCell=rankDayCell;
rankDayCell=function(co,key){
 const original=contextDayCell(co,key);if(co.market!=='TW')return original;
 const v=signedFlowDays(co,key).value;
 return `<td class="rank-context-cell holding-rank-cell"><div data-holding-symbol="${esc(co.yahoo)}" data-holding-key="${key}">${holdingRankBody(co.yahoo,key)}</div><small title="連續買賣超天數">${finite(v)?(v>0?'+':'')+v:'—'}</small></td>`;
};
function rankMainForceContext(co){
 const row=mainForceRows.get(co.yahoo);if(!row)return {};
 const history=[...(row.history||[])];if(finite(row.value))history.push(row);
 const c=rankFlowSummary(history,quoteFor(co)?.bars||[],1),total=finite(row.buy)&&finite(row.sell)?row.buy+row.sell:null,ratio=total>0?100*row.buy/total:null;
 // Fixed buy-side balance bands, not ownership or history percentiles.
 const i=finite(ratio)?ratio>=65?4:ratio>=55?3:ratio>=45?2:ratio>=35?1:0:null;
 return {...c,ratio,level:i===null?null:{label:['極低','偏低','中等','偏高','極高'][i],tone:['down','down-small','mid','up-small','up'][i]}};
}
const mainContextMarkup=mainForceMarkup;
mainForceMarkup=function(co){
 const row=mainForceRows.get(co.yahoo);if(!finite(row?.value))return '<span class="main-force-value neutral">—</span><small>資料未取得</small>';
 const c=rankMainForceContext(co),later=(quoteFor(co)?.bars||[]).filter(b=>b.date>row.date),tw=new Date(Date.now()+8*3600000),waiting=later.length===1&&later[0].date===tw.toISOString().slice(0,10)&&tw.getUTCHours()<19,old=row.date&&later.length&&!waiting?`<small class="main-force-date" title="較新的主力分點還沒取得，先顯示這一天的">${Number(row.date.slice(5,7))}/${Number(row.date.slice(8,10))} 資料</small>`:'';
 return `${old}<span class="main-force-value ${tone(row.value)}">${row.value>0?'+':''}${decimal(row.value,0)}<small class="rank-inline-unit">張</small></span>${rankCompactContext(c,'買方占比','張','主力＝前15大買超券商合計－前15大賣超券商合計，可能與外資投信重疊。主力水位另採買盤占比：低於35%極低、35–45%偏低、45–55%中等、55–65%偏高、65%以上極高；非持股比例。週／月為最近5／20個交易日淨額，缺日不補零。下列歷史百分位水位規則不適用主力，增減規則相同。')}`;
};
const rankChipDetailDialog=document.createElement('dialog');rankChipDetailDialog.className='ranking-options-dialog rank-chip-detail-dialog';rankChipDetailDialog.innerHTML='<header><h3>籌碼分級與數值</h3><button type="button" data-chip-detail-close>關閉</button></header><p></p>';document.body.append(rankChipDetailDialog);
document.addEventListener('click',e=>{const b=e.target.closest('[data-chip-detail]');if(b){e.preventDefault();e.stopImmediatePropagation();rankChipDetailDialog.querySelector('p').textContent=b.dataset.chipDetail;rankChipDetailDialog.showModal()}else if(e.target.closest('[data-chip-detail-close]'))rankChipDetailDialog.close()},true);
renderMomentumBoard();applyRankingLayout();
