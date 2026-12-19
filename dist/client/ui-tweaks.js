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
 let savedLeft=0;
 document.addEventListener('scroll',e=>{if(e.target?.classList?.contains('momentum-controls')){savedLeft=e.target.scrollLeft;sync(e.target)}},true);
 /* 排行榜每次更新會重畫整列分頁：在畫面繪出前立刻補回指示條並還原捲動位置，避免指示條一直閃 */
 const fix=()=>document.querySelectorAll('.momentum-controls').forEach(bar=>{if(bar.nextElementSibling?.classList.contains('tabs-track')&&bar.dataset.trackReady)return;bar.dataset.trackReady='1';if(savedLeft&&!bar.scrollLeft)bar.scrollLeft=savedLeft;sync(bar)});
 new MutationObserver(fix).observe(document.documentElement,{childList:true,subtree:true});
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

/* 欄位設定：按住方塊拖曳（把手已隱藏）。
   滑鼠：移動超過 6px 才開始拖，單純點擊仍可編輯。
   手機／平板：直接滑＝左右捲動那一排；按住約 0.35 秒（方塊浮起、輕震）再移動＝拖曳排序，拖曳中不捲動頁面。
   原因：觸控移動時瀏覽器會先當成捲動並取消拖曳（pointercancel），所以觸控要先長按「認領」手指。 */
(()=>{let pend=null,touchDrag=false;
 const st=document.createElement('style');st.textContent='.ranking-options-dialog .frame-box{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}.ranking-options-dialog .frame-box.frame-armed{transform:scale(1.06);box-shadow:0 8px 20px rgba(0,0,0,.22)!important;transition:transform .12s}.frame-touch-hint{font-size:12px;opacity:.75;margin:2px 0 6px}';document.head.appendChild(st);
 function start(e){const grip=pend.box.querySelector('[data-grip]');if(!grip)return false;pend.started=true;document.body.classList.add('frame-dragging');try{getSelection().removeAllRanges()}catch{}
  grip.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:pend.id,clientX:e.clientX,clientY:e.clientY,button:0,buttons:1,pointerType:pend.type,isPrimary:true}));return true}
 function clear(){if(pend?.timer)clearTimeout(pend.timer);pend?.box?.classList.remove('frame-armed');touchDrag=false;document.body.classList.remove('frame-dragging')}
 document.addEventListener('pointerdown',e=>{const box=e.target.closest?.('.ranking-options-dialog .frame-box');if(!box||e.button!==0||e.target.closest('input,[data-grip]'))return;
  const touch=e.pointerType==='touch'||e.pointerType==='pen';
  if(!touch&&!box.closest('.filter-strip'))e.preventDefault();
  pend={box,x:e.clientX,y:e.clientY,id:e.pointerId,type:e.pointerType,started:false,touch,timer:0};
  if(touch&&!box.closest('.filter-strip'))pend.timer=setTimeout(()=>{if(!pend||pend.started)return;touchDrag=true;box.classList.add('frame-armed');try{navigator.vibrate?.(12)}catch{}start({clientX:pend.x,clientY:pend.y})},350)},true);
 document.addEventListener('pointermove',e=>{if(!pend||pend.started||e.pointerId!==pend.id)return;const d=Math.hypot(e.clientX-pend.x,e.clientY-pend.y);
  if(pend.touch){if(d>8){clearTimeout(pend.timer);pend=null}else{pend.x=e.clientX;pend.y=e.clientY}return}
  if(d<6)return;start(e)},true);
 // 觸控拖曳中擋掉捲動（必須是非被動監聽才擋得住）
 document.addEventListener('touchmove',e=>{if(touchDrag)e.preventDefault()},{passive:false,capture:true});
 const end=()=>{const was=pend?.started;clear();if(was){const stop=ev=>{ev.stopPropagation();ev.preventDefault()};window.addEventListener('click',stop,{capture:true,once:true});setTimeout(()=>window.removeEventListener('click',stop,true),60)}pend=null};
 document.addEventListener('pointerup',end,true);document.addEventListener('pointercancel',end,true);
 document.addEventListener('contextmenu',e=>{if(e.target.closest?.('.ranking-options-dialog .frame-box'))e.preventDefault()},true);
 // 觸控裝置在欄位設定上方加一句操作提示
 if(typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches){new MutationObserver(()=>{const ed=document.querySelector('.ranking-options-dialog .rank-frame-editor');if(ed&&!ed.querySelector('.frame-touch-hint')){const p=document.createElement('p');p.className='frame-touch-hint';p.textContent='長按方塊約半秒、浮起後再拖曳即可調整順序；直接滑動是左右捲動。';ed.prepend(p)}}).observe(typeof rankOptionsDialog!=='undefined'&&rankOptionsDialog||document.querySelector('.ranking-options-dialog')||document.body,{childList:true,subtree:true})}
})();
/* 欄位設定的兩排：細捲動條，可點、可拖動 */
(()=>{function sync(strip){let t=strip.nextElementSibling;if(!t||!t.classList.contains('settings-track')){t=document.createElement('div');t.className='settings-track';t.innerHTML='<i></i>';strip.after(t);bind(t,strip)}
 const over=strip.scrollWidth>strip.clientWidth+2;t.hidden=!over;if(!over)return;const w=strip.clientWidth/strip.scrollWidth,max=strip.scrollWidth-strip.clientWidth,i=t.firstElementChild;i.style.width=(w*100)+'%';i.style.left=((max?strip.scrollLeft/max:0)*(1-w)*100)+'%'}
 function bind(t,strip){let drag=null;const toScroll=x=>{const r=t.getBoundingClientRect(),w=strip.clientWidth/strip.scrollWidth,ratio=Math.max(0,Math.min(1,(x-r.left-drag.grab)/(r.width*(1-w))));strip.scrollLeft=ratio*(strip.scrollWidth-strip.clientWidth)};
  t.addEventListener('pointerdown',e=>{const i=t.firstElementChild.getBoundingClientRect();drag={grab:e.target===t.firstElementChild?e.clientX-i.left:i.width/2};t.setPointerCapture(e.pointerId);t.classList.add('dragging');toScroll(e.clientX);e.preventDefault()});
  t.addEventListener('pointermove',e=>{if(drag)toScroll(e.clientX)});const end=()=>{drag=null;t.classList.remove('dragging')};t.addEventListener('pointerup',end);t.addEventListener('pointercancel',end)}
 document.addEventListener('scroll',e=>{if(e.target?.matches?.('.ranking-options-dialog .frame-strip'))sync(e.target)},true);
 setInterval(()=>document.querySelectorAll('.ranking-options-dialog[open] .frame-strip').forEach(sync),500);})();
/* 大盤：日／週／月移到縮放列左側；報價列移除時間與延遲字樣，改穩定顯示「指數、當日、區間、游標所指」 */
(()=>{if(typeof marketDialog==='undefined'||typeof marketUpdateQuote!=='function')return;
 const nav=marketDialog.querySelector('.market-interval-nav');
 const syncNav=()=>{const actions=marketDialog.querySelector('.market-price-host .trade-chart-actions');if(!nav||!actions)return;if(nav.parentElement!==actions){actions.prepend(nav);nav.classList.add('in-actions')}for(const b of nav.querySelectorAll('[data-overview-interval]'))b.classList.toggle('active',b.dataset.overviewInterval===overviewInterval)};
 const mirror=()=>{const q=marketDialog.querySelector('.market-pinned .market-quote');if(!q)return;let m=q.querySelector('.market-hover');if(!m){m=document.createElement('span');m.className='market-hover';q.append(m)}const sum=marketDialog.querySelector('.market-price-host .chart-summary');const html=sum?[...sum.children].filter(c=>c.tagName!=='B').map(c=>c.outerHTML).join(''):'';if(m.innerHTML!==html)m.innerHTML=html};
 window.marketUpdateQuote=function(){const data=marketOverview[overviewMarket],last=data.live||data.bars.at(-1),prior=data.live?.reference||data.bars.at(-2)?.c,change=last&&prior?(last.c/prior-1)*100:null,q=marketDialog.querySelector('.market-quote');if(!q)return;
  if(!last){q.textContent='正在取得指數資料…';return}
  if(!q.querySelector('.market-quote-index'))q.innerHTML='<strong class="market-quote-index"></strong><span class="market-daily-return neutral"></span><span class="market-range-return neutral">區間 —</span><span class="market-hover"></span>';
  q.querySelector('.market-quote-index').textContent=overviewName()+' '+decimal(last.c,2);
  const d=q.querySelector('.market-daily-return');d.className='market-daily-return '+(finite(change)?tone(change):'neutral');d.textContent='當日 '+(finite(change)?signed(change):'—');d.title=(last.date||'')+' '+(last.time||'收盤')+'（相較前一交易日收盤）';
  if(overviewChartId&&typeof paintMarketRangeReturn==='function')try{paintMarketRangeReturn(overviewChartId)}catch{}
  mirror()};
 let raf=0;const host=marketDialog.querySelector('.market-price-host');
 if(host)new MutationObserver(()=>{if(raf)return;raf=requestAnimationFrame(()=>{raf=0;syncNav();mirror()})}).observe(host,{childList:true,subtree:true,characterData:true});
})();
/* 個股數據卡：標題右側「×」可移除（取消顯示），之後可在下方「數據顯示設定」勾回 */
(()=>{if(typeof terminalModuleTitle!=='function')return;const base=terminalModuleTitle;
 window.terminalModuleTitle=function(id,label){return base(id,label)+`<button type="button" class="module-remove" data-module-remove="${id}" title="不顯示此數據（可在下方「數據顯示設定」勾回）" aria-label="不顯示${label}">×</button>`};
 document.addEventListener('click',e=>{const b=e.target.closest('[data-module-remove]');if(!b)return;e.preventDefault();e.stopPropagation();const id=b.dataset.moduleRemove;analysisLayout[id]='hidden';try{terminalCollapsedModules.delete(id);saveModuleArrangement()}catch{}analysisSave();if(typeof forceTerminalRefresh==='function')forceTerminalRefresh();else refreshAnalysisWorkspace()},true);
})();
/* 一次性：「趨勢狀態」已包含延續分，原「延續性」欄預設隱藏（可在欄位設定再打開） */
(()=>{try{if(localStorage.getItem('atlas-trend-migrated-v1'))return;localStorage.setItem('atlas-trend-migrated-v1','1');if(typeof rankOptions!=='undefined'&&!rankOptions.hidden.includes('continuity')){rankOptions.hidden=[...rankOptions.hidden,'continuity'];if(typeof saveRankOptions==='function')saveRankOptions(false);if(typeof renderMomentumBoard==='function')renderMomentumBoard({userAction:true})}}catch{}})();
/* 個股頁：所屬的每個產業都做成「← 產業」返回鈕，上下排列；目前板塊在最上面 */
(()=>{if(typeof stockPeerHeader!=='function')return;const base=stockPeerHeader;
 window.stockPeerHeader=function(panel,co,c){base(panel,co,c);try{
  const actions=panel.querySelector('.company-panel-actions');if(!actions||panel.querySelector('.stock-sector-backs'))return;
  const has=g=>{try{return parseCompanies(g).some(x=>x.symbol===co.symbol&&x.market===co.market)}catch{return false}};
  let groups=chain.filter(g=>!g.referenceSegment&&has(g));if(c&&!groups.some(g=>g.id===c.id))groups.unshift(c);
  const seg=g=>chain.filter(s=>s.referenceSegment&&s.parent===g.id&&has(s)).map(s=>s.name);
  // 依「最符合公司題材」排序：公司營收項目（依比重）和產業名稱／產品／細項文字的相似度；公司主分類加分；官方大分類排最後；同分時檔數少（較精確）的在前
  const mix=(()=>{try{return (typeof selectedCompanyRevenue==='function'?selectedCompanyRevenue(co)?.rows:null)||[]}catch{return []}})().filter(r=>r.percent>0&&r.name!=='其他');
  const grams=t=>{const x=String(t||'').replace(/[\s・·、，,／/（）()\-]/g,'');const out=new Set();for(let i=0;i<x.length-1;i++)out.add(x.slice(i,i+2));return out};
  const fit=g=>{if(/^official-/.test(g.id))return -1000;const text=grams([g.name,g.label,g.products,g.role,...seg(g)].join(' '));let s=0;for(const r of mix){const gr=grams(r.name);if(!gr.size)continue;let hit=0;for(const b of gr)if(text.has(b))hit++;s+=r.percent*hit/gr.size}if(g.id===co.groupId)s+=25;s+=seg(g).length*5;return s-parseCompanies(g).length*.05};
  const scoreMap=new Map(groups.map(g=>[g.id,fit(g)]));groups.sort((a,b)=>scoreMap.get(b.id)-scoreMap.get(a.id));
  if(!groups.length)return;
  const rows=groups.map(g=>{const parts=seg(g);return `<button type="button" class="stock-sector-back${g.id===c?.id?' current':''}" data-back="${esc(g.id)}" title="回到「${esc(g.name)}」"><span class="ssb-arrow">←</span><span class="ssb-name">${esc(g.name)}</span>${parts.length?`<small>${esc(parts.join('、'))}</small>`:''}</button>`}).join('');
  actions.querySelector('[data-back]')?.classList.add('ssb-hidden-back');
  actions.insertAdjacentHTML('afterend',`<div class="stock-sector-backs" aria-label="所屬產業">${rows}</div>`);
 }catch{}};
})();
