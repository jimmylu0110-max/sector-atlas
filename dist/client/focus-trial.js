/* 焦點改用「實測條件」規則 A（規則在 focus-trial-rule.js，回測後選定）：
   名單＝收盤技術層級在領先／前段／預備的股票，依 符合 → 差一點 → 剔除 分組；差一點、剔除的每檔下面寫出自己的原因；大盤在 20 日線下時整批暫停進場。 */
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
  let any=false,warm=false,rel=null;for(const id of ids){const t=window.sectorTrendInfo(id);if(!t)continue;any=true;if(t.state==='warm'||t.state==='strong')warm=true;if(Number.isFinite(t.rel)&&(rel===null||t.rel>rel))rel=t.rel}
  return {state:any?(warm?'warm':'other'):null,rel};
 }
 function mf5(sym,asOf){
  const r=typeof mainForceRows!=='undefined'?mainForceRows.get(sym):null;if(!r||!Number.isFinite(r.value))return null;
  const pts=[...(r.history||[]),{date:r.date,value:r.value}].filter(p=>p.date<=asOf&&Number.isFinite(p.value)).sort((a,b)=>a.date<b.date?-1:1).slice(-5);
  return pts.length?pts.reduce((s,p)=>s+p.value,0):null;
 }
 // 分組用的主要原因：致命項在前（追高、剛降級、跌破 60 日線、成交額、技術未進前三級），其次是起漲已久、籌碼
 const ORDER=['ext','down','trend','liq','tech!','tech','chip'];
 function reasonOrder(key,short,fatal){if(!key)return -1;const i=ORDER.indexOf(key==='tech'&&fatal?'tech!':key);return i<0?99:i}
 const GROUP_NOTE={ext:'已比突破點高 15% 以上，停損價離支撐太遠',down:'技術層級剛降級，動能正在轉弱',trend:'收盤在 60 日線下，趨勢轉弱',liq:'20 日平均成交額不到 3,000 萬，停損時可能賣不在預期價位','tech!':'技術層級不在前三級',tech:'在這一級超過 10 天，進場位置偏晚',chip:'籌碼和主力都沒跟上，只有價格在漲，容易假突破'};
 function mainKey(m){return m?(m.key==='tech'&&m.fatal?'tech!':m.key):''}
 // 符合的再依技術層級分優先度：回測裡只有「技術層級」在上下半年都分得出好壞（籌碼、波動、主力、離突破點都不穩定）
 const PRIORITY=[['高','技術領先','回測每筆平均 +7.1%，下半年仍 +1.8%，三級中最穩'],['中','技術前段','回測每筆平均 +7.2%，但下半年 −2.1%'],['低','技術預備','回測每筆平均 +2.5%，下半年 −2.7%']];
 function groupKey(it){return it.status+'|'+(it.status==='pass'?'t'+it.tier:mainKey(it.main))}
 function groupHead(it,n){
  if(it.status==='pass'){const m=last.mkt,need=m?(m.ma20/m.close-1)*100:0,pr=PRIORITY[it.tier]||PRIORITY[2],first=!last._passHeadDone;last._passHeadDone=true;
   const lead=m&&!m.above?'準備名單（等大盤）':m?.live?'符合・盤中站上（收盤確認）':'符合・可以進場',pri=`<b>${lead}・優先度 ${pr[0]}</b>　${pr[1]} · ${n} 檔<span class="trial-pri">${pr[2]}</span>`;
   if(!first)return pri;
   const mk=marketLine(m);
   return `${pri}${mk}<span class="trial-all">「${lead}」各組條件都通過，依技術層級分優先度（高→低），同一組內依技術名次排</span>`}
  const k=mainKey(it.main);
  return `<b>${it.status==='near'?'差一點':'剔除'}・${esc(it.main?.short||'')}</b>　${esc(GROUP_NOTE[k]||'')} · ${n} 檔${it.status==='out'?'（同組有些還有其他問題）':''}`;
 }
 // 排行表第一欄有固定寬度（含 !important），標題列用行內 important 撐滿可見寬度並固定在左側
 function fullWidth(h,wrap){const w=Math.max(200,wrap.clientWidth-2)+'px',set=(el,css)=>{for(const [k,v] of Object.entries(css))if(el.style.getPropertyValue(k)!==v)el.style.setProperty(k,v,'important')};
  set(h,{display:'block',width:w,'max-width':w,'min-width':w,height:'auto','max-height':'none','min-height':'0',position:'sticky',left:'0'});
  const td=h.firstElementChild;if(td)set(td,{display:'block',width:w,'max-width':w,'min-width':w,height:'auto','max-height':'none',overflow:'visible','white-space':'normal'})}
 // 「符合」標題列上的條件，點一下依該項排序（各組內排序，分組不變）；再點一次反向。大盤是整體條件，不排序，點一下依該項排序（各組內排序，分組不變）；再點一次反向
 const SORTS=[['turn','成交額 ≥ 3,000 萬',-1],['tech','技術前三級・10 天內（名次）',1],['chip','籌碼前 200（名次）',1],['mf','或主力 5 日買超',-1],['ext','離突破點 ≤ +15%',1],['vol','每日波動',1]];
 let trialSort=(()=>{try{return JSON.parse(localStorage.getItem('atlas-focus-trial-sort')||'null')}catch{return null}})();
 function sortBar(){return '<span class="trial-sorts">'+SORTS.map(([k,label])=>{const on=trialSort?.key===k,arrow=on?(trialSort.dir>0?'↑':'↓'):'↕';return `<button type="button" class="trial-sort${on?' on':''}" data-trial-sort="${k}" aria-pressed="${on}">${esc(label)} <i>${arrow}</i></button>`}).join('')+(trialSort?'<button type="button" class="trial-sort" data-trial-sort="">恢復名次排序</button>':'')+'</span>'}
 // 大盤日線（每天收盤後由排程更新）
 let indexDays=null,liveIx=null;
 const refocus=()=>{if(momentumMode==='focus'&&typeof renderMomentumBoard==='function')renderMomentumBoard({userAction:true})};
 const loadDays=()=>fetch('/data/index-days.json?'+Math.floor(Date.now()/6e5),{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(d=>{if(d?.TWSE){indexDays=d.TWSE;refocus()}}).catch(()=>{});
 // 盤中用即時加權：20 日線＝前 19 個收盤＋現在的點數（估算），收盤後若日線檔還沒更新，就用今天的收盤
 const loadLive=()=>fetch('/api/market-live',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{const b=d?.rows?.TWSE;if(b&&Number.isFinite(b.c)&&b.date){const changed=!liveIx||liveIx.c!==b.c||liveIx.date!==b.date;liveIx=b;if(changed&&momentumMode==='focus'){const m=marketNow();if(m&&last.mkt&&m.above!==last.mkt.above)refocus();else if(m)paintMarketOnly(m)}}}).catch(()=>{});
 loadDays();loadLive();setInterval(()=>{if(document.hidden)return;const t=new Date(Date.now()+8*36e5),mins=t.getUTCHours()*60+t.getUTCMinutes(),wd=t.getUTCDay(),open=wd>0&&wd<6&&mins>=8*60+55&&mins<=13*60+40;if(open||Math.random()<.1)loadLive();if(mins%30===0)loadDays()},30000);
 function marketNow(){
  if(!indexDays)return null;const rows=indexDays.filter(r=>Number.isFinite(r.c));
  const lastDaily=rows.at(-1)?.date;
  if(liveIx&&liveIx.date>lastDaily){const m=focusTrialMarket(rows.concat([{date:liveIx.date,c:liveIx.c}]));if(m){const t=new Date(Date.now()+8*36e5),mins=t.getUTCHours()*60+t.getUTCMinutes(),closed=liveIx.date<t.toISOString().slice(0,10)||mins>=13*60+31;return {...m,live:!closed,time:liveIx.time||''}}}
  const m=focusTrialMarket(rows);return m?{...m,live:false,time:''}:null;
 }
 // 盤中點數變動但沒有跨過 20 日線：只改標題上的大盤那一行，不重排表格
 function paintMarketOnly(m){const el=momentumBoard?.querySelector('tr.trial-group .trial-mkt');if(!el)return;last.mkt=m;const html=marketLine(m);if(el.outerHTML!==html)el.outerHTML=html}
 function marketLine(m){if(!m)return '';const tag=m.live?`盤中 ${m.time?m.time.slice(0,5)+' ':''}`:`${m.date.slice(5).replace('-','/')} 收盤 `;const need=(m.ma20/m.close-1)*100;
  return m.above?`<span class="trial-mkt">大盤（${tag}）：加權 ${Math.round(m.close).toLocaleString()} 在 20 日線（約 ${Math.round(m.ma20).toLocaleString()}）上，+${m.gap.toFixed(1)}%${m.live?'，收盤仍在線上才算數':'，可以進場'}</span>`:`<span class="trial-mkt off">大盤（${tag}）：加權 ${Math.round(m.close).toLocaleString()}，20 日線約 ${Math.round(m.ma20).toLocaleString()}，還差 +${need.toFixed(1)}%。收盤站上 20 日線，準備名單就變成「可以進場」</span>`}
 function build(){
  const asOf=dailyTiers?.asOf||'',rows=dailyTiers?.rows||{},list=[],counts={pass:0,near:0,out:0,wait:0};
  if(!tiersReady())return last={list,counts,asOf};
  for(const [sym,r] of Object.entries(rows)){
   const t=r.t;if(!t||!Number.isInteger(t.tier)||t.tier>2)continue;
   const co=typeof companyForSymbol==='function'?companyForSymbol(sym):null,bars=co?quoteFor(co)?.bars:null;
   const ps=focusTrialPriceStats((bars||[]).filter(b=>!asOf||String(b.date).slice(0,10)<=asOf));
   if(!ps){counts.wait++;continue}
   // 今天（收盤日之後）的開盤：回測規則是「隔天開盤比前一天收盤高超過 3% 就不買」
   const today=(bars||[]).filter(b=>asOf&&String(b.date).slice(0,10)>asOf).at(-1);
   const m5=mf5(sym,asOf),j=focusTrialJudge({...ps,broken:r.cont?.broken==null?ps.below60:!!r.cont.broken,tier:t.tier,tmove:t.move,tdays:t.days,crank:r.c?.rank,mf5:m5});
   if(today&&Number.isFinite(today.o)&&ps.close>0){const gap=(today.o/ps.close-1)*100,locked=today.o===today.h&&today.h===today.l&&today.l===today.c&&gap>=9.4;
    if(gap>3)j.warn.unshift({key:'gap',short:locked?'漲停鎖住・今天不追':'今天開高・不追',text:`今天開盤 ${today.o}，比 ${asOf.slice(5).replace('-','/')} 收盤 ${ps.close} 高 ${gap.toFixed(1)}%，超過 3%，照回測規則今天不進場${locked?'（目前漲停鎖住，也幾乎買不到）':''}；等之後回到條件內再看`});
    else if(j.status==='pass')j.warn.unshift({key:'gapok',short:'今天開盤在範圍內',text:`今天開盤 ${today.o}，比前一天收盤 ${gap>=0?'+':''}${gap.toFixed(1)}%，沒超過 3%，照規則可以開盤進場`})}
   counts[j.status]++;list.push({symbol:sym,rank:t.rank,tier:t.tier,...j,v:{turn:ps.turn20,tech:t.rank,chip:r.c?.rank,mf:m5,vol:ps.atr,ext:ps.ext}});
  }
  for(const it of list)it.main=[...it.miss].sort((a,b)=>reasonOrder(a.key,a.short,a.fatal)-reasonOrder(b.key,b.short,b.fatal))[0]||null;
  const w={pass:0,near:1,out:2};list.sort((a,b)=>w[a.status]-w[b.status]||(a.status==='pass'?a.tier-b.tier:0)||reasonOrder(a.main?.key,a.main?.short,a.main?.fatal)-reasonOrder(b.main?.key,b.main?.short,b.main?.fatal)||a.rank-b.rank);
  return last={list,counts,asOf,mkt:marketNow(),hidden:last.hidden};
 }
 const trialSortPrev=sortRankingRows;
 sortRankingRows=function(rows,scope,defaultSort){
  if(scope!=='momentum-focus')return trialSortPrev(rows,scope,defaultSort);
  const {list}=build(),gk=new Map(),gIndex=new Map(),order=new Map(list.map((f,i)=>[f.symbol,i]));
  for(const it of list){const k=groupKey(it);if(!gIndex.has(k))gIndex.set(k,gIndex.size);gk.set(it.symbol,gIndex.get(k))}
  let n=0;for(const r of rows)if(order.has(r.co?.yahoo))rows[n++]=r;rows.length=n;
  const by=new Map(list.map(x=>[x.symbol,x])),dir=trialSort?.dir||1,val=s=>by.get(s)?.v?.[trialSort?.key];
  const cmp=(a,b)=>{const ga=gk.get(a.co.yahoo),gb=gk.get(b.co.yahoo);if(ga!==gb)return ga-gb;if(trialSort){const x=val(a.co.yahoo),y=val(b.co.yahoo),xm=!Number.isFinite(x),ym=!Number.isFinite(y);if(xm!==ym)return xm?1:-1;if(!xm&&x!==y)return (x-y)*dir}return order.get(a.co.yahoo)-order.get(b.co.yahoo)};
  const out=focusSortBase(rows,scope,cmp);
  // 篩選器會藏掉部分股票；欄位排序只在組內生效，分組順序不變（穩定排序）
  last.hidden=list.length-rows.length;rows.sort((a,b)=>gk.get(a.co.yahoo)-gk.get(b.co.yahoo));
  return out;
 };
 // 離開焦點時清掉分組與原因列（有些重畫路徑只搬動原本的列，不會整個表格重建）
 const trialLayoutPrev=applyRankingLayout;
 applyRankingLayout=function(...args){const out=trialLayoutPrev.apply(this,args);if(momentumMode!=='focus')momentumBoard?.querySelectorAll('tr.trial-group,tr.trial-why,.trial-note').forEach(n=>n.remove());return out};
 const prevPaint=paintFocusBoard;
 paintFocusBoard=function(){
  prevPaint();
  const {list,counts,asOf}=last.asOf===dailyTiers?.asOf&&last.list.length?last:build();
  const sub=momentumBoard.querySelector('.momentum-title-line small');
  const mk=last.mkt;if(sub)sub.textContent=asOf?`${asOf} 收盤 · 符合 ${counts.pass}／差一點 ${counts.near}／剔除 ${counts.out}${mk?(mk.live?' · 盤中':'')+(mk.above?' · 大盤在 20 日線上':' · 大盤在 20 日線下，符合的先列為準備名單'):''}`:'每日收盤後產生';
  const wrap=momentumBoard.querySelector('.momentum-table-wrap');if(!wrap)return;
  wrap.querySelectorAll('.focus-empty').forEach(n=>n.remove());
  if(tiersReady()&&!list.length)wrap.insertAdjacentHTML('afterbegin','<p class="focus-empty">日線資料讀取中，稍候自動顯示。</p>');
  const by=new Map(list.map(x=>[x.symbol,x])),sizes=new Map();
  // 手機會延後重畫：表格可能還是切換前（或資料更新前）的那批股票。只要表格裡有不在焦點名單的列，就先不加分組，等正確的表格畫出來
  const stockRows=[...wrap.querySelectorAll('tr[data-momentum-stock]')];
  if(!stockRows.length||stockRows.some(tr=>!by.has(tr.dataset.momentumStock))){wrap.querySelectorAll('tr.trial-group,tr.trial-why').forEach(n=>n.remove());return}for(const it of list){const k=groupKey(it);sizes.set(k,(sizes.get(k)||0)+1)}
  // 排行版面會監看表格增減列並重排，所以標題列只在「不對」時才動，避免互相觸發
  last._passHeadDone=false;let prev='';const want=[];for(const tr of wrap.querySelectorAll('tr[data-momentum-stock]')){
   const it=by.get(tr.dataset.momentumStock);if(!it)continue;tr.querySelector('.trial-extra')?.remove();
   const k=groupKey(it);if(k!==prev){prev=k;want.push({tr,where:'before',cls:'trial-group trial-g-'+it.status,html:groupHead(it,sizes.get(k))+(want.some(w=>w.where==='before')?'':sortBar())+(want.length||!last.hidden?'':`<span class="trial-hidden">目前的篩選條件藏掉 ${last.hidden} 檔</span>`)})}
   // 每檔自己的原因（差一點、剔除寫缺哪些；符合的只寫提醒）
   const parts=it.miss.map(m=>`<b>${esc(m.short)}</b>：${esc(m.text)}`).concat(it.warn.map(m=>`<b class="${m.key==='gap'?'w gap':m.key==='gapok'?'gapok':'w'}">${esc(m.short)}</b>：${esc(m.text)}`));
   if(parts.length)want.push({tr,where:'after',cls:'trial-why trial-w-'+it.status,html:parts.join('<br>')});
  }
  const have=[...wrap.querySelectorAll('tr.trial-group,tr.trial-why')];
  const ok=have.length===want.length&&want.every((w,i)=>(w.where==='before'?have[i].nextElementSibling===w.tr:have[i].previousElementSibling===w.tr)&&have[i].firstElementChild?.innerHTML===w.html&&have[i].className==='momentum-outside-sep '+w.cls);
  if(!ok){have.forEach(n=>n.remove());for(const w of want){const h=document.createElement('tr');h.className='momentum-outside-sep '+w.cls;h.innerHTML=`<td colspan="99">${w.html}</td>`;fullWidth(h,wrap);w.tr[w.where](h)}}else have.forEach(h=>fullWidth(h,wrap));
  if(!wrap.querySelector('.trial-note'))wrap.insertAdjacentHTML('beforeend','<details class="trial-note"><summary>實測條件說明（規則 A，回測後選定）</summary><p><b>進場</b>（收盤判斷，隔天開盤買；開高超過 3% 不追）</p><ol><li>大盤：加權指數在 20 日線上；在線下時暫停進場</li><li>20 日平均成交額 3,000 萬以上</li><li>沒跌破 60 日線</li><li>技術層級在領先／前段／預備，進這一級 10 天內，不是剛降級</li><li>籌碼前 200 名，或主力近 5 日買超</li><li>離前 20 日高點（突破點）不超過 +15%</li></ol><p><b>出場</b>：收盤跌破買進價 7% 停損；賺 10% 後收盤跌破近 10 日低點；跌破 60 日線。</p><p>2025/12–2026/12 全市場回測（資金分 10 份）：12–6 月 +273%、最大回落 −14%；7–12 月 +29%、最大回落 −7%。延續分、板塊升溫、波動上限在回測裡沒有幫助，已拿掉；每日波動超過 5% 只標「波動大」，不限制也不縮部位（回測縮部位報酬少一半以上）。全部通過＝符合；只差一項且不是致命項＝差一點；其餘＝剔除。回測不代表未來，也不是買進建議。</p></details>');
 };
 // 排行表有自己的觸控處理（點兩下開個股等），手機上按鈕收不到 click；改由「按下→沒移動就放開」判斷點擊
 let sortDown=null,sortAt=0;const chipOf=e=>e.target.closest?.('[data-trial-sort]');
 for(const ev of ['touchstart','mousedown','mouseup','dblclick'])document.addEventListener(ev,e=>{if(chipOf(e))e.stopPropagation()},true);
 // 手指放開時取消瀏覽器補發的 click：表格重畫後，那個 click 會落在底下的股票列，被「點一下看產業」接走而切換頁面
 document.addEventListener('touchend',e=>{if(!chipOf(e))return;e.stopPropagation();if(e.cancelable)e.preventDefault();if(touchSort){clearTimeout(touchSort.timer);const t=touchSort;touchSort=null;sortAt=Date.now();setTimeout(()=>applySort(t.b),0)}},{capture:true,passive:false});
 document.addEventListener('pointerdown',e=>{const b=chipOf(e);sortDown=b?{b,x:e.clientX,y:e.clientY,at:Date.now()}:null;if(b)e.stopPropagation()},true);
 // 放開時那顆按鈕可能剛被重畫換掉，所以用「按下時記住的那一項」判斷，不要求放開時還在同一個元素上
 // 手指：等 touchend（先取消補發的 click）之後才重畫；若先重畫，按鈕被換掉，touchend 收不到、click 會落到底下的股票列
 let touchSort=null;const doSort=b=>{sortAt=Date.now();applySort(b)};
 document.addEventListener('pointerup',e=>{const d=sortDown;sortDown=null;if(!d)return;e.stopPropagation();if(!(Math.hypot(e.clientX-d.x,e.clientY-d.y)<10&&Date.now()-d.at<700))return;
  if(e.pointerType==='touch'){clearTimeout(touchSort?.timer);touchSort={b:d.b,timer:setTimeout(()=>{const t=touchSort;touchSort=null;if(t)doSort(t.b)},350)}}else doSort(d.b)},true);
 document.addEventListener('pointercancel',()=>{sortDown=null},true);
 // 用手指點完會重畫表格，瀏覽器隨後補發的 click 可能落到底下那一列（會打開個股或切走頁面），所以點完 0.6 秒內的 click 一律吃掉
 document.addEventListener('click',e=>{const b=chipOf(e),recent=Date.now()-sortAt<600;if(!b&&!recent)return;e.preventDefault();e.stopPropagation();if(b&&!recent)applySort(b)},true);
 function applySort(b){const k=b.dataset.trialSort??'';
  trialSort=!k?null:trialSort?.key===k?{key:k,dir:-trialSort.dir}:{key:k,dir:SORTS.find(x=>x[0]===k)[2]};
  try{trialSort?localStorage.setItem('atlas-focus-trial-sort',JSON.stringify(trialSort)):localStorage.removeItem('atlas-focus-trial-sort')}catch{}
  // 用條件排序時，關掉焦點的欄位排序，避免兩種排序打架
  try{rankingSortStates.delete('momentum-focus')}catch{}
  // 排行榜平常會延後重畫（手機防跳動）；使用者按的排序要立刻生效
  try{rankingLastInteraction=Date.now()}catch{}renderMomentumBoard({userAction:true})}
 const st=document.createElement('style');
 st.textContent='.momentum-table tr.trial-group{display:block!important;height:auto!important;max-height:none!important}.momentum-table tr.trial-group>td{position:sticky!important;left:0!important;display:block!important;width:var(--trial-w,100%)!important;max-width:none!important;min-width:0!important;height:auto!important;max-height:none!important;overflow:visible!important;white-space:normal!important;font-size:11px!important;font-weight:500!important}.trial-group td{line-height:1.45}.trial-group b{margin-right:4px}.trial-g-pass td{color:var(--rise,#e5484d)!important;border-top-color:var(--rise,#e5484d)!important;background:rgba(229,72,77,.08)!important}.trial-g-near td{color:#d9a441!important;border-top-color:#d9a441!important;background:rgba(217,164,65,.09)!important}.trial-g-out td{color:var(--sub,#8a94a6)!important;border-top-color:var(--edge,#3a4656)!important;background:rgba(138,148,166,.07)!important;font-weight:600!important}.trial-sorts{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}.trial-group .trial-sort{font:inherit!important;font-size:10px!important;font-weight:600!important;padding:2px 7px!important;min-height:24px!important;border-radius:999px!important;border:1px solid currentColor!important;background:transparent!important;color:inherit!important;cursor:pointer;opacity:.85;touch-action:manipulation;line-height:1.4!important}.trial-group .trial-sort.on{background:rgba(229,72,77,.22)!important;opacity:1}.trial-sort i{font-style:normal}.trial-hidden{display:block;margin-top:4px;color:#d9a441;font-size:11px}.trial-all{display:block;margin:2px 0 4px;font-weight:500;font-size:10px;opacity:.85}.trial-pri{display:block;font-weight:500;font-size:10px;opacity:.85}.trial-mkt{display:block;margin-top:3px;font-size:10px;font-weight:600;color:var(--rise,#e5484d)}.trial-mkt.off{color:#d9a441}.trial-why>td{font-size:10px!important;line-height:1.4!important;padding:2px 8px 4px 28px!important;font-weight:400!important;color:var(--sub,#9aa4b2)!important;background:rgba(138,148,166,.05)!important;border-top:0!important}.trial-why b{color:var(--ink,#e6edf3);font-weight:600}.trial-w-near b{color:#d9a441}.trial-why b.w{color:#d9a441}.trial-why b.gap{color:#ef7d4b}#momentumBoard .momentum-table tr.trial-why b.gapok{color:#2fb67c!important}.trial-extra{color:#d9a441!important;font-size:10px!important;line-height:1.2}.trial-note{margin:10px 4px;font-size:.82em;color:var(--muted,#8a94a6)}.trial-note ol{margin:6px 0 6px 18px;padding:0}.trial-note summary{cursor:pointer}';
 // 排行表本身對 td、b 有更高優先的字級設定，這裡用 #momentumBoard 提高優先，讓分組與原因的字確實縮小
 st.textContent+='#momentumBoard .momentum-table tr.trial-group>td,#momentumBoard .momentum-table tr.trial-group>td *{font-size:11px!important;line-height:1.4!important}#momentumBoard .momentum-table tr.trial-group>td>b{font-size:12.5px!important}#momentumBoard .momentum-table tr.trial-group .trial-sort,#momentumBoard .momentum-table tr.trial-group .trial-sort *{font-size:10px!important}#momentumBoard .momentum-table tr.trial-group .trial-mkt,#momentumBoard .momentum-table tr.trial-group .trial-pri,#momentumBoard .momentum-table tr.trial-group .trial-all,#momentumBoard .momentum-table tr.trial-group .trial-mkt *{font-size:10px!important}#momentumBoard .momentum-table tr.trial-why>td,#momentumBoard .momentum-table tr.trial-why>td *{font-size:10px!important;line-height:1.4!important}';
 document.head.appendChild(st);
 // 主力、大盤資料晚到時重畫一次
 const sig=x=>(x.mkt?.above??'')+x.list.map(i=>i.symbol+i.status+i.miss.map(m=>m.key).join('')+i.warn.map(w=>w.key).join('')).join(',');
 setInterval(()=>{if(document.hidden||momentumMode!=='focus'||typeof renderMomentumBoard!=='function')return;const before=sig(last),now=build();if(sig(now)!==before)renderMomentumBoard({userAction:true})},8000);
})();
