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
 // 分組用的主要原因：致命項在前（波動、追高、降級、趨勢、成交額），其次是板塊、籌碼、起漲已久
 const ORDER=['vol','ext','剛降級','trend','liq','sector','chip','tech'];
 function reasonOrder(key,short){if(!key)return -1;const i=ORDER.indexOf(short==='剛降級'?'剛降級':key);return i<0?99:i}
 const GROUP_NOTE={vol:'每日波動超過 5%，7% 停損很容易被正常震盪洗出場',ext:'已比突破點高 7% 以上，停損價沒有支撐保護',剛降級:'技術層級剛降級，動能正在轉弱',trend:'延續分太低或跌破 60 日線，趨勢不健康',liq:'20 日平均成交額不到 3,000 萬，停損時可能賣不掉',sector:'所屬板塊沒有升溫，比較像單打獨鬥，續航較弱',chip:'籌碼和主力都沒跟上，只有價格在漲，容易假突破',tech:'起漲已經一段時間，進場位置偏晚'};
 function groupKey(it){return it.status+'|'+(it.main?(it.main.short==='剛降級'?'剛降級':it.main.key):'')}
 function groupHead(it,n){
  if(it.status==='pass')return `<b>符合</b>　七項條件全部通過 · ${n} 檔`;
  const k=it.main?.short==='剛降級'?'剛降級':it.main?.key;
  return `<b>${it.status==='near'?'差一點':'剔除'}・${esc(it.main?.short||'')}</b>　${esc(GROUP_NOTE[k]||'')} · ${n} 檔${it.status==='out'?'（同組有些還有其他問題）':''}`;
 }
 // 排行表第一欄有固定寬度（含 !important），標題列用行內 important 撐滿可見寬度並固定在左側
 function fullWidth(h,wrap){const w=Math.max(200,wrap.clientWidth-2)+'px',set=(el,css)=>{for(const [k,v] of Object.entries(css))if(el.style.getPropertyValue(k)!==v)el.style.setProperty(k,v,'important')};
  set(h,{display:'block',width:w,'max-width':w,'min-width':w,height:'auto','max-height':'none','min-height':'0',position:'sticky',left:'0'});
  const td=h.firstElementChild;if(td)set(td,{display:'block',width:w,'max-width':w,'min-width':w,height:'auto','max-height':'none',overflow:'visible','white-space':'normal'})}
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
  for(const it of list)it.main=[...it.miss].sort((a,b)=>reasonOrder(a.key,a.short)-reasonOrder(b.key,b.short))[0]||null;
  const w={pass:0,near:1,out:2};list.sort((a,b)=>w[a.status]-w[b.status]||reasonOrder(a.main?.key,a.main?.short)-reasonOrder(b.main?.key,b.main?.short)||a.rank-b.rank);
  return last={list,counts,asOf};
 }
 const trialSortPrev=sortRankingRows;
 sortRankingRows=function(rows,scope,defaultSort){
  if(scope!=='momentum-focus')return trialSortPrev(rows,scope,defaultSort);
  const {list}=build(),order=new Map(list.map((f,i)=>[f.symbol,i]));let n=0;for(const r of rows)if(order.has(r.co?.yahoo))rows[n++]=r;rows.length=n;
  return focusSortBase(rows,scope,(a,b)=>order.get(a.co.yahoo)-order.get(b.co.yahoo));
 };
 const prevPaint=paintFocusBoard;
 paintFocusBoard=function(){
  prevPaint();
  const {list,counts,asOf}=last.asOf===dailyTiers?.asOf&&last.list.length?last:build();
  const sub=momentumBoard.querySelector('.momentum-title-line small');
  if(sub)sub.textContent=asOf?`${asOf} 收盤 · 實測條件：符合 ${counts.pass}／差一點 ${counts.near}／剔除 ${counts.out}`:'每日收盤後產生';
  const wrap=momentumBoard.querySelector('.momentum-table-wrap');if(!wrap)return;
  wrap.querySelectorAll('.focus-empty').forEach(n=>n.remove());
  if(tiersReady()&&!list.length)wrap.insertAdjacentHTML('afterbegin','<p class="focus-empty">日線資料讀取中，稍候自動顯示。</p>');
  const by=new Map(list.map(x=>[x.symbol,x])),sizes=new Map();for(const it of list){const k=groupKey(it);sizes.set(k,(sizes.get(k)||0)+1)}
  // 排行版面會監看表格增減列並重排，所以標題列只在「不對」時才動，避免互相觸發
  let prev='';const want=[];for(const tr of wrap.querySelectorAll('tr[data-momentum-stock]')){
   const it=by.get(tr.dataset.momentumStock);if(!it)continue;
   // 小字顯示這檔另外還缺哪些（不含分組標題那一項）
   const others=it.miss.filter(m=>m!==it.main).map(m=>m.short).concat(it.warn.map(m=>m.short)),cell=tr.querySelector('.rank-identity-layout');
   if(cell){const old=cell.querySelector('.trial-extra'),txt=others.length?'另：'+others.join('、'):'';if((old?.textContent||'')!==txt){old?.remove();if(txt){cell.insertAdjacentHTML('beforeend',`<small class="trial-extra">${esc(txt)}</small>`);if(cell.scrollHeight>cell.clientHeight+1)cell.querySelector('.trial-extra')?.remove()}}}
   const k=groupKey(it);if(k===prev)continue;prev=k;want.push({tr,cls:'trial-g-'+it.status,html:groupHead(it,sizes.get(k))});
  }
  wrap.style.setProperty('--trial-w',Math.max(200,wrap.clientWidth-2)+'px');
  const have=[...wrap.querySelectorAll('tr.trial-group')];
  const ok=have.length===want.length&&want.every((w,i)=>have[i].nextElementSibling===w.tr&&have[i].firstElementChild?.innerHTML===w.html&&have[i].classList.contains(w.cls));
  if(!ok){have.forEach(n=>n.remove());for(const w of want){const h=document.createElement('tr');h.className='momentum-outside-sep trial-group '+w.cls;h.innerHTML=`<td colspan="99">${w.html}</td>`;fullWidth(h,wrap);w.tr.before(h)}}else have.forEach(h=>fullWidth(h,wrap))
  if(!wrap.querySelector('.trial-note'))wrap.insertAdjacentHTML('beforeend','<details class="trial-note"><summary>實測條件說明（做多、7% 停損、移動停利）</summary><ol><li>20 日平均成交額 3,000 萬以上</li><li>延續分 55 以上、沒跌破 60 日線</li><li>技術層級前段／預備且剛晉級或第 5 天內（領先只收前 3 天，剛降級不收）</li><li>籌碼前 200 名，或主力近 5 日買超</li><li>所屬板塊升溫或強勢延續</li><li>每日平均波動 3.5% 以下（3.5–5% 要少買，超過 5% 剔除）</li><li>離前 20 日高點（突破點）不超過 +7%</li></ol><p>全部通過＝符合；只差一項且不是致命項＝差一點；其餘＝剔除。依收盤資料，篩選用，不是買進建議。</p></details>');
 };
 const st=document.createElement('style');
 st.textContent='.momentum-table tr.trial-group{display:block!important;height:auto!important;max-height:none!important}.momentum-table tr.trial-group>td{position:sticky!important;left:0!important;display:block!important;width:var(--trial-w,100%)!important;max-width:none!important;min-width:0!important;height:auto!important;max-height:none!important;overflow:visible!important;white-space:normal!important;font-size:12px!important;font-weight:500!important}.trial-group td{line-height:1.45}.trial-group b{margin-right:4px}.trial-g-pass td{color:var(--rise,#e5484d)!important;border-top-color:var(--rise,#e5484d)!important;background:rgba(229,72,77,.08)!important}.trial-g-near td{color:#d9a441!important;border-top-color:#d9a441!important;background:rgba(217,164,65,.09)!important}.trial-g-out td{color:var(--sub,#8a94a6)!important;border-top-color:var(--edge,#3a4656)!important;background:rgba(138,148,166,.07)!important;font-weight:600!important}.trial-extra{color:#d9a441!important;font-size:10px!important;line-height:1.2}.trial-note{margin:10px 4px;font-size:.82em;color:var(--muted,#8a94a6)}.trial-note ol{margin:6px 0 6px 18px;padding:0}.trial-note summary{cursor:pointer}';
 document.head.appendChild(st);
 // 板塊、主力資料晚到時重畫一次
 const sig=x=>x.list.map(i=>i.symbol+i.status+i.miss.map(m=>m.key).join('')+i.warn.length).join(',');
 setInterval(()=>{if(document.hidden||momentumMode!=='focus'||typeof renderMomentumBoard!=='function')return;const before=sig(last),now=build();if(sig(now)!==before)renderMomentumBoard()},8000);
})();
