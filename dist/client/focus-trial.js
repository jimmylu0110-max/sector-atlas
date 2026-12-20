/* 焦點改用「實測條件」（規則在 focus-trial-rule.js）：
   名單＝收盤技術層級在領先／前段／預備的股票，依 符合 → 差一點 → 剔除 排，每列標出缺哪一項、風險在哪。 */
(()=>{
 let groupMap=null,groupMapSize=0,last={list:[],counts:{pass:0,near:0,out:0},asOf:''};
 const tierOf=s=>dailyTiers?.rows?.[s];
 function groupsOf(sym){
  if(typeof chain==='undefined'||typeof parseCompanies!=='function')return [];
  if(!groupMap||groupMapSize!==chain.length){groupMap=new Map();groupMapSize=chain.length;for(const g of chain){let cs=[];try{cs=parseCompanies(g)}catch{}for(const c of cs){const a=groupMap.get(c.yahoo)||[];if(!a.includes(g.id))a.push(g.id);groupMap.set(c.yahoo,a)}}}
  return groupMap.get(sym)||[];
 }
 function sectorState(sym){
  if(typeof window.sectorTrendInfo!=='function')return null;const ids=groupsOf(sym);if(!ids.length)return 'other';
  let any=false;for(const id of ids){const t=window.sectorTrendInfo(id);if(!t)continue;any=true;if(t.state==='warm'||t.state==='strong')return 'warm'}
  return any?'other':null;
 }
 function mf5(sym,asOf){
  const r=typeof mainForceRows!=='undefined'?mainForceRows.get(sym):null;if(!r||!Number.isFinite(r.value))return null;
  const pts=[...(r.history||[]),{date:r.date,value:r.value}].filter(p=>p.date<=asOf&&Number.isFinite(p.value)).sort((a,b)=>a.date<b.date?-1:1).slice(-5);
  return pts.length?pts.reduce((s,p)=>s+p.value,0):null;
 }
 function build(){
  const asOf=dailyTiers?.asOf||'',rows=dailyTiers?.rows||{},list=[],counts={pass:0,near:0,out:0,wait:0};
  if(!tiersReady())return last={list,counts,asOf};
  for(const [sym,r] of Object.entries(rows)){
   const t=r.t;if(!t||!Number.isInteger(t.tier)||t.tier>2)continue;
   const co=typeof companyForSymbol==='function'?companyForSymbol(sym):null,bars=co?quoteFor(co)?.bars:null;
   const ps=focusTrialPriceStats((bars||[]).filter(b=>!asOf||String(b.date).slice(0,10)<=asOf));
   if(!ps){counts.wait++;continue}
   const j=focusTrialJudge({...ps,cont:r.cont?.score,broken:!!r.cont?.broken,tier:t.tier,tmove:t.move,tdays:t.days,crank:r.c?.rank,mf5:mf5(sym,asOf),sector:sectorState(sym)});
   counts[j.status]++;list.push({symbol:sym,rank:t.rank,...j});
  }
  const w={pass:0,near:1,out:2};list.sort((a,b)=>w[a.status]-w[b.status]||a.rank-b.rank);
  return last={list,counts,asOf};
 }
 const trialSortPrev=sortRankingRows;
 sortRankingRows=function(rows,scope,defaultSort){
  if(scope!=='momentum-focus')return trialSortPrev(rows,scope,defaultSort);
  const {list}=build(),order=new Map(list.map((f,i)=>[f.symbol,i]));let n=0;for(const r of rows)if(order.has(r.co?.yahoo))rows[n++]=r;rows.length=n;
  return focusSortBase(rows,scope,(a,b)=>order.get(a.co.yahoo)-order.get(b.co.yahoo));
 };
 const label={pass:'符合',near:'差一點',out:'剔除'};
 function tagHtml(it,sector){
  const detail=(sector?'板塊：'+sector+'\n':'')+[...it.miss.map(m=>'✕ '+m.text),...it.warn.map(m=>'△ '+m.text)].join('\n')||'七項條件全部通過';
  const names=[...it.miss].sort((a,b)=>b.fatal-a.fatal).map(m=>m.short),short=it.status==='pass'?'':'：'+names[0]+(names.length>1?` 等${names.length}項`:'');
  return `<small class="trial-tag trial-${it.status}" title="${esc(detail)}" data-trial-detail="${esc(detail)}">${label[it.status]}${esc(short)}${it.warn.length?`<i>${esc(it.warn.map(m=>m.short).join('、'))}</i>`:''}</small>`;
 }
 const prevPaint=paintFocusBoard;
 paintFocusBoard=function(){
  prevPaint();
  const {list,counts,asOf}=last.asOf===dailyTiers?.asOf&&last.list.length?last:build();
  const sub=momentumBoard.querySelector('.momentum-title-line small');
  if(sub)sub.textContent=asOf?`${asOf} 收盤 · 實測條件：符合 ${counts.pass}／差一點 ${counts.near}／剔除 ${counts.out}`:'每日收盤後產生';
  const wrap=momentumBoard.querySelector('.momentum-table-wrap');if(!wrap)return;
  wrap.querySelectorAll('.focus-empty').forEach(n=>n.remove());
  if(tiersReady()&&!list.length)wrap.insertAdjacentHTML('afterbegin','<p class="focus-empty">日線資料讀取中，稍候自動顯示。</p>');
  const by=new Map(list.map(x=>[x.symbol,x]));
  for(const tr of wrap.querySelectorAll('tr[data-momentum-stock]')){
   const it=by.get(tr.dataset.momentumStock),cell=tr.querySelector('.rank-identity-layout')||tr.querySelector('.momentum-stock-link,.rank-company')?.parentElement;if(!it||!cell)continue;
   const sec0=cell.querySelector('.momentum-sector,.momentum-sector-tag'),html=tagHtml(it,sec0?.textContent.trim()),old=cell.querySelector('.trial-tag');if(old?.outerHTML===html)continue;old?.remove();cell.classList.add('trial-on');const sec=cell.querySelector('.momentum-sector,.momentum-sector-tag');sec?sec.insertAdjacentHTML('beforebegin',html):cell.insertAdjacentHTML('beforeend',html);
  }
  if(!wrap.querySelector('.trial-note'))wrap.insertAdjacentHTML('beforeend','<details class="trial-note"><summary>實測條件說明（做多、7% 停損、移動停利）</summary><ol><li>20 日平均成交額 3,000 萬以上</li><li>延續分 55 以上、沒跌破 60 日線</li><li>技術層級前段／預備且剛晉級或第 5 天內（領先只收前 3 天，剛降級不收）</li><li>籌碼前 200 名，或主力近 5 日買超</li><li>所屬板塊升溫或強勢延續</li><li>每日平均波動 3.5% 以下（3.5–5% 要少買，超過 5% 剔除）</li><li>離前 20 日高點（突破點）不超過 +7%</li></ol><p>全部通過＝符合；只差一項且不是致命項＝差一點；其餘＝剔除。滑過標籤可看細節。依收盤資料，篩選用，不是買進建議。</p></details>');
 };
 // 手機沒有滑鼠提示：點標籤跳出完整原因（不會開啟個股），點別處關閉
 let pop=null;const closePop=()=>{pop?.remove();pop=null};
 function openPop(t){const same=pop&&pop.dataset.for===t.closest('tr')?.dataset.momentumStock;closePop();if(same)return;
  const r=t.getBoundingClientRect();pop=document.createElement('div');pop.className='trial-pop';pop.dataset.for=t.closest('tr')?.dataset.momentumStock||'';pop.textContent=t.dataset.trialDetail;document.body.appendChild(pop);pop._at=Date.now();pop._anchor=t;pop._top=r.top;
  const w=Math.min(300,innerWidth-16);pop.style.width=w+'px';pop.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px';const h=pop.offsetHeight;pop.style.top=(r.bottom+6+h<innerHeight?r.bottom+6:Math.max(8,r.top-6-h))+'px'}
 // 排行列本身有點兩下開個股的觸控處理；標籤上的觸控先攔下，自己判斷是不是「點一下」（沒移動、很快放開）
 let down=null;const tagOf=e=>e.target.closest?.('.trial-tag');
 for(const ev of ['touchstart','touchend','mousedown','mouseup','dblclick'])document.addEventListener(ev,e=>{if(tagOf(e))e.stopPropagation()},true);
 document.addEventListener('pointerdown',e=>{const t=tagOf(e);down=t?{t,x:e.clientX,y:e.clientY,at:Date.now()}:null;if(t)e.stopPropagation();else if(pop&&!e.target.closest?.('.trial-pop'))closePop()},true);
 document.addEventListener('pointerup',e=>{const t=tagOf(e);if(!t)return;e.stopPropagation();if(down?.t===t&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<10&&Date.now()-down.at<700)openPop(t);down=null},true);
 document.addEventListener('click',e=>{if(tagOf(e)){e.preventDefault();e.stopPropagation()}},true);
 // 只有真的捲動（開啟 0.4 秒後、位置移動超過 30px）才關閉，避免版面微調時誤關
 addEventListener('scroll',()=>{if(!pop||Date.now()-pop._at<400)return;const r=pop._anchor?.getBoundingClientRect();if(!r||!pop._anchor.isConnected||Math.abs(r.top-pop._top)>30)closePop()},{passive:true,capture:true});
 const st=document.createElement('style');
 st.textContent='.trial-on>.momentum-sector,.trial-on>.momentum-sector-tag,.trial-on .momentum-sector{display:none!important}.trial-tag{display:block;grid-column:2;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;font-size:.72em;font-weight:600;line-height:1.25;margin-top:2px;white-space:normal}.trial-tag i{font-style:normal;margin-left:4px;color:#d9a441}.trial-pass{color:var(--rise,#e5484d)}.trial-near{color:#d9a441}.trial-out{color:var(--muted,#8a94a6);font-weight:500}.trial-tag{cursor:pointer}.trial-pop{position:fixed;z-index:9999;white-space:pre-line;font-size:13px;line-height:1.5;color:var(--ink,#e6edf3);background:var(--panel,#1f2a36);border:1px solid var(--edge,#3a4656);padding:8px 10px;border-radius:8px;box-shadow:0 4px 16px #000a}.trial-note{margin:10px 4px;font-size:.82em;color:var(--muted,#8a94a6)}.trial-note ol{margin:6px 0 6px 18px;padding:0}.trial-note summary{cursor:pointer}';
 document.head.appendChild(st);
 // 板塊、主力資料晚到時重畫一次
 const sig=x=>x.list.map(i=>i.symbol+i.status+i.miss.length+i.warn.length).join(',');
 setInterval(()=>{if(document.hidden||momentumMode!=='focus'||typeof renderMomentumBoard!=='function')return;const before=sig(last),now=build();if(sig(now)!==before)renderMomentumBoard()},8000);
})();
