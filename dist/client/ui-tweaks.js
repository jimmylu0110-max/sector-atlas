/* 圖五：按住滑鼠左右拖曳排行分頁列（觸控本來就能滑） */
(()=>{let drag=null;
 document.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0)return;const bar=e.target.closest('.momentum-controls');if(!bar||bar.scrollWidth<=bar.clientWidth+2)return;drag={bar,x:e.clientX,left:bar.scrollLeft,moved:false}},true);
 document.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x;if(!drag.moved&&Math.abs(dx)<5)return;drag.moved=true;drag.bar.classList.add('is-dragging');drag.bar.scrollLeft=drag.left-dx;e.preventDefault()},true);
 const end=()=>{if(!drag)return;const d=drag;drag=null;if(d.moved){d.bar.classList.remove('is-dragging');const stop=ev=>{ev.stopPropagation();ev.preventDefault()};window.addEventListener('click',stop,{capture:true,once:true});setTimeout(()=>window.removeEventListener('click',stop,true),50)}};
 document.addEventListener('pointerup',end,true);document.addEventListener('pointercancel',end,true);
})();
/* 圖三：大戶週變化改用伺服器整理好的全市場最近3週集保資料，不再逐檔查詢 */
async function loadOwnershipWeeks(){
 try{const r=await fetch('/api/ownership-weeks',{signal:AbortSignal.timeout(20000)});if(!r.ok)return;const d=await r.json();if(d.status!=='ok')return;
  ownership.weeks??={};
  for(const w of d.weeks||[])for(const [sym,[o400,o1000]]of Object.entries(w.rows||{})){const list=ownership.weeks[sym]??=[];if(!list.some(x=>x.date===w.date))list.push({date:w.date,over400:o400,over1000:o1000});list.sort((a,b)=>a.date.localeCompare(b.date))}
  if(typeof renderMomentumBoard==='function')renderMomentumBoard();
 }catch{}
}
loadOwnershipWeeks();setInterval(()=>{if(!document.hidden)loadOwnershipWeeks()},30*60000);

/* 圖五：細的自訂捲動指示條（取代原生帶箭頭的捲軸） */
(()=>{function sync(bar){let t=bar.nextElementSibling;if(!t||!t.classList.contains('tabs-track')){t=document.createElement('div');t.className='tabs-track';t.innerHTML='<i></i>';bar.after(t)}
 const over=bar.scrollWidth>bar.clientWidth+2;t.hidden=!over;if(!over)return;const w=bar.clientWidth/bar.scrollWidth,max=bar.scrollWidth-bar.clientWidth;const i=t.firstElementChild;i.style.width=(w*100)+'%';i.style.left=((max?bar.scrollLeft/max:0)*(1-w)*100)+'%'}
 document.addEventListener('scroll',e=>{if(e.target?.classList?.contains('momentum-controls'))sync(e.target)},true);
 setInterval(()=>document.querySelectorAll('.momentum-controls').forEach(sync),800);addEventListener('resize',()=>document.querySelectorAll('.momentum-controls').forEach(sync));})();
/* 排行榜防跳動：
   1) 分數相差不到 0.6 分的兩檔，維持上一次的先後順序（避免盤中小波動造成來回對調）。
   2) 開頁時等分層／法人資料到齊（最多 12 秒）才第一次重排，避免先排一次、資料到了又整個洗牌。 */
(()=>{const memory=new Map(),started=Date.now();let ready=false;const band=0.6;
 const baseSort=momentumScoreSort;
 momentumScoreSort=function(a,b){const sa=a.combined,sb=b.combined;
  if(Number.isFinite(sa)&&Number.isFinite(sb)&&Math.abs(sa-sb)<band){const ra=memory.get(a.co.yahoo),rb=memory.get(b.co.yahoo);
   if(ra!==undefined&&rb!==undefined&&ra!==rb){const wa=technicalDetail(a.co).weak?1:0,wb=technicalDetail(b.co).weak?1:0;return wa-wb||ra-rb}}
  return baseSort(a,b)};
 const remember=()=>{if(typeof momentumMode!=='undefined'&&momentumMode!=='rank')return;const rows=momentumBoard?.querySelectorAll('tr[data-momentum-stock]');if(!rows?.length)return;memory.clear();let i=0;rows.forEach(tr=>{const s=tr.dataset.momentumStock;if(!memory.has(s))memory.set(s,i++)})};
 const basePaint=paintPublishedBoard;paintPublishedBoard=function(...args){const out=basePaint(...args);remember();return out};
 const baseBatch=calculateRankingBatch;
 calculateRankingBatch=function(...args){
  if(!ready){const tiers=typeof dailyTiers!=='undefined'&&dailyTiers?.status==='ok',flows=Object.keys(typeof flowDays!=='undefined'?flowDays:{}).length>=5;if((tiers&&flows)||Date.now()-started>12000)ready=true;else{rankingBatchPending=true;return}}
  return baseBatch(...args)};
})();
/* 點排行榜的「綜合（動能）分」：顯示各項原始分、實際占比、各拿幾分，以及每項的細項明細。 */
function momentumBreakdownMarkup(co){
 const s=rankingScores(co),rules=(typeof personalRules!=='undefined'&&personalRules.momentum)||{tech:40,chips:24,continuity:16,holders:20};
 const labels={tech:'技術分',chips:'籌碼分',continuity:'延續分',holders:'大戶持股位階'},notes={tech:'均線、斜率、漲幅、箱頂、量能 11 項',chips:'外資、投信近 5 日買超天數、淨買力度、連買',continuity:'近 20 日進前 50 名頻率、趨勢、回檔深度、過熱扣分',holders:'400 張以上大戶持股比例在自己過去一年中的位置'};
 const keys=Object.keys(rules).filter(k=>rules[k]>0),known=keys.filter(k=>finite(s[k])),sum=known.reduce((a,k)=>a+rules[k],0);
 const rows=keys.map(k=>{const has=finite(s[k]),w=has&&sum?rules[k]/sum:0;return `<tr><td>${labels[k]||k}<small>${esc(notes[k]||'')}</small></td><td>${has?decimal(s[k],1):'—'}</td><td>${rules[k]}%${has&&Math.abs(w*100-rules[k])>0.05?` → ${decimal(w*100,1)}%`:''}</td><td><b>${has?decimal(s[k]*w,1):'缺資料'}</b></td></tr>`}).join('');
 const missing=keys.filter(k=>!finite(s[k])).map(k=>labels[k]);
 const t=dailyTiers?.rows?.[co.yahoo],c=t?.cont,p=c?.parts||{};
 const contDetail=c&&finite(c.score)?`<details class="score-component-detail"><summary>延續分 · ${decimal(c.score,0)}／100</summary><table class="score-audit"><tbody><tr><td>進前 50 名頻率</td><td>${decimal(p.frequency,1)}／40</td></tr><tr><td>趨勢</td><td>${decimal(p.trend,0)}／35</td></tr><tr><td>回檔深度</td><td>${decimal(p.pullback,1)}／25</td></tr><tr><td>過熱扣分</td><td>${decimal(p.overheat,1)}／−15</td></tr></tbody></table>${c.broken?'<p>跌破 60 日線：上限 40 分。</p>':''}<small>截至 ${esc(dailyTiers.asOf||'')} 收盤</small></details>`:'';
 const holderDetail=finite(s.holders)?`<details class="score-component-detail"><summary>大戶持股位階 · ${decimal(s.holders,0)}／100</summary><p>最新一週 400 張以上大戶持股比例，在這檔股票過去 52 週裡比 ${decimal(s.holders,0)}% 的週數都高（100＝一年新高）。</p></details>`:'';
 return `<div class="report-total"><div><small>動能（綜合）分</small><strong>${decimal(s.combined,1)}<span>／100</span></strong></div><p>${keys.map(k=>`${labels[k]} ${rules[k]}%`).join(' ＋ ')}${missing.length?`<br><small>缺 ${missing.join('、')}，其權重按比例分給其他項目</small>`:''}</p></div>
 <table class="score-audit momentum-breakdown"><thead><tr><th>項目</th><th>原始分</th><th>占比</th><th>得分</th></tr></thead><tbody>${rows}<tr class="total"><td>合計</td><td></td><td>100%</td><td><b>${decimal(s.combined,1)}</b></td></tr></tbody></table>
 ${typeof detailedScoreTable==='function'?detailedScoreTable('技術分 11 項',technicalDetail(co))+detailedScoreTable('籌碼分 6 項',chipDetail(co)):''}${contDetail}${holderDetail}
 <p class="momentum-breakdown-note">占比可在「欄位設定 → 排行設定」自訂。分數為研究用規則，不是買進訊號。</p>`;
}
window.addEventListener('click',e=>{const b=e.target.closest?.('.score-value-button[data-score-detail]:not([data-score-dimension])');if(!b||!b.querySelector('.rank-score-parts'))return;
 const co=companyForSymbol(b.dataset.scoreDetail);if(!co||typeof scoreDetailDialog==='undefined')return;e.preventDefault();e.stopImmediatePropagation();
 scoreDetailDialog.innerHTML=`<header><b>${esc(co.name)} ${esc(co.symbol)} · 動能分明細</b><button type="button" data-score-detail-close aria-label="關閉">×</button></header>${momentumBreakdownMarkup(co)}`;scoreDetailDialog.showModal()},true);
(()=>{const st=document.createElement('style');st.textContent='.momentum-breakdown td small{display:block;opacity:.6;font-size:11px;font-weight:400}.momentum-breakdown td:nth-child(n+2){text-align:right;white-space:nowrap}.momentum-breakdown tr.total td{border-top:2px solid var(--line,rgba(120,140,150,.4));font-weight:700}.momentum-breakdown-note{opacity:.65;font-size:12px;margin-top:10px}';document.head.append(st)})();
