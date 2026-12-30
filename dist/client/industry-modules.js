/* 產業 K 線下方附圖：直接使用「個股」那一套附圖卡片（財務指標卡、營收／EPS／毛利率、外資、投信、法人合計、大戶持股、MACD、KD、本益比河流圖…），
   外觀、收合、拖曳排序、數據顯示設定、看單日同步都和個股相同。
   做法：替每個板塊建立一個「虛擬公司」，把成員的財報、月營收、法人、集保資料加總（比例類取平均、本益比取中位數）放進同樣的資料欄位，
   畫卡片的那一刻把「目前分析的公司與K線」暫時指向這個虛擬公司與產業K線。 */
(()=>{
 if(typeof terminalModuleCard!=='function'||typeof analysisDefinitions!=='function')return;
 const synths=new Map(),SUPPORTED=/^(finance:|chips:(over400|over1000|change400|change1000|trust|foreign|institutions|macd|kd|periver)$)/;
 const synthOf=g=>{let s=synths.get(g.id);if(!s){s={symbol:'IND_'+g.id,yahoo:'IND:'+g.id,name:g.name,market:'TW',exchange:'TWSE',synthetic:true,groupId:g.id,groupName:g.name};synths.set(g.id,s)}return s};
 const synthByYahoo=y=>[...synths.values()].find(s=>s.yahoo===y);
 const data=new Map();// yahoo -> {bars,flows:{foreign:Map,trust:Map},pe:[]}
 // ── 讓既有程式把虛擬公司當成一般公司 ──
 const wrap=(name,fn)=>{const base=window[name];if(typeof base!=='function')return;window[name]=fn(base)};
 wrap('quoteFor',base=>function(co,...r){if(co?.synthetic){const d=data.get(co.yahoo),b=d?.bars||[],last=b.at(-1);return {symbol:co.yahoo,bars:b,price:last?.c,previousClose:b.at(-2)?.c,currency:'TWD',date:last?.date}}return base.call(this,co,...r)});
 wrap('companyFlow',base=>function(co,key,...rest){if(co?.synthetic){const m=data.get(co.yahoo)?.flows?.[key];return m?[...m].sort((a,b)=>a[0].localeCompare(b[0])).map(([date,value])=>({date,value})):[]}return base(co,key,...rest)});
 wrap('dailyPeSamples',base=>function(co){if(co?.synthetic)return data.get(co.yahoo)?.pe||[];return base(co)});
 for(const n of ['loadFundamentals','loadMonthlyRevenue','loadDailyPeHistory','loadExtendedCompanyFlows','loadMarginHistory','loadScoreHistory','loadForecastValuation','loadWarmPriceHistory','loadCompanyNews','loadNewsPanelData','loadFinancialSeed'])wrap(n,base=>function(c,...r){if(c?.synthetic)return Promise.resolve();return base.call(this,c,...r)});
 wrap('terminalModuleSupported',base=>function(co,id){if(co?.synthetic){if(!SUPPORTED.test(id))return false;if(id==='chips:periver')return (data.get(co.yahoo)?.pe||[]).length>=60;return true}return base(co,id)});
 // ── 彙總成員資料 ──
 const QF=['TotalRevenue','GrossProfit','OperatingIncome','NetIncome','PretaxIncome','TaxProvision','OperatingCashFlow','CapitalExpenditure','CashAndCashEquivalents','TotalDebt','Inventory','StockholdersEquity'],FLOWF=['TotalRevenue','GrossProfit','OperatingIncome','NetIncome','PretaxIncome','TaxProvision','OperatingCashFlow','CapitalExpenditure'];
 const monthEnd=d=>{const y=+d.slice(0,4),m=+d.slice(5,7);return new Date(Date.UTC(y,m,0)).toISOString().slice(0,10)};
 let built=new Map();
 function build(g){
  const store=window.__ikStore,members=window.__ikMembers(g),loaded=members.filter(c=>store.has(c.symbol)),co=synthOf(g),sig=loaded.length+'|'+members.length+'|'+Math.floor(Date.now()/60000);
  if(built.get(g.id)===sig)return co;built.set(g.id,sig);
  const need=n=>Math.max(1,Math.ceil(n*.6));
  // 季財報：每一季先決定「有公布營收的成員」，所有項目都只用這批成員加總；某項目在這批成員中覆蓋不到九成就不列，避免分子分母成員不一致
  const quarterly={};{const per=new Map();let withRev=0;
   for(const c of loaded){const q=store.get(c.symbol).q;if((q.TotalRevenue||[]).length)withRev++;for(const r of q.TotalRevenue||[]){if(!Number.isFinite(r.value))continue;const k=monthEnd(r.date);if(!per.has(k))per.set(k,new Map());per.get(k).set(c.symbol,q)}}
   for(const [k,set] of [...per].sort()){if(set.size<need(withRev))continue;for(const f of QF){let v=0,n=0;for(const q of set.values()){const r=(q[f]||[]).find(x=>monthEnd(x.date)===k&&Number.isFinite(x.value));if(r){v+=r.value;n++}}if(n&&n>=Math.ceil(set.size*.9))(quarterly[f]??=[]).push({date:k,value:v,currency:'TWD',source:`板塊成員加總（${n}/${set.size} 檔）`})}}}
  const values={};for(const f of FLOWF){const r=quarterly[f]||[];if(r.length>=4){const last4=r.slice(-4);values[f]={asOfDate:last4[3].date,periodType:'TTM',currencyCode:'TWD',reportedValue:{raw:last4.reduce((x,y)=>x+y.value,0)}}}}
  const trailing={};for(const f of FLOWF){const r=quarterly[f]||[];const out=[];for(let i=3;i<r.length;i++)out.push({date:r[i].date,value:r[i].value+r[i-1].value+r[i-2].value+r[i-3].value,currency:'TWD'});if(out.length)trailing[f]=out}
  fundamentals[co.yahoo]={symbol:co.yahoo,quarterly,trailing,values,currency:'TWD',source:'板塊成員加總',fetchedAt:new Date().toISOString()};
  // 月營收：加總；年增、月增只用兩期都有資料的成員計算
  {const by=new Map();for(const c of loaded)for(const r of store.get(c.symbol).m){if(!r?.date||!Number.isFinite(r.revenue))continue;const k=r.date.slice(0,7);if(!by.has(k))by.set(k,new Map());by.get(k).set(c.symbol,r.revenue)}
   const keys=[...by.keys()].sort(),withAny=loaded.filter(c=>store.get(c.symbol).m.length).length;
   const comp=(a,b)=>{if(!a||!b)return null;let x=0,y=0;for(const [s,v] of a)if(b.has(s)){x+=v;y+=b.get(s)}return y>0?(x/y-1)*100:null};
   monthlyRevenueCache[co.symbol]=keys.filter(k=>by.get(k).size>=need(withAny)).map(k=>{const cur=by.get(k),py=by.get((+k.slice(0,4)-1)+k.slice(4)),pm=by.get(keys[keys.indexOf(k)-1]);return {date:monthEnd(k+'-01'),revenue:[...cur.values()].reduce((s,v)=>s+v,0),yoy:comp(cur,py),mom:comp(cur,pm),currency:'TWD',source:`板塊成員加總（${cur.size} 檔）`}})}
  // 集保大戶：平均
  {const by=new Map();for(const c of loaded)for(const r of store.get(c.symbol).o){const e=by.get(r.date)||{a:0,an:0,b:0,bn:0};if(Number.isFinite(r.over400)){e.a+=r.over400;e.an++}if(Number.isFinite(r.over1000)){e.b+=r.over1000;e.bn++}by.set(r.date,e)}
   const withAny=loaded.filter(c=>store.get(c.symbol).o.length).length;if(typeof ownership==='object'){ownership.series??={};ownership.series[co.symbol]=[...by].sort().filter(([,e])=>e.an>=need(withAny)).map(([date,e])=>({date,over400:e.a/e.an,over1000:e.bn?e.b/e.bn:null}))}}
  // 法人：外資、投信每日買賣超股數加總（舊檔＋網頁已載入的近期資料）
  const flows={foreign:new Map(),trust:new Map()};
  for(const c of loaded){const rows={foreign:new Map(),trust:new Map()};for(const r of store.get(c.symbol).fl){const d=r[0].slice(0,4)+'-'+r[0].slice(4,6)+'-'+r[0].slice(6);rows.foreign.set(d,Number(r[1])||0);rows.trust.set(d,Number(r[2])||0)}
   for(const key of ['foreign','trust']){try{for(const x of window.companyFlow(c,key))if(x.value!==null)rows[key].set(x.date,x.value||0)}catch{}for(const [d,v] of rows[key])flows[key].set(d,(flows[key].get(d)||0)+v)}}
  // 本益比：成員每日本益比中位數
  const perDay=new Map();for(const c of loaded){const eps=[...(store.get(c.symbol).q.DilutedEPS||[])].filter(r=>Number.isFinite(r.value)).sort((a,b)=>a.date.localeCompare(b.date));if(eps.length<4)continue;const ttm=[];for(let i=3;i<eps.length;i++)ttm.push({date:eps[i].date,v:eps.slice(i-3,i+1).reduce((s,r)=>s+r.value,0)});
   let k=-1;for(const b of quoteFor(c)?.bars||[]){while(k+1<ttm.length&&ttm[k+1].date<=b.date)k++;if(k<0||!(ttm[k].v>0)||!(b.c>0)||(Date.parse(b.date)-Date.parse(ttm[k].date))/864e5>200)continue;const pe=b.c/ttm[k].v;if(pe>300)continue;if(!perDay.has(b.date))perDay.set(b.date,[]);perDay.get(b.date).push(pe)}}
  const idx=window.__ikSeries?.(g)?.bars||[],close=new Map(idx.map(b=>[b.date,b.c]));
  const pe=[...perDay].filter(([d,a])=>a.length>=3&&close.get(d)>0).sort().map(([date,a])=>{a.sort((x,y)=>x-y);const m=a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2,price=close.get(date);return {date,value:m,price,eps:price/m,basis:'daily'}});
  data.set(co.yahoo,{bars:idx.map(b=>({date:b.date,o:b.o,h:b.h,l:b.l,c:b.c,v:b.v,referencePrice:b.prev})),flows,pe});
  return co;
 }
 // ── 畫卡片（暫時把「分析中的公司與K線」指向板塊） ──
 function withCtx(co,state,fn){const s0=analysisState,c0=analysisCompany;window.analysisState=()=>state;window.analysisCompany=()=>co;try{return fn()}finally{window.analysisState=s0;window.analysisCompany=c0}}
 function paint(host){
  const g=chain.find(c=>c.id===host.dataset.ikModules),chart=host.closest('.industry-kline')?.querySelector('.trade-chart'),state=chart&&tradeChartStore.get(chart.dataset.tradeChart);if(!g||!state||!window.__ikStore)return;
  const members=window.__ikMembers(g);window.__ikEnsure(members);const loaded=members.filter(c=>window.__ikStore.has(c.symbol)).length;
  if(!firstSeen.has(g.id))firstSeen.set(g.id,Date.now());
  if(loaded<members.length&&Date.now()-firstSeen.get(g.id)<25000){const pct=Math.round(loaded/Math.max(1,members.length)*100),out=`<div class="ik-loading"><div class="ik-loading-bar"><i style="width:${pct}%"></i></div><p>正在讀取板塊最新資料 ${loaded}/${members.length}（財報、營收、法人、集保），讀完一次顯示</p></div>`;if(host.cachedHtml!==out){host.innerHTML=out;host.cachedHtml=out}clearTimeout(host.ikWait);host.ikWait=setTimeout(paintAll,25500-(Date.now()-firstSeen.get(g.id)));return}
  const co=build(g);patchRiver();patchInspect();patchFinance();patchLayout();
  let html='';
  try{html=ikSwapped(()=>withCtx(co,state,()=>{const ids=Object.keys(analysisDefinitions()).filter(id=>terminalModuleSupported(co,id)&&analysisLayout[id]&&analysisLayout[id]!=='hidden'),ordered=typeof orderedTerminalModules==='function'?orderedTerminalModules(ids):ids;
   terminalRenderedCards=[];const cards=ordered.map(id=>{const h=terminalModuleCard(co,id,'left');if(h){const m=/data-module-collapse="[^"]*"[^>]*>([^<]*)/.exec(h);terminalRenderedCards.push([id,(m?.[1]||analysisDefinitions()[id]?.label||id).trim()])}return h}).join('');
   return `<div class="terminal-left-data" data-analysis-zone="left">${cards}${typeof terminalDataSettingsMarkup==='function'?terminalDataSettingsMarkup(co):''}</div>`}))}catch(e){console.warn('industry modules',e);html='<p class="data-note">附圖暫時無法顯示。</p>'}
  let grid='';try{if(typeof financialMetricGrid==='function')grid=withCtx(co,state,()=>financialMetricGrid(co))}catch{}
  const pe=data.get(co.yahoo)?.pe?.at(-1);
  {const fh=document.querySelector(`[data-ik-finance-host="${CSS.escape(g.id)}"]`);if(fh){const fo=grid?`${grid}${pe?`<p class="data-note">板塊本益比（成員每日本益比中位數）${pe.value.toFixed(2)} 倍 · ${pe.date}</p>`:''}<p class="data-note ik-fin-how">計算方式：每季只取「有公布該季營收」的成員，營收、毛利、營業利益、淨利、資本支出等全部用同一批公司加總；毛利率、營益率、淨利率＝加總後的利潤 ÷ 加總後的營收；ROIC＝近四季營業利益×(1−稅率) ÷（股東權益＋有息負債−現金），同樣用加總值；月營收年增／月增只比較兩期都有資料的成員。EPS、預估本益比是「每股」指標，板塊沒有股數所以不提供；「待比較」是個股和同業比的標記，板塊不適用。</p>`:'<p class="data-note">板塊財報資料不足。</p>';if(fh.cachedHtml!==fo){fh.innerHTML=fo;fh.cachedHtml=fo}}}
  const progress=loaded<members.length?`<p class="ik-mod-progress">有 ${members.length-loaded} 檔成員資料讀取逾時，暫以 ${loaded} 檔計算</p>`:'';
  const out=progress+html;if(host.cachedHtml!==out){host.innerHTML=out;host.cachedHtml=out}
 }
 const firstSeen=new Map();
 let financeOpen=true;try{financeOpen=localStorage.getItem('atlas-ik-finance-open-v1')!=='0'}catch{}
 document.addEventListener('toggle',e=>{const d=e.target;if(d instanceof HTMLDetailsElement&&d.matches('[data-ik-finance-block]')){financeOpen=d.open;try{localStorage.setItem('atlas-ik-finance-open-v1',financeOpen?'1':'0')}catch{}}},true);
 let frame=0;const paintAll=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{for(const h of document.querySelectorAll('[data-ik-modules]'))paint(h)})};
 window.__ikSynthByYahoo=synthByYahoo;
 window.__ikSynthFor=el=>{const id=el.closest('.industry-kline')?.querySelector('[data-ik-modules]')?.dataset.ikModules,g=id&&chain.find(c=>c.id===id);return g?synthOf(g):null};
 window.industryFinanceMarkup=g=>`<details class="industry-finance-block" data-ik-finance-block${financeOpen?' open':''}><summary>板塊財務數據與估值<small>成員財報加總</small></summary><div class="ik-fin-host" data-ik-finance-host="${esc(g.id)}"><p class="data-note">讀取中…</p></div></details>`;
 window.industryModulesMarkup=g=>`<div class="broker-chip-pane ik-modules" data-ik-modules="${esc(g.id)}"></div>`;
 window.__ikOnLoad?.(paintAll);
 {const r0=renderTradeChart;renderTradeChart=function(id){r0(id);if(tradeChartElement(id)?.closest('.industry-kline'))paintAll()};
  const p0=renderPanel;renderPanel=function(...a){p0(...a);paintAll()};
  if(typeof refreshAnalysisWorkspace==='function'){const w0=refreshAnalysisWorkspace;refreshAnalysisWorkspace=function(...a){const r=w0(...a);paintAll();return r}}}
  // 釘選（固定量價）：和個股一樣，K 線固定在上方、往下捲看附圖
 let pinned=true;try{pinned=localStorage.getItem('atlas-ik-pinned-v1')!=='0'}catch{}
 const PIN='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3h8l-2 6 4 5H6l4-5-2-6Z"/><path d="M12 14v7"/></svg>';
 function placePins(){for(const box of document.querySelectorAll('.industry-kline')){box.classList.toggle('price-pinned',pinned);{const ph=box.querySelector('.ik-pane')?.offsetHeight||0;if(ph)box.style.setProperty('--ik-pane-h',ph+'px')}{let sc=box.parentElement;while(sc&&!/(auto|scroll)/.test(getComputedStyle(sc).overflowY))sc=sc.parentElement;const pt=sc?parseFloat(getComputedStyle(sc).paddingTop)||0:0;box.style.setProperty('--ik-stick',(-pt)+'px')}const head=box.querySelector('.trade-chart-head');if(!head)continue;let b=head.querySelector('[data-ik-pin]');if(!b){b=document.createElement('button');b.type='button';b.dataset.ikPin='';b.className='chart-pin-button';b.innerHTML=PIN;head.append(b)}b.setAttribute('aria-pressed',String(pinned));b.title=b.ariaLabel=pinned?'取消固定量價':'固定量價'}}
 document.addEventListener('click',e=>{if(!e.target.closest?.('[data-ik-pin]'))return;pinned=!pinned;try{localStorage.setItem('atlas-ik-pinned-v1',pinned?'1':'0')}catch{}placePins();for(const id of Object.keys(tradeChartStore||{}))if(String(tradeChartStore[id]?.viewportKey||'').startsWith('industry-'))try{renderTradeChart(id)}catch{}});
 {const r1=renderTradeChart;renderTradeChart=function(id){r1(id);if(tradeChartElement(id)?.closest('.industry-kline'))placePins()};const p1=renderPanel;renderPanel=function(...a){p1(...a);placePins()}}
  // 看單日：個股那些「附圖讀數跟著游標更新」的程式都只認 .stock-terminal 與分析中的公司；更新產業圖時暫時借用這兩者
 function patchInspect(){if(typeof updateInspection!=='function'||updateInspection.__ik)return;const b=updateInspection;updateInspection=function(g){const el=tradeChartElement(g.id),box=el?.closest('.industry-kline');if(!box)return b(g);const co=window.__ikSynthFor(el),state=tradeChartStore.get(g.id);if(!co||!state)return b(g);const had=box.classList.contains('stock-terminal');if(!had)box.classList.add('stock-terminal');try{return withCtx(co,state,()=>b(g))}finally{if(!had)box.classList.remove('stock-terminal')}};updateInspection.__ik=1}
 // 財務小圖（縮放、拖曳、看單期、跟隨K線）：重畫時一樣借用產業的K線與虛擬公司
 function ctxForPlot(plot){const box=plot?.closest?.('.industry-kline'),chart=box?.querySelector('.trade-chart'),state=chart&&tradeChartStore.get(chart.dataset.tradeChart),co=box&&window.__ikSynthFor(box.querySelector('.trade-chart')||box);return state&&co?{co,state}:null}
 function patchFinance(){for(const n of ['repaintFinancePlot','adjustFinanceWindow','showCompactPoint']){const b=window[n];if(typeof b!=='function'||b.__ik)continue;const w=function(el,...r){const c=ctxForPlot(el);return c?ikSwapped(()=>withCtx(c.co,c.state,()=>b(el,...r))):b(el,...r)};w.__ik=1;window[n]=w}}
 // 產業附圖有自己的「顯示哪些、什麼順序、收合」設定，和個股分開保存
 const IKL='atlas-ik-layout-v1',IKO='atlas-ik-module-order-v1';
 const ik={layout:null,order:[],collapsed:new Set(),addOpen:false,cards:[]};
 // 附圖的其他個人設定（財務圖跟隨K線、財務圖時間長度、籌碼線開關、本益比河流圖區間）也和個股分開記
 const PREF_KEYS={'atlas-finance-follow-v1':'atlas-ik-finance-follow-v1','atlas-finance-span-v1':'atlas-ik-finance-span-v1','atlas-paired-chips-v1':'atlas-ik-paired-chips-v1','atlas-pe-river-view-v1':'atlas-ik-pe-river-view-v1'};
 const ikPref=(k,parse,dflt)=>{try{const v=localStorage.getItem(PREF_KEYS[k]);return v===null?dflt:parse(v)}catch{return dflt}};
 const prefs={follow:ikPref('atlas-finance-follow-v1',v=>v==='1',typeof financeFollowPrice!=='undefined'?financeFollowPrice:false),span:ikPref('atlas-finance-span-v1',JSON.parse,null),paired:ikPref('atlas-paired-chips-v1',JSON.parse,null),river:ikPref('atlas-pe-river-view-v1',JSON.parse,undefined)};
 {const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(swapDepth&&this===localStorage&&PREF_KEYS[k])k=PREF_KEYS[k];return set.call(this,k,v)}}
 try{const l=JSON.parse(localStorage.getItem(IKL)||'null');if(l&&typeof l==='object')ik.layout=l;const o=JSON.parse(localStorage.getItem(IKO)||'null');if(o){ik.order=Array.isArray(o.order)?o.order:[];ik.collapsed=new Set(o.collapsed||[])}}catch{}
 function ikEnsureLayout(){if(ik.layout)return;ik.layout={};for(const id of Object.keys(analysisDefinitions()))ik.layout[id]=SUPPORTED.test(id)&&analysisLayout[id]&&analysisLayout[id]!=='hidden'?'below':'hidden';ik.order=terminalModuleOrder.filter(id=>SUPPORTED.test(id))}
 let swapDepth=0,swapSaved=null,refreshPending=false;
 function swapIn(){if(swapDepth++)return;ikEnsureLayout();swapSaved={l:analysisLayout,o:terminalModuleOrder,c:terminalCollapsedModules,a:terminalAddDataOpen,r:terminalRenderedCards,v:typeof terminalVisibleOrderIds!=='undefined'?terminalVisibleOrderIds:null};try{swapSaved.ff=financeFollowPrice;financeFollowPrice=prefs.follow}catch{}try{swapSaved.fs=financeSpanPrefs;financeSpanPrefs=prefs.span??={...financeSpanPrefs}}catch{}try{swapSaved.pc=pairedChipPrefs;pairedChipPrefs=prefs.paired??={...pairedChipPrefs}}catch{}try{swapSaved.pr=peRiverPref;if(prefs.river!==undefined)peRiverPref=prefs.river}catch{}analysisLayout=ik.layout;terminalModuleOrder=ik.order;terminalCollapsedModules=ik.collapsed;terminalAddDataOpen=ik.addOpen;terminalRenderedCards=ik.cards}
 function swapOut(){if(--swapDepth)return;ik.layout=analysisLayout;ik.order=terminalModuleOrder;ik.collapsed=terminalCollapsedModules;ik.addOpen=terminalAddDataOpen;ik.cards=terminalRenderedCards;try{prefs.follow=financeFollowPrice;financeFollowPrice=swapSaved.ff}catch{}try{prefs.span=financeSpanPrefs;financeSpanPrefs=swapSaved.fs}catch{}try{prefs.paired=pairedChipPrefs;pairedChipPrefs=swapSaved.pc}catch{}try{prefs.river=peRiverPref;peRiverPref=swapSaved.pr}catch{}const v=swapSaved;analysisLayout=v.l;terminalModuleOrder=v.o;terminalCollapsedModules=v.c;terminalAddDataOpen=v.a;terminalRenderedCards=v.r;if(typeof terminalVisibleOrderIds!=='undefined')terminalVisibleOrderIds=v.v;swapSaved=null;if(refreshPending){refreshPending=false;for(const h of document.querySelectorAll('[data-ik-modules]'))h.cachedHtml=null;paintAll()}}
 function ikSwapped(fn){swapIn();try{return fn()}finally{swapOut()}}
 function patchLayout(){if(window.__ikLayoutPatched)return;window.__ikLayoutPatched=1;
  const sv=analysisSave;analysisSave=function(...a){if(swapDepth){try{localStorage.setItem(IKL,JSON.stringify(analysisLayout))}catch{}return}return sv.apply(this,a)};
  const sm=saveModuleArrangement;saveModuleArrangement=function(...a){if(swapDepth){try{localStorage.setItem(IKO,JSON.stringify({order:terminalModuleOrder,collapsed:[...terminalCollapsedModules]}))}catch{}return}return sm.apply(this,a)};
  const rf=refreshAnalysisWorkspace;refreshAnalysisWorkspace=function(...a){if(swapDepth){refreshPending=true;return}return rf.apply(this,a)};
  // 在產業附圖裡的勾選、拖曳、收合：事件處理期間換成產業自己的設定
  const inIk=t=>t?.closest?.('.industry-kline .ik-modules');
  for(const type of ['click','change','toggle','pointerup','pointercancel'])window.addEventListener(type,e=>{let hit=inIk(e.target);if(type.startsWith('pointer')){try{hit=terminalOrderDrag&&inIk(terminalOrderDrag.settings)}catch{hit=null}}if(!hit)return;swapIn();setTimeout(swapOut,0)},true);
  window.addEventListener('toggle',e=>{if(e.target?.matches?.('.industry-kline .terminal-add-data'))ik.addOpen=e.target.open},true);
 }
 function patchRiver(){if(typeof peRiverSvg!=='function'||peRiverSvg.__ik)return;const b=peRiverSvg;peRiverSvg=function(co,d,c){if(!co?.synthetic)return b(co,d,c);const f=peRiverForceH;peRiverForceH=250;try{return b(co,d,c)}finally{peRiverForceH=f}};peRiverSvg.__ik=1}
 wrap('companyForSymbol',base=>function(sym,...r){return synthByYahoo(sym)||base(sym,...r)});
 const st=document.createElement('style');st.textContent=`.ik-modules{margin-top:6px}
.industry-kline .pe-band-tag{font-size:9.5px!important;line-height:1!important}
.industry-kline .ik-modules{max-height:min(78svh,900px);overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-gutter:stable;padding-right:2px;border-top:1px solid var(--edge);margin-top:4px;-webkit-overflow-scrolling:touch;touch-action:pan-y}
.industry-kline.price-pinned .ik-frame{display:flex;flex-direction:column;height:calc(100svh - 70px);min-height:520px}.industry-kline.price-pinned .ik-frame>.ik-pane{flex:none}.industry-kline.price-pinned .ik-frame>.ik-modules{flex:1 1 0;min-height:0;max-height:none}
.industry-finance-block{margin-top:8px;border:1px solid var(--edge);border-radius:8px;padding:6px 8px;background:var(--card)}.industry-finance-block>summary{cursor:pointer;font-weight:800;font-size:14.5px}.industry-finance-block>summary small{font-weight:400;font-size:11px;color:var(--sub);margin-left:6px}.industry-finance-block .finance-peer-position,.industry-finance-block .finance-peer-legend,.industry-finance-block .valuation-metrics>div:nth-child(2){display:none!important}
.ik-fin-how{font-size:11.5px;line-height:1.55;color:var(--sub)}
.industry-kline>summary.ik-sum{display:flex!important;flex-wrap:wrap;align-items:baseline;gap:2px 8px;padding:6px 2px!important}
.ik-sum-t{font-weight:800;font-size:15px}.ik-sum-q{display:inline-flex;align-items:baseline;gap:6px}.ik-sum-q strong{font-size:17px;font-variant-numeric:tabular-nums}.ik-sum-q b{font-size:13.5px}.ik-sum-q small{font-size:11.5px;color:var(--sub)}
.industry-kline>summary .ik-sum-n{flex-basis:100%;font-size:11px!important;color:var(--sub);margin:0!important;font-weight:400}
.industry-kline [data-open-finance-overlay]{display:none}
.industry-ranking .industry-kline,.industry-ranking .industry-finance-block,.industry-ranking .industry-news-block{color:var(--text,#1c2d39)!important}
.industry-ranking .industry-kline>summary,.industry-ranking .industry-finance-block>summary,.industry-ranking .industry-news-block>summary,.industry-kline .terminal-module-heading,.industry-kline .terminal-module-heading b,.industry-kline [data-module-collapse]{color:var(--text,#1c2d39)!important;opacity:1!important}
.industry-ranking .industry-kline>summary small,.industry-ranking .industry-finance-block>summary small,.industry-kline .data-note,.industry-finance-block .data-note{color:var(--sub,#5b6b76)!important}
.ik-loading{min-height:520px;padding:14px 4px}.ik-loading p{font-size:12.5px;color:var(--sub);margin:8px 0}.ik-loading-bar{height:5px;border-radius:3px;background:var(--soft,rgba(120,140,150,.18));overflow:hidden}.ik-loading-bar i{display:block;height:100%;background:var(--accent);transition:width .25s}
.broker-charts-scroll,.stock-terminal .broker-charts-scroll,.stock-terminal.expanded .broker-charts-scroll{scrollbar-width:thin!important}
.industry-ranking:has(.industry-kline.price-pinned){overflow:clip;overflow-clip-margin:0}
.industry-kline.price-pinned .ik-pane{position:relative;padding-top:4px;z-index:6;background:var(--card,#eef1f3);border-bottom:1px solid var(--edge,rgba(120,140,150,.3));padding-bottom:5px;box-shadow:0 6px 10px -8px rgba(0,0,0,.35)}
.industry-kline.price-pinned .trade-chart-help{display:none}
.industry-kline.price-pinned .market-chart{height:clamp(180px,27svh,320px)!important;min-height:180px!important;max-height:320px!important}
.industry-kline.price-pinned .volume-chart{height:clamp(44px,6svh,64px)!important;min-height:44px!important;max-height:64px!important}
@media(max-width:600px),(min-width:601px) and (max-width:1100px) and (orientation:portrait) and (pointer:coarse){.industry-kline.price-pinned .market-chart{height:clamp(168px,26svh,250px)!important;min-height:168px!important;max-height:250px!important}.industry-kline.price-pinned .volume-chart{height:clamp(40px,5.5svh,54px)!important;min-height:40px!important}}
.industry-kline .trade-chart-head{padding-right:32px}.industry-kline [data-ik-pin]{position:absolute;right:2px;top:2px;width:28px;height:28px;min-height:28px;margin:0;padding:5px;border:1px solid var(--edge);border-radius:5px;background:transparent;color:var(--sub);touch-action:manipulation}.industry-kline [data-ik-pin][aria-pressed=true]{color:var(--accent);background:var(--soft);border-color:var(--accent)}.industry-kline [data-ik-pin] svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2}
.industry-kline .trade-chart-head{position:relative}
.ik-finance{margin-top:8px;border-top:1px solid var(--edge,rgba(120,140,150,.3));padding-top:6px}.ik-finance>summary{cursor:pointer;font-weight:800;font-size:13.5px}.ik-finance>summary small{font-weight:400;font-size:11px;color:var(--muted,#6b7a85);margin-left:6px}.ik-mod-progress{font-size:11.5px;color:var(--muted,#6b7a85);margin:4px 0}`;document.head.append(st);
})();
