/* Closing-session history is shared across devices; unknown days never become zero. */
/* Daily closing tiers (server-computed once per trading day, same on every device). */
var dailyTiers={status:'loading',rows:{},focus:[]};
const tierLabels=['領先','前段','預備','觀察','潛伏'],tierIcons=['🥇','🔥','⚡','👀','🌱'],tierMoveText={up:'↑晉級',jump:'⇈跳級',new:'新進',down:'↓降級'};
function tiersReady(){return dailyTiers.status==='ok'&&dailyTiers.rows}
function tierBadge(t,kind){if(!t||!Number.isInteger(t.tier))return `<span class="tier-badge tier-none">${t?.move==='down'?'↓ 掉出前200':'—'}</span>`;const move=t.move?`<i class="tier-move tier-${t.move}">${tierMoveText[t.move]}</i>`:'';const title=`${kind==='c'?'籌碼':'技術'}收盤第 ${t.rank} 名 · ${tierLabels[t.tier]}第 ${t.days} 天${t.gap?'（中斷1天後接續）':''}${t.base&&t.base!==t.days?` · 前200名起算第 ${t.base} 天`:''}`;return `<span class="tier-badge tier-${t.tier}" title="${esc(title)}">${tierIcons[t.tier]} ${tierLabels[t.tier]} · 第${t.days}天${t.gap?'*':''}</span>${move}`}
async function loadDailyTiers(){try{const r=await fetch('/api/daily-tiers',{cache:'no-store'});const d=await r.json();if(d&&(d.status==='ok'||d.status==='building'))dailyTiers=d}catch{}if(typeof renderMomentumBoard==='function')renderMomentumBoard();if(typeof active!=='undefined'&&active&&!selectedCompany&&typeof renderPanel==='function')renderPanel()}
setTimeout(loadDailyTiers,0);setInterval(()=>{if(!document.hidden)loadDailyTiers()},300000);

let rankingContinuity=(()=>{try{return JSON.parse(document.getElementById('continuityBootstrap')?.textContent||'null')||{status:'loading',rows:{}}}catch{return{status:'loading',rows:{}}}})();
function continuitySortValue(co){if(tiersReady())return co.market==='TW'?dailyTiers.rows[co.yahoo]?.cont?.score??null:null;return rankingContinuity.rows?.[co.yahoo]?.score??null}
function continuityCell(co){
 if(tiersReady()&&co.market==='TW'){const r=dailyTiers.rows[co.yahoo],c=r?.cont;if(!r||!Number.isFinite(c?.score))return `<td class="continuity-cell">—<small>${esc(c?.reason||'未納入收盤排名')}</small></td>`;const level=c.broken?'weak':c.score>=75?'strong':c.score>=55?'medium':'weak',p=c.parts||{};const detail=`截至 ${dailyTiers.asOf} 收盤；強勢頻率 ${p.frequency}/40（近20日技術前50名，近日權重高）· 趨勢健康 ${p.trend}/35 · 回檔深度 ${p.pullback}/25 · 過熱 ${p.overheat}${c.broken?' · 跌破60日線上限40':''}。只看技術面；還原除權息後計算。`;return `<td class="continuity-cell"><details><summary title="${esc(detail)}"><b>延續 ${c.score}｜<span class="rank-strength ${level}">${c.broken?'弱':c.score>=75?'強':c.score>=55?'中':'弱'}</span></b></summary><small>${esc(detail)}</small></details><small>${r.stage?esc(r.stage)+' · ':''}回檔 ${Number.isFinite(c.drawdownATR)?c.drawdownATR.toFixed(1)+' ATR':'—'}</small></td>`}
 if(co.market!=='TW')return '<td class="continuity-cell">—<small>台股收盤動能</small></td>';
 const r=rankingContinuity.rows?.[co.yahoo];if(!r)return '<td class="continuity-cell">—<small>'+(rankingContinuity.status==='loading'?'更新中…':rankingContinuity.status==='unavailable'?'更新失敗':'已查無紀錄')+'</small></td>';
 const detail=`截至 ${rankingContinuity.asOf}；近20日強勢頻率60%／近期加權歷史強度40%。歷史強度固定以技術60%＋籌碼40%計算橫斷面百分位，避免遞迴計分。強勢日＝收盤動能前20%且未破60MA；回檔以14日ATR衡量。連續上榜 ${r.streak??'待確認'} 日${r.streakLowerBound?'（至少）':''}；近20日上榜 ${r.hits} 日，已知 ${r.observed}/20日。初版規則，非上漲勝率；缺值不補零。`;
 return `<td class="continuity-cell"><details><summary title="${esc(detail)}"><b>延續 ${finite(r.score)?r.score:'—'}｜<span class="rank-strength ${finite(r.score)?r.broken?'weak':r.score>=75?'strong':r.score>=55?'medium':'weak':'unknown'}">${finite(r.score)?r.broken?'弱':r.score>=75?'強':r.score>=55?'中':'弱':'累積中'}</span></b></summary><small>${esc(detail)}</small><small>${Object.entries(r.parts||{}).map(([k,v])=>({persistence:'強勢頻率',strength:'歷史強度'}[k])+': '+(finite(v)?Math.round(v):'不足')).join(' · ')}</small></details><small>強勢 ${r.strongDays??0}/${r.strongObserved??0} 日 · 回檔 ${finite(r.drawdownATR)?r.drawdownATR.toFixed(1)+' ATR':'—'}</small></td>`;
}
async function loadRankingContinuity(){
 if(document.hidden)return;
 try{const initial=window.atlasContinuityFirst;window.atlasContinuityFirst=null;const data=initial?await initial:await fetch('/api/ranking-continuity?v=2').then(r=>r.ok?r.json():null);if(!data?.rows||!data.asOf)throw Error('history unavailable');rankingContinuity=data}catch{if(!rankingContinuity.asOf)rankingContinuity={status:'unavailable',rows:{}}}
 if(typeof renderMomentumBoard==='function')renderMomentumBoard();
 if(typeof active!=='undefined'&&active&&!selectedCompany)renderPanel();
}
setTimeout(loadRankingContinuity,0);setInterval(loadRankingContinuity,300000);

/* The stored top-20 closing cohort uses the non-recursive 60/40 base score.
 * Do not relabel this history as the current 50/30/20 intraday ranking. */
function rankingEntryDaysValue(co){
 if(tiersReady()){const t=co.market==='TW'?dailyTiers.rows[co.yahoo]?.t:null;return t&&Number.isInteger(t.tier)?(5-t.tier)*1000+Math.min(999,t.days):null}
 const r=co.market==='TW'&&rankingContinuity.entryDaysVersion===2?rankingContinuity.rows?.[co.yahoo]:null;
 return r&&Number.isInteger(r.streak)&&r.streak>=0?r.streak:null;
}
const entryTierTop=[5,20,50,100,200];
const entryStageShort={'新起':'剛進榜','確認':'站穩中','成熟':'已久','轉弱':'名次下滑'};
const entryStageHelp={'新起':'進入前200名的第1～3天，或第4～10天但延續性未達55分','確認':'進榜第4～10天，且延續性達55分以上','成熟':'連續在榜超過10天','轉弱':'技術層級往下掉，或延續性比前一天少15分以上，或趨勢破壞'};
function entryTierLine(kind,t,rank){
 const help=kind==='技術'?'技術面收盤排名':'籌碼面收盤排名';
 if(!t||!Number.isInteger(t.tier))return `<div class="ed-line" title="${help}：不在前200名"><span class="ed-k">${kind}</span><span class="ed-out">${t?.move==='down'?'今天掉出前200':'不在前200'}</span></div>`;
 const move=t.move==='down'?'<i class="ed-mv down" title="比昨天降一個層級">↓</i>':t.move==='up'?'<i class="ed-mv up" title="比昨天升一個層級">↑</i>':t.move==='jump'?'<i class="ed-mv up" title="一次升兩級以上">⇈</i>':t.move==='new'?'<i class="ed-mv new" title="今天新進前200">新</i>':'';
 const title=`${help}：今天第 ${t.rank} 名，已在「前${entryTierTop[t.tier]}名」這一層連續 ${t.days} 天${t.rank>entryTierTop[t.tier]?'（名次略超出，但仍在緩衝範圍內，暫不降級）':''}${t.gap?'（中間斷1天後接續）':''}${t.base&&t.base!==t.days?`；進入前200名已 ${t.base} 天`:''}`;
 return `<div class="ed-line" title="${esc(title)}"><span class="ed-k">${kind}</span><b>#${t.rank}</b><span class="ed-tier ed-tier-${t.tier}">前${entryTierTop[t.tier]}${t.rank>entryTierTop[t.tier]?'緩衝':''}・${t.days}天${t.gap?'*':''}</span>${move}</div>`;
}
function rankingEntryDaysCell(co){
 if(tiersReady()){if(co.market!=='TW')return '<td class="entry-days-cell">—<small>僅台股</small></td>';const r=dailyTiers.rows[co.yahoo];if(!r)return '<td class="entry-days-cell">—<small>未納入收盤排名</small></td>';return `<td class="entry-days-cell entry-days-clear">${entryTierLine('技術',r.t,r.tr)}${entryTierLine('籌碼',r.c,r.cr)}${r.stage?`<span class="ed-stage ed-stage-${esc(r.stage)}" title="${esc((entryStageHelp[r.stage]||'')+'；資料：'+dailyTiers.asOf+' 收盤')}">${esc(r.stage)}<small>${esc(entryStageShort[r.stage]||'')}</small></span>`:''}</td>`}
 const r=co.market==='TW'&&rankingContinuity.entryDaysVersion===2?rankingContinuity.rows?.[co.yahoo]:null,n=rankingEntryDaysValue(co);
 if(!r)return '<td class="entry-days-cell">—<small>'+(co.market!=='TW'?'僅台股':rankingContinuity.status==='loading'?'更新中…':rankingContinuity.status==='unavailable'?'更新失敗':'已查無紀錄')+'</small></td>';
 const title=`截至 ${rankingContinuity.entryAsOf||'未確認'}；收盤基礎動能前20名：技術60%＋籌碼40%，不同於含延續性的盤中綜合排名。僅計交易日；缺漏日不視為退榜，無法確認的連續區間顯示至少。不額外加分。`;
 const label=n===null?'—':n===0?'0 日':n===1&&!r.streakLowerBound?'新進榜 · 1 日':`${r.streakLowerBound?'至少':''}連續 ${n} 日`;
 const total=Number.isInteger(r.hits)&&Number.isInteger(r.observed)?`近20日共 ${r.hits} 日${r.observed<20?`（已知${r.observed}日）`:''}`:'歷史資料不足';
 return `<td class="entry-days-cell"><details><summary title="${esc(title)}"><b style="color:${n>0?'color-mix(in srgb, var(--text) '+(n>=10?0:n>=5?15:n>=3?35:n===2?55:75)+'%, var(--rise))':'inherit'}">${label}</b></summary><small>${esc(title)}</small></details><small>${total}</small><small>${n===0?'未在收盤前20 · ':n===null?'連續日待確認 · ':''}${esc(rankingContinuity.entryAsOf||'')}</small></td>`;
}

/* ===== 趨勢狀態：一個分數（延續分）＋一句短評；點分數看完整拆解與近 20 日名次 ===== */
const trendFocusText={double:'雙強起漲',tech:'動能起漲',chip:'籌碼轉強'};
function trendFocusKind(co){return (dailyTiers?.focus||[]).find(f=>f.symbol===co.yahoo)?.kind||null}
function trendComment(co){
 const r=dailyTiers?.rows?.[co.yahoo];if(!r)return '未納入收盤排名';
 const t=r.t||{},c=r.c||{},cont=r.cont,top=x=>entryTierTop[x],has=x=>Number.isInteger(x?.tier),kind=trendFocusKind(co);
 const lvl=!Number.isFinite(cont?.score)?'延續待確認':cont.broken?'延續弱':cont.score>=75?'延續強':cont.score>=55?'延續中':'延續弱';
 if(kind==='double')return `雙強起漲・技術前${top(t.tier)}、籌碼前${top(c.tier)}`;
 if(kind==='tech')return `動能起漲・剛擠進前${top(t.tier)}（第${t.days}天）`;
 if(kind==='chip')return `籌碼轉強・剛擠進前${top(c.tier)}（第${c.days}天）`;
 if(r.stage==='轉弱'){const why=[];if(t.move==='down')why.push(has(t)?`技術降至前${top(t.tier)}`:'技術掉出前200');if(c.move==='down')why.push(has(c)?`籌碼降至前${top(c.tier)}`:'籌碼掉出前200');if(cont?.broken)why.push('跌破60日線');if(!why.length||(Number.isFinite(cont?.score)&&cont.score<55&&!cont.broken))why.push('延續性下滑');return '轉弱：'+why.join('，')}
 if(!has(t)&&!has(c))return '技術、籌碼都不在前200名';
 const name=has(t)&&(!has(c)||t.tier<=c.tier)?'技術':'籌碼',best=name==='技術'?t:c,other=name==='技術'?c:t,otherName=name==='技術'?'籌碼':'技術';
 const head=r.stage==='新起'||best.move==='new'?`${name}新進前${top(best.tier)}・第${best.days}天`:`${name}站穩前${top(best.tier)}・連續${best.days}天`;
 const tail=!has(other)?`；${otherName}不在前200，${lvl}`:`，${lvl}`;
 return head+tail;
}
function trendTone(co){const r=dailyTiers?.rows?.[co.yahoo];if(!r)return 'none';if(trendFocusKind(co))return 'focus';if(r.stage==='轉弱')return 'weak';const s=r.cont?.score;return Number.isFinite(s)?(s>=75?'strong':s>=55?'medium':'low'):'none'}
const trendCellBase=rankingEntryDaysCell;
rankingEntryDaysCell=function(co){
 if(!tiersReady()||co.market!=='TW')return trendCellBase(co);
 const r=dailyTiers.rows[co.yahoo];if(!r)return '<td class="entry-days-cell trend-cell">—<small>未納入收盤排名</small></td>';
 const s=r.cont?.score,tone=trendTone(co);
 return `<td class="entry-days-cell trend-cell trend-${tone}"><button type="button" class="trend-score" data-trend-detail="${esc(co.yahoo)}" title="點擊看分數拆解與近20日名次">${Number.isFinite(s)?s:'—'}</button><span class="trend-comment">${esc(trendComment(co))}</span></td>`;
};
const trendValueBase=rankingEntryDaysValue;
rankingEntryDaysValue=function(co){if(tiersReady()){const s=co.market==='TW'?dailyTiers.rows[co.yahoo]?.cont?.score:null;return Number.isFinite(s)?s:null}return trendValueBase(co)};
/* 詳細視窗 */
const trendDialog=document.createElement('dialog');trendDialog.className='trend-dialog';document.body.append(trendDialog);
const trendHistoryCache=new Map();
async function trendHistory(co){const hit=trendHistoryCache.get(co.yahoo);if(hit&&Date.now()-hit.at<600000)return hit.rows;try{const d=await fetch('/api/score-history?symbol='+encodeURIComponent(co.yahoo)).then(r=>r.json());trendHistoryCache.set(co.yahoo,{rows:d.rows||[],at:Date.now()});return d.rows||[]}catch{return []}}
function trendRankStrip(rows){
 const last=rows.slice(-20);if(!last.length)return '<p class="sd-empty">名次紀錄載入中或尚未累積。</p>';
 const W=600,H=120,L=30,R=10,T=10,B=22,max=200,x=i=>L+(last.length===1?.5:i/(last.length-1))*(W-L-R),y=v=>T+(Math.min(v,max)-1)/(max-1)*(H-T-B);
 const line=k=>{let d='';last.forEach((r,i)=>{if(Number.isInteger(r[k])){d+=(d?'L':'M')+x(i).toFixed(1)+','+y(r[k]).toFixed(1)}});return d};
 const top50=last.filter(r=>Number.isInteger(r.techRank)&&r.techRank<=50).length;
 return `<svg viewBox="0 0 ${W} ${H}" class="trend-rank-svg"><rect x="${L}" y="${y(1)}" width="${W-L-R}" height="${y(50)-y(1)}" fill="rgba(214,69,80,.08)"/>${[1,50,100,200].map(v=>`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" class="chart-grid"/><text x="${L-4}" y="${y(v)+4}" text-anchor="end">${v}</text>`).join('')}<path d="${line('techRank')}" fill="none" stroke="#38bdf8" stroke-width="2"/><path d="${line('chipRank')}" fill="none" stroke="#e69a3e" stroke-width="2" stroke-dasharray="4 3"/>${last.map((r,i)=>Number.isInteger(r.techRank)&&r.techRank<=50?`<circle cx="${x(i)}" cy="${y(r.techRank)}" r="3.5" fill="#d64550"/>`:'').join('')}<text x="${L}" y="${H-5}">${esc(last[0].date)}</text><text x="${W-R}" y="${H-5}" text-anchor="end">${esc(last.at(-1).date)}</text></svg><p class="sd-note"><span style="color:#38bdf8">━ 技術名次</span>　<span style="color:#e69a3e">┅ 籌碼名次</span>　<span style="color:#d64550">● 技術進前50</span>（近 ${last.length} 日共 ${top50} 天）；越上面名次越前，淡紅區＝前50名。</p>`;
}
async function openTrendDialog(co){
 const r=dailyTiers.rows[co.yahoo]||{},c=r.cont||{},p=c.parts||{},kind=trendFocusKind(co);
 const side=(label,t)=>Number.isInteger(t?.tier)?`<tr><td>${label}</td><td class="num">第 ${t.rank} 名</td><td>前${entryTierTop[t.tier]}・連續 ${t.days} 天${t.base&&t.base!==t.days?`（在前200已 ${t.base} 天）`:''}${t.move?`・${tierMoveText[t.move]}`:''}</td></tr>`:`<tr><td>${label}</td><td class="num">—</td><td>${t?.move==='down'?'今天掉出前200':'不在前200'}</td></tr>`;
 const parts=Number.isFinite(c.score)&&typeof scoreSubTable==='function'?scoreSubTable([{name:'進前 50 名頻率',value:p.frequency,max:40,evidence:'近 20 日技術名次在前 50 名的天數；越近的日子權重越高（每往前一天 ×0.9）'},{name:'趨勢',value:p.trend,max:35,evidence:'站上 20 日線 10、站上 60 日線 10、20 日線上升 8、60 日線上升 7'},{name:'回檔深度',value:p.pullback,max:25,evidence:`距 20 日高點 ${decimal(c.drawdownATR,1)} 倍 ATR；1 倍內滿分，4 倍以上 0 分`},{name:'過熱扣分',value:p.overheat,max:-15,evidence:'股價高於 20 日線 15% 以上開始扣，30% 扣滿'}]):`<p class="sd-empty">${esc(c.reason||'延續分尚未算出')}</p>`;
 trendDialog.innerHTML=`<header><b>${esc(co.name)} ${esc(co.symbol)}・趨勢狀態</b><button type="button" data-trend-close>關閉</button></header><div class="trend-head"><strong class="trend-big trend-${trendTone(co)}">${Number.isFinite(c.score)?c.score:'—'}</strong><div><b>${esc(trendComment(co))}</b><small>${kind?`焦點：${trendFocusText[kind]}・`:''}階段：${esc(r.stage||'—')}${r.stage?'（'+esc(entryStageHelp[r.stage]||'')+'）':''}</small></div></div><h4>分數拆解（延續分，滿分 100）</h4>${parts}${c.broken?'<p class="sd-note">跌破 60 日線，分數上限 40。</p>':''}<h4>名次與層級</h4><table class="trend-side"><tbody>${side('技術',r.t)}${side('籌碼',r.c)}</tbody></table><h4>近 20 日名次</h4><div class="trend-history">載入中…</div><p class="sd-note">資料：${esc(dailyTiers.asOf||'')} 收盤。</p>`;
 if(!trendDialog.open)trendDialog.showModal();
 const rows=await trendHistory(co);const host=trendDialog.querySelector('.trend-history');if(host)host.innerHTML=trendRankStrip(rows);
}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-trend-detail]');if(b){e.preventDefault();e.stopImmediatePropagation();const co=companyForSymbol(b.dataset.trendDetail);if(co)openTrendDialog(co);return}if(e.target.closest?.('[data-trend-close]'))trendDialog.close()},true);
trendDialog.addEventListener('click',e=>{if(e.target===trendDialog)trendDialog.close()});
