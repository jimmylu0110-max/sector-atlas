/* 排行榜分數明細（動能分／加權總分）：
   - 每一列可直接點開，細項就展開在那一列下方。
   - 下方「調整權重」可直接改占比，排行榜立即重算並記住（登入後跨裝置同步）。 */
const scoreDialogState={kind:null,symbol:null,open:new Set(),editing:false};
const scoreLabels={tech:'技術評分',chips:'籌碼評分',continuity:'延續性',holders:'大戶持股位階',mainForce:'主力買賣',momentum:'綜合評分',basic:'基本面',industry:'產業景氣'};
const scoreNotes={tech:'均線、斜率、漲幅、箱頂、量能 11 項',chips:'外資、投信近 5 日買超天數、淨買力度、連買',continuity:'近 20 日進前 50 名頻率、趨勢、回檔深度、過熱扣分',holders:'400 張以上大戶持股比例在自己過去一年的位置',mainForce:'近 5 日主力買賣超÷20 日均量，在全市場的百分位',momentum:'技術＋籌碼＋延續＋大戶位階＋主力買賣',basic:'近四季營益率、淨利率、營業現金流／營收',industry:'需求、展望、供需、競爭力、營收比重、訂單 6 項'};
function scoreSubTable(rows){
 const list=(rows||[]).filter(r=>r&&r.name);if(!list.length)return '<p class="sd-empty">細項資料尚未取得。</p>';
 return `<table class="sd-sub"><tbody>${list.map(r=>`<tr><td>${esc(r.name)}</td><td class="num">${finite(r.value)?decimal(r.value,1):'—'}<small>／${esc(r.max)}</small></td><td class="ev">${esc(r.evidence||'')}${r.source?` · <a href="${esc(r.source)}" target="_blank" rel="noopener">依據</a>`:''}</td></tr>`).join('')}</tbody></table>`;
}
function scoreDetailFor(co,key,ctx){
 if(key==='tech'){const d=technicalDetail(co);return scoreSubTable(d.rows)+(d.reason?`<p class="sd-note">${esc(d.reason)}</p>`:'')}
 if(key==='chips'){const d=chipDetail(co);return scoreSubTable(d.rows)+(d.reason?`<p class="sd-note">${esc(d.reason)}</p>`:'')}
 if(key==='continuity'){const c=dailyTiers?.rows?.[co.yahoo]?.cont,p=c?.parts||{};if(!c||!finite(c.score))return `<p class="sd-empty">${esc(c?.reason||'延續分尚未算出（需要 20 個交易日的收盤排名紀錄）。')}</p>`;
  return scoreSubTable([{name:'進前 50 名頻率',value:p.frequency,max:40,evidence:'近 20 日技術名次在前 50 名的天數，越近越重'},{name:'趨勢',value:p.trend,max:35,evidence:'站上 20／60 日線、均線上升'},{name:'回檔深度',value:p.pullback,max:25,evidence:`距 20 日高點 ${decimal(c.drawdownATR,1)} 倍 ATR`},{name:'過熱扣分',value:p.overheat,max:-15,evidence:'股價高於 20 日線 15% 以上開始扣'}])+(c.broken?'<p class="sd-note">跌破 60 日線，上限 40 分。</p>':'')+`<p class="sd-note">截至 ${esc(dailyTiers.asOf||'')} 收盤。</p>`}
 if(key==='holders'){const hp=ctx.scores.holders,w=(ownership.weeks?.[co.symbol]||[]).slice(-1)[0]||ownership.rows?.[co.symbol];if(!finite(hp))return '<p class="sd-empty">大戶資料不足 26 週或超過 3 週未更新，不計分。</p>';return `<p class="sd-note">最新一週${w?`（${esc(w.date)}）400 張以上大戶持股 ${decimal(w.over400,2)}%`:''}，比這檔股票過去 52 週中 ${decimal(hp,0)}% 的週數都高；100＝一年新高。</p>`}
 if(key==='momentum')return scoreTableMarkup(co,'momentum',true);
 if(key==='mainForce'){const v=ctx.scores.mainForce,row=typeof mainForceRows!=='undefined'?mainForceRows.get(co.yahoo):null;if(!finite(v))return '<p class="sd-empty">主力資料不足（近 5 個交易日至少要有 4 天的分點資料），不計分，權重按比例分給其他項目。</p>';
  const hist=[...(row?.history||[]),...(finite(row?.value)&&row.date?[{date:row.date,value:row.value}]:[])].filter((x,i,a)=>a.findIndex(y=>y.date===x.date)===i).sort((a,b)=>a.date<b.date?-1:1),sum=n=>{const l=hist.slice(-n).filter(x=>finite(x.value));return l.length?l.reduce((a,x)=>a+x.value,0):null},q=quoteFor(co),vols=(q?.bars||[]).slice(-21,-1).map(b=>b.v).filter(x=>finite(x)&&x>0),av=vols.length>=10?vols.reduce((a,b)=>a+b,0)/vols.length/1000:null,m5=sum(5),fmtL=n=>finite(n)?`${n>0?'+':''}${Math.round(n).toLocaleString()} 張`:'—';
  return scoreSubTable([{name:'近 5 日主力買賣超',value:v,max:100,evidence:`${fmtL(m5)}${finite(m5)&&finite(av)?`，約 20 日均量的 ${(m5/av*100).toFixed(0)}%`:''}`},{name:'最新一天',value:null,max:'—',evidence:row?`${row.date} ${fmtL(row.value)}`:'—'},{name:'近 20 日合計',value:null,max:'—',evidence:fmtL(sum(20))}])+`<p class="sd-note">主力＝每天買超前 15 大券商合計減賣超前 15 大券商合計。原始分＝近 5 日合計除以 20 日平均成交量後，在全市場（20 日均成交額 3,000 萬以上）的百分位：100 是全市場主力買得最兇，0 是賣得最兇。${mainForcePct.date?`主力分資料到 ${esc(mainForcePct.date)}。`:''}</p>`}
 if(key==='basic'){const d=typeof basicScoreDetail==='function'?basicScoreDetail(co):null;return scoreSubTable(d?.rows)+(d?.reason?`<p class="sd-note">${esc(d.reason)}</p>`:'')}
 if(key==='industry'){const d=ctx.report?.industry||(typeof companyIndustryDetail==='function'?companyIndustryDetail(co):null);return scoreSubTable(d?.rows)+(d?.reason?`<p class="sd-note">${esc(d.reason)}</p>`:'')}
 return '';
}
function scoreContext(co,kind){
 if(kind==='momentum'){const s=rankingScores(co);return {scores:{tech:s.tech,chips:s.chips,continuity:s.continuity,holders:s.holders,mainForce:s.mainForce},total:s.combined,rules:personalRules.momentum,required:personalRequired.momentum}}
 const r=sharedWeightedReport(co),sc=r.scores||{};return {report:r,scores:{momentum:finite(sc.momentum)?sc.momentum:rankingScores(co).combined,basic:sc.basic,industry:sc.industry},total:r.total,rules:personalRules.weighted,required:personalRequired.weighted};
}
function scoreTableMarkup(co,kind,nested=false){
 const ctx=scoreContext(co,kind),keys=Object.keys(ctx.rules).filter(k=>ctx.rules[k]>0),known=keys.filter(k=>finite(ctx.scores[k])),sum=known.reduce((a,k)=>a+ctx.rules[k],0);
 const rows=keys.map(k=>{const has=finite(ctx.scores[k]),w=has&&sum?ctx.rules[k]/sum:0,open=!nested&&scoreDialogState.open.has(k);
  return `<tr class="sd-row${nested?' nested':''}${open?' open':''}" data-sd-key="${k}"${nested?'':' tabindex="0" role="button" aria-expanded="'+open+'"'}><td>${nested?'':'<i class="sd-caret">▸</i>'}${scoreLabels[k]||k}<small>${esc(scoreNotes[k]||'')}</small></td><td class="num">${has?decimal(ctx.scores[k],1):'—'}</td><td class="num">${ctx.rules[k]}%${has&&Math.abs(w*100-ctx.rules[k])>0.05?`<small>實際 ${decimal(w*100,1)}%</small>`:''}</td><td class="num"><b>${has?decimal(ctx.scores[k]*w,1):'缺'}</b></td></tr>`+(open?`<tr class="sd-detail"><td colspan="4">${scoreDetailFor(co,k,ctx)}</td></tr>`:'')}).join('');
 const missing=keys.filter(k=>!finite(ctx.scores[k])).map(k=>scoreLabels[k]),blocked=keys.some(k=>ctx.required.includes(k)&&!finite(ctx.scores[k]));
 return `<table class="sd-table${nested?' nested':''}"><thead><tr><th>項目</th><th class="num">原始分</th><th class="num">占比</th><th class="num">得分</th></tr></thead><tbody>${rows}<tr class="sd-total"><td>合計${missing.length?`<small>${blocked?'缺必要項目，不計總分':'缺 '+missing.join('、')}，權重按比例分給其他項目</small>`:''}</td><td></td><td class="num">100%</td><td class="num"><b>${decimal(ctx.total,1)}</b></td></tr></tbody></table>`;
}
function weightEditorMarkup(kind){
 const group=kind==='momentum'?'momentum':'weighted',rules=personalRules[group],total=Object.values(rules).reduce((a,b)=>a+b,0);
 return `<details class="sd-weights"${scoreDialogState.editing?' open':''}><summary>調整權重</summary><div class="sd-weight-grid">${Object.keys(personalDefaults[group]).map(k=>`<label><span>${scoreLabels[k]||k}</span><input type="range" min="0" max="100" step="1" value="${rules[k]??0}" data-sd-weight="${k}"><output>${rules[k]??0}</output></label>`).join('')}</div><p class="sd-note">目前合計 ${total}；系統會依比例換算成 100%。設定只影響你的畫面${typeof authState!=='undefined'&&authState.signedIn?'，已登入會同步到其他裝置':''}。</p><button type="button" data-sd-reset>恢復預設（${Object.entries(personalDefaults[group]).map(([k,v])=>scoreLabels[k]+v).join('／')}）</button></details>`;
}
function paintScoreDialog(){
 const co=companyForSymbol(scoreDialogState.symbol);if(!co)return;const kind=scoreDialogState.kind,ctx=scoreContext(co,kind);
 const title=kind==='momentum'?'綜合評分':'加權總分';
 scoreDetailDialog.innerHTML=`<header><b>${esc(co.name)} ${esc(co.symbol)} · ${title}明細</b><button type="button" data-score-detail-close aria-label="關閉">×</button></header>
 <div class="report-total sd-head"><div><small>${title}</small><strong>${decimal(ctx.total,1)}<span>／100</span></strong></div><p>點任一列可展開細項；數字與排行榜同名欄位相同，盤中隨即時報價一起更新。</p></div>
 ${scoreTableMarkup(co,kind)}${weightEditorMarkup(kind)}<p class="sd-foot">分數為研究用規則，不是買進訊號。</p>`;
}
function openScoreDialog(co,kind,openKey){
 scoreDialogState.kind=kind;scoreDialogState.symbol=co.yahoo;scoreDialogState.open=new Set(openKey?[openKey]:[]);scoreDialogState.editing=false;
 paintScoreDialog();if(!scoreDetailDialog.open)scoreDetailDialog.showModal();
}
window.addEventListener('click',e=>{
 const b=e.target.closest?.('.score-value-button[data-score-detail]');if(!b||!b.closest('#momentumBoard, .momentum-board, [data-momentum-stock], .weighted-score, td'))return;
 const co=companyForSymbol(b.dataset.scoreDetail);if(!co||typeof scoreDetailDialog==='undefined')return;
 let kind=null,key=null;
 if(b.closest('td.weighted-score'))kind='weighted';
 else if(b.querySelector('.rank-score-parts'))kind='momentum';
 else if(b.dataset.scoreDimension==='technical'){kind='momentum';key='tech'}
 else if(b.dataset.scoreDimension==='chips'){kind='momentum';key='chips'}
 if(!kind)return;e.preventDefault();e.stopImmediatePropagation();openScoreDialog(co,kind,key);
},true);
scoreDetailDialog.addEventListener('click',e=>{
 if(!scoreDialogState.kind)return;
 const row=e.target.closest('tr.sd-row:not(.nested)');if(row&&!e.target.closest('a')){const k=row.dataset.sdKey;scoreDialogState.open.has(k)?scoreDialogState.open.delete(k):scoreDialogState.open.add(k);paintScoreDialog();return}
 if(e.target.closest('[data-sd-reset]')){const g=scoreDialogState.kind==='momentum'?'momentum':'weighted';personalRules[g]={...personalDefaults[g]};scoreDialogState.editing=true;applyScoreWeights();return}
 if(e.target.closest('.sd-weights>summary'))setTimeout(()=>{scoreDialogState.editing=!!scoreDetailDialog.querySelector('.sd-weights')?.open},0);
});
scoreDetailDialog.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches?.('tr.sd-row')){e.preventDefault();e.target.click()}});
let scoreWeightTimer=0;
scoreDetailDialog.addEventListener('input',e=>{const r=e.target.closest('[data-sd-weight]');if(!r)return;const g=scoreDialogState.kind==='momentum'?'momentum':'weighted';personalRules[g][r.dataset.sdWeight]=Number(r.value);r.nextElementSibling.textContent=r.value;scoreDialogState.editing=true;clearTimeout(scoreWeightTimer);scoreWeightTimer=setTimeout(applyScoreWeights,250)});
function applyScoreWeights(){
 try{savePersonalRanking()}catch{}
 const focus=document.activeElement?.dataset?.sdWeight;paintScoreDialog();if(focus)scoreDetailDialog.querySelector(`[data-sd-weight="${focus}"]`)?.focus();
 if(typeof rankingBatchPending!=='undefined')rankingBatchPending=true;try{renderMomentumBoard({userAction:true})}catch{}
}
scoreDetailDialog.addEventListener('close',()=>{scoreDialogState.kind=null});
(()=>{const st=document.createElement('style');st.textContent=`
.sd-table{width:100%;border-collapse:collapse;margin:6px 0 4px;font-size:14px}.sd-table th{font-size:12px;font-weight:600;opacity:.7;text-align:left;padding:6px 6px;border-bottom:1px solid var(--line,rgba(120,140,150,.3))}
.sd-table td{padding:8px 6px;border-bottom:1px solid var(--line,rgba(120,140,150,.16));vertical-align:top}.sd-table .num{text-align:right;white-space:nowrap}
.sd-table td small{display:block;opacity:.6;font-size:11px;font-weight:400}.sd-row:not(.nested){cursor:pointer}.sd-row:not(.nested):hover td{background:rgba(22,107,105,.06)}
.sd-caret{display:inline-block;font-style:normal;width:14px;opacity:.6;transition:transform .15s}.sd-row.open .sd-caret{transform:rotate(90deg)}
.sd-row.open td{background:rgba(22,107,105,.08);border-bottom-color:transparent}.sd-detail td{background:rgba(22,107,105,.04);padding:4px 10px 12px 26px}
.sd-total td{border-top:2px solid var(--line,rgba(120,140,150,.4));font-weight:700;border-bottom:0}
.sd-sub{width:100%;border-collapse:collapse;font-size:12.5px}.sd-sub td{padding:4px 4px;border-bottom:1px dashed var(--line,rgba(120,140,150,.2))}.sd-sub .num{text-align:right;white-space:nowrap}.sd-sub .num small{display:inline!important;opacity:.55;font-size:11px}.sd-sub .ev{opacity:.75}
.sd-table.nested{font-size:12.5px;margin:0}.sd-table.nested td,.sd-table.nested th{padding:4px}
.sd-empty,.sd-note{opacity:.7;font-size:12px;margin:6px 0 0}.sd-foot{opacity:.6;font-size:12px;margin-top:10px}
.sd-weights{margin-top:10px;border:1px solid var(--line,rgba(120,140,150,.25));border-radius:10px;padding:8px 12px}.sd-weights>summary{cursor:pointer;font-weight:650}
.sd-weight-grid{display:grid;gap:8px;margin-top:10px}.sd-weight-grid label{display:grid;grid-template-columns:7.5em 1fr 2.5em;align-items:center;gap:10px;font-size:13px}.sd-weight-grid input{width:100%;accent-color:var(--accent,#166b69)}.sd-weight-grid output{text-align:right;font-variant-numeric:tabular-nums}
.sd-weights button{margin-top:8px;font-size:12px}`;document.head.append(st)})();
