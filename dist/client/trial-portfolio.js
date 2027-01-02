/* 「試驗」分頁：照焦點規則 A 自動模擬的帳戶（scripts/trial-portfolio.mjs 每天收盤後更新 data/trial/portfolio.json，只給會員）。
   列出：持有中的股票（買進價、持有天數、停損價、移動停利線、60 日線、現價提醒）、明天開盤要買的、等大盤的、最近賣出的。 */
(()=>{
 if(!personalTabs.includes('trial')){personalTabs.push('trial');personalTabNames.trial='試驗'}
 if(!personalTabOrder.includes('trial')){const i=personalTabOrder.indexOf('focus');personalTabOrder.splice(i<0?personalTabOrder.length:i+1,0,'trial')}
 // 兩個模擬帳戶：A＝焦點規則、10 檔；B＝熱門題材＋中長期線型、3 檔（scripts/trial-portfolio-b.mjs）
 const ACC={A:{file:'portfolio.json',slots:10,stop:0.07,first:'12/22（二）'},B:{file:'portfolio-b.json',slots:3,stop:0.12,first:'12/28（一）'}};
 let acct='A';try{if(localStorage.getItem('atlas-trial-acct')==='B')acct='B'}catch{}
 const all={A:null,B:null};let tp=null,tpLoaded=false;const isB=()=>acct==='B',cfg=()=>ACC[acct];
 const pickAcct=k=>{if(!ACC[k]||k===acct)return;acct=k;tp=all[k];try{localStorage.setItem('atlas-trial-acct',k)}catch{}if(momentumMode==='trial')renderMomentumBoard({userAction:true});refreshOfficial()};
 const switcher=()=>`<span class="tp-acct" role="group" aria-label="試驗帳戶"><button type="button" data-tp-acct="A" class="${isB()?'':'on'}">A 焦點 10 檔</button><button type="button" data-tp-acct="B" class="${isB()?'on':''}">B 題材趨勢 3 檔</button></span>`;
 document.addEventListener('click',e=>{const b=e.target.closest?.('[data-tp-acct]');if(!b)return;e.preventDefault();e.stopPropagation();pickAcct(b.dataset.tpAcct)},true);
 const loadOne=k=>fetch('/data/trial/'+ACC[k].file+'?'+Math.floor(Date.now()/3e5),{credentials:'include',cache:'no-cache'}).then(r=>r.ok?r.json():null).then(d=>{all[k]=d&&!d.locked&&d.asOf?d:null}).catch(()=>{});
 const load=()=>Promise.all([loadOne('A'),loadOne('B')]).then(()=>{tpLoaded=true;tp=all[acct];if(momentumMode==='trial')renderMomentumBoard({userAction:true})});
 load();setInterval(()=>{if(!document.hidden)load()},600000);
 // 從通知點進來（網址 #trial）就直接打開試驗分頁
 const openFromHash=()=>{if(location.hash==='#trial'&&typeof momentumMode!=='undefined'&&momentumMode!=='trial'){const b=document.querySelector('[data-momentum-mode="trial"]');if(b)b.click();else setTimeout(openFromHash,800)}};
 addEventListener('hashchange',openFromHash);setTimeout(openFromHash,1500);
 const fmt=v=>Number.isFinite(v)?(Math.abs(v)>=1000?Math.round(v).toLocaleString():(+v.toFixed(2)).toString()):'—';
 const pct=v=>Number.isFinite(v)?`${v>=0?'+':''}${(v*100).toFixed(1)}%`:'—';
 const md=d=>d?d.slice(5).replace('-','/'):'';
 const PRI=['高','中','低'];
 function livePrice(sym){try{const co=companyForSymbol(sym),q=co?quoteFor(co):null;const p=Number(q?.price);if(Number.isFinite(p)&&p>0)return p;const b=q?.bars?.at(-1);return Number.isFinite(b?.c)?b.c:null}catch{return null}}
 // 今天（資料日之後）的日線：開盤後才有；盤中用即時報價，收盤後是今天的收盤
 // 開盤價以證交所／櫃買官方（MIS）為準：排行榜的即時資料可能延遲，開盤價、昨收另外直接向官方抓（每 10 秒）
 const off={};let offAt=0,offBusy=false;
 async function refreshOfficial(){if(!tp||offBusy||document.hidden)return;const n=twNow();if(n.mins<9*60||n.mins>13*60+40||tp.asOf>=n.date)return;
  const syms=[...new Set([...(tp.orders||[]).map(o=>o.symbol),...(tp.holdings||[]).map(h=>h.symbol)])];if(!syms.length)return;offBusy=true;
  try{let changed=false;for(let i=0;i<syms.length;i+=24){const r=await fetch('/api/limit-quotes?symbols='+encodeURIComponent(syms.slice(i,i+24).join(',')),{cache:'no-store'});if(!r.ok)continue;const d=await r.json();
    for(const [k,v]of Object.entries(d.rows||{})){if(v.sessionDate!==n.date||v.preopen)continue;const o=Number(v.officialOpen??v.sessionOpen),c=Number(v.officialPrice??v.price),ref=Number(v.referencePrice);const nv={date:v.sessionDate,o:o>0?o:null,c:c>0?c:null,h:Number(v.officialHigh)||null,l:Number(v.officialLow)||null,ref:ref>0?ref:null,official:true};const old=off[k];if(!old||old.o!==nv.o||old.c!==nv.c)changed=true;off[k]=nv}}
   offAt=Date.now();if(changed&&momentumMode==='trial')renderMomentumBoard({userAction:true})}catch{}finally{offBusy=false}}
 setInterval(refreshOfficial,10000);setTimeout(refreshOfficial,1500);
 function todayBar(sym){try{const x=off[sym];if(x&&x.date>tp.asOf&&x.o>0)return {...x,c:x.c??livePrice(sym)};const co=companyForSymbol(sym),bars=co?quoteFor(co)?.bars:null;const b=(bars||[]).filter(x=>String(x.date).slice(0,10)>tp.asOf).at(-1);return b&&Number.isFinite(b.o)&&b.o>0?b:null}catch{return null}}
 const twNow=()=>{const t=new Date(Date.now()+8*36e5);return {date:t.toISOString().slice(0,10),mins:t.getUTCHours()*60+t.getUTCMinutes()}};
 const closedToday=b=>{const n=twNow();return b&&String(b.date).slice(0,10)<n.date||n.mins>=13*60+31};
 // 照回測的順序模擬今天開盤：依名次往下，開高超過 3% 的跳過、由後面遞補，額滿為止
 function liveFills(){const res=new Map();let filled=0;const slots=tp.free??Math.max(0,cfg().slots-tp.holdings.length);
  for(const o of tp.orders||[]){const b=todayBar(o.symbol);if(!b){res.set(o.symbol,{st:'pending'});continue}
   const gap=b.o/(b.ref>0?b.ref:o.prevClose)-1;if(gap>0.03){res.set(o.symbol,{st:'skip',open:b.o,gap});continue}
   if(filled<slots){filled++;res.set(o.symbol,{st:'bought',open:b.o,gap,bar:b,n:filled})}else res.set(o.symbol,{st:'spare',open:b.o,gap})}
  return res}
 // 畫面上的列：持有 → 明天要買 → 等大盤 → 最近賣出（同一檔只出現一次）
 function entries(){
  if(!tp)return [];const out=[],seen=new Set(),add=(sym,kind,data)=>{if(seen.has(sym))return;seen.add(sym);out.push({sym,kind,data})};
  for(const h of [...tp.holdings].sort((a,b)=>a.entryDate<b.entryDate?-1:1))add(h.symbol,'hold',h);
  const fl=liveFills(),os=(tp.orders||[]).map((o,i)=>({o:{...o,_i:i},f:fl.get(o.symbol)}));
  for(const x of os)if(x.f?.st==='bought')add(x.o.symbol,'buy',x.o);
  for(const x of os)if((!x.f||x.f.st==='pending')&&(!isB()||x.o._i<(tp.free??0)+8))add(x.o.symbol,'order',x.o);
  for(const x of os)if(x.f&&(x.f.st==='skip'||x.f.st==='spare')&&(!isB()||x.o._i<(tp.free??0)+8))add(x.o.symbol,'miss',x.o);
  for(const s of tp.waiting||[])add(s,'wait',null);
  for(const c of [...(tp.closed||[])].reverse().slice(0,10))add(c.symbol,'closed',c);
  return out;
 }
 const prevSort=sortRankingRows;
 sortRankingRows=function(rows,scope,defaultSort){
  if(scope!=='momentum-trial')return prevSort(rows,scope,defaultSort);
  const list=entries(),order=new Map(list.map((x,i)=>[x.sym,i]));let n=0;for(const r of rows)if(order.has(r.co?.yahoo))rows[n++]=r;rows.length=n;
  rows.sort((a,b)=>order.get(a.co.yahoo)-order.get(b.co.yahoo));return rows;
 };
 function fullWidth(h,wrap){const w=Math.max(200,wrap.clientWidth-2)+'px',set=(el,css)=>{for(const [k,v] of Object.entries(css))if(el.style.getPropertyValue(k)!==v)el.style.setProperty(k,v,'important')};
  set(h,{display:'block',width:w,'max-width':w,'min-width':w,height:'auto','max-height':'none','min-height':'0',position:'sticky',left:'0'});
  const td=h.firstElementChild;if(td)set(td,{display:'block',width:w,'max-width':w,'min-width':w,height:'auto','max-height':'none',overflow:'visible','white-space':'normal'})}
 const COLORS=['#4a8fe0','#e5484d','#2fb67c','#d9a441','#9b6ce0','#20b5c4','#e07a3f','#d65fa8','#7aa83b','#5b6ee0','#c9b037','#3fa6e0'];
 const nameOf=sym=>{try{return companyForSymbol(sym)?.name||sym.split('.')[0]}catch{return sym.split('.')[0]}};
 // 當下持倉：已入帳持股＋今天開盤買進（尚未入帳，照回測每檔 = 前一天淨值的 1/10）＋現金，用現價算市值
 function positions(){const FEE=0.001425,nav=(tp.nav||[]).at(-1)?.nav??tp.capital;let cash=tp.cash;const out=[];
  for(const h0 of tp.holdings){const h=exAdj(h0),p=todayBar(h.symbol)?.c??livePrice(h.symbol)??h.lastClose??h.entry;out.push({sym:h.symbol,v:h.shares*p,cost:h.cost,ret:p/h.entry-1})}
  if(tp.asOf<twNow().date){const fl=liveFills();for(const o of tp.orders||[]){const f=fl.get(o.symbol);if(f?.st!=='bought')continue;const amt=Math.min(nav/cfg().slots,cash/(1+FEE));if(amt<=0)continue;cash-=amt*(1+FEE);const p=f.bar?.c??livePrice(o.symbol)??f.open;out.push({sym:o.symbol,v:amt/f.open*p,cost:amt,ret:p/f.open-1,today:true})}}
  out.sort((a,b)=>b.v-a.v);return {list:out,cash:Math.max(0,cash)}}
 // 目前總報酬＝（持股現價市值＋現金）÷ 起始資金 − 1；已扣買賣手續費與稅（未賣出的還沒扣賣出成本）
 function totalNow(){const {list,cash}=positions(),total=list.reduce((s,x)=>s+x.v,0)+cash,gain=total-tp.capital,held=list.reduce((s,x)=>s+x.v,0),paid=list.reduce((s,x)=>s+(x.cost??x.v)*1.001425,0);
  // 已實現＝現金＋持股買進成本（含手續費）− 起始資金，等於每筆賣出損益加總；未實現＝持股現值 − 買進成本（含手續費）
  return {total,gain,ret:gain/tp.capital,held,cash,open:held-paid,done:cash+paid-tp.capital}}
 const wan=v=>Math.round(v).toLocaleString()+' 元',closedPnl=c=>Number.isFinite(c.cost)?c.ret*c.cost*1.001425:null;
 const money=v=>`${v>0?'+':v<0?'−':''}${Math.abs(Math.round(v)).toLocaleString()} 元`,tone=v=>Math.round(v)>0?'tp-up':Math.round(v)<0?'tp-down':'';
 function totalBox(tx){const t=totalNow(),n=twNow(),live=tp.asOf<n.date&&n.mins>=540&&[...tp.holdings,...(tp.orders||[])].some(h=>todayBar(h.symbol)&&String(todayBar(h.symbol).date).slice(0,10)===n.date);
  return `<span class="tp-total"><span class="tp-total-k">目前總報酬</span><b class="tp-total-v ${tone(t.gain)}">${pct(t.ret)}</b><span class="tp-total-m ${tone(t.gain)}">${money(t.gain)}</span><span class="tp-cells"><span><em>持倉金額</em><b>${wan(t.held)}</b><small>佔 ${(t.held/t.total*100).toFixed(0)}% · 現金 ${wan(t.cash)}</small></span><span><em>已實現損益</em><b class="${tone(t.done)}">${money(t.done)}</b><small>已賣出 ${tp.closed.length} 筆，含手續費與稅</small></span><span><em>未實現損益</em><b class="${tone(t.open)}">${money(t.open)}</b><small>持有中，已扣買進手續費</small></span></span><span class="tp-total-d">總資產 ${Math.round(t.total).toLocaleString()} 元（起始 ${tp.capital.toLocaleString()}）· ${live?'用現價計算':`用 ${md(tp.asOf)} 收盤價計算`}${tx!=null?` · 同期加權 ${pct(tx)}（到 ${md(tp.asOf)} 收盤）`:''}</span></span>`}
 function pie(){const {list,cash}=positions(),total=list.reduce((s,x)=>s+x.v,0)+cash;if(!(total>0))return '';
  const R=46,r=28,cx=52,cy=52;let a=-Math.PI/2,paths='';const seg=(v,col,title)=>{const f=v/total;if(f<=0)return;if(f>=0.9999){paths+=`<circle cx="${cx}" cy="${cy}" r="${(R+r)/2}" fill="none" stroke="${col}" stroke-width="${R-r}"><title>${title}</title></circle>`;return}
   const b=a+f*2*Math.PI,lg=f>0.5?1:0,P=(rad,t)=>`${(cx+rad*Math.cos(t)).toFixed(2)} ${(cy+rad*Math.sin(t)).toFixed(2)}`;paths+=`<path d="M${P(R,a)}A${R} ${R} 0 ${lg} 1 ${P(R,b)}L${P(r,b)}A${r} ${r} 0 ${lg} 0 ${P(r,a)}Z" fill="${col}" stroke="var(--panel,#0f1620)" stroke-width="1"><title>${title}</title></path>`;a=b};
  list.forEach((x,i)=>seg(x.v,COLORS[i%COLORS.length],nameOf(x.sym)));seg(cash,'#6b7686','現金');
  const inv=1-cash/total,anyToday=list.some(x=>x.today),row=(col,name,tag,share,ret,v)=>`<span class="tp-lg"><i style="background:${col}"></i><span class="tp-lg-n">${name}${tag?'<em class="tp-tag">今買</em>':''}</span><span class="tp-lg-m">${Math.round(v).toLocaleString()}</span><span class="tp-lg-s">${share}</span><span class="tp-lg-r ${ret==null?'':ret>=0?'tp-up':'tp-down'}">${ret==null?'':pct(ret)}</span></span>`;
  const legend=list.map((x,i)=>row(COLORS[i%COLORS.length],nameOf(x.sym),x.today,(x.v/total*100).toFixed(1)+'%',x.ret,x.v)).join('')+row('#6b7686','現金',false,(cash/total*100).toFixed(1)+'%',null,cash);
  return `<div class="tp-pie"><svg viewBox="0 0 104 104" width="104" height="104">${paths}<text x="52" y="49" text-anchor="middle" class="tp-pie-t">持股</text><text x="52" y="63" text-anchor="middle" class="tp-pie-n">${(inv*100).toFixed(0)}%</text></svg><div class="tp-legend"><b>當下持倉</b><span class="tp-lg-help">金額（元）＝現價市值；占比＝占總資產；紅綠％＝未實現損益（現價相對買進價，未扣手續費與稅）${anyToday?'；「今買」＝今天開盤買進，收盤後入帳':''}</span><div class="tp-lg-grid">${legend}</div></div></div>`}
 function summary(){
  const nav=tp.nav||[],first=nav[0],last=nav.at(-1),ret=first&&last?last.nav/first.nav-1:0,tx=first?.taiex&&last?.taiex?last.taiex/first.taiex-1:null;
  if(isB())return summaryB(last,ret,tx);
  const m=tp.market,mk=m?(m.above?`大盤：${md(m.date)} 收盤加權 ${fmt(m.close)} 在 20 日線（${fmt(m.ma20)}）上，可以買新股`:`大盤：${md(m.date)} 收盤加權 ${fmt(m.close)} 在 20 日線（${fmt(m.ma20)}）下，明天不買新股；已持有的照停損停利處理`):'';
  return switcher()+`<b>試驗帳戶・規則 A</b>　${md(tp.start)} 起 · 資料到 ${md(tp.asOf)} 收盤${totalBox(tx)}<span class="tp-line">持有 ${tp.holdings.length}／10 檔 · 已賣出 ${tp.closed.length} 筆</span>${mk?`<span class="tp-line ${m.above?'':'off'}">${mk}</span>`:''}${pie()}<span class="tp-line dim tp-rule"><b>持股</b>：最多 10 檔，每檔約 1/10 資金；大盤收盤在 20 日線上才買新股。</span><span class="tp-line dim tp-rule"><b>選股</b>：技術排名前 50、升上該層級 10 天內，籌碼前 200 名或主力近 5 日買超，收盤在 60 日線上，不超過前 20 日高點 15%，20 日均成交額 3,000 萬以上。依技術名次隔天開盤買，開高超過 3% 不追。</span><span class="tp-line dim tp-rule"><b>賣出</b>：收盤跌破買進價 7%；賺過 10% 後，收盤跌破前 10 天最低價；或收盤跌破 60 日線。</span>`;
 }
 function summaryB(last,ret,tx){
  const m=tp.market,mk=m?(m.above?`大盤：${md(m.date)} 0050 收盤 ${fmt(m.close)} 在 60 日線（${fmt(m.ma60)}）上，可以買新股`:`大盤：${md(m.date)} 0050 收盤 ${fmt(m.close)} 在 60 日線（${fmt(m.ma60)}）下，先抱現金、不買新股；已持有的照停損處理`):'';
  const hot=(tp.hot||[]).map((h,i)=>`${i+1}. ${h.name} ${pct(h.r60)}`).join('　');
  return switcher()+`<b>試驗帳戶・規則 B（熱門題材＋長線趨勢）</b>　${md(tp.start)} 起 · 資料到 ${md(tp.asOf)} 收盤${totalBox(tx)}<span class="tp-line">持有 ${tp.holdings.length}／${cfg().slots} 檔 · 已賣出 ${tp.closed.length} 筆</span>${mk?`<span class="tp-line ${m.above?'':'off'}">${mk}</span>`:''}${hot?`<span class="tp-line">近 60 日最熱題材：${hot}</span>`:''}${pie()}<span class="tp-line dim">選股：最熱 5 個題材裡，收盤＞60 日線＞120 日線、近 60 天至少 85% 站在 60 日線上、離 20 日線 10% 內，依近 120 日漲幅買最強的 3 檔，每檔約 1/3 資金。賣出：收盤跌 12% 或跌破 60 日線。約 17:30 自動更新。</span>`;
 }
 const HEAD={buy:n=>`<b class="tp-h-buy">✅ 今天開盤已買進</b>　${n} 檔（依名次、開高 3% 以上不追；收盤後約 17:30 正式入帳）`,miss:n=>`<b class="tp-h-miss">⏭ 今天沒買</b>　${n} 檔（開高超過 3% 不追，或名額已滿沒用到）`,hold:n=>`<b>持有中</b>　${n} 檔`,order:n=>{const f=tp.free??0,any=(tp.orders||[]).some(o=>todayBar(o.symbol));return any?`<b>今天開盤買進結果</b>　預定 ${f} 檔，依名次買、開高 3% 以上不追就往下遞補（收盤後約 17:30 正式入帳）`:`<b>下個交易日開盤依序買進</b>　預定 ${f} 檔，其餘 ${Math.max(0,n-f)} 檔是候補：前面的開盤比前一天收盤高超過 3% 就不買，改由下一檔遞補，額滿為止`},wait:n=>`<b>符合但等大盤</b>　${n} 檔（${isB()?'0050 站回 60 日線':'大盤站回 20 日線'}前不買）`,closed:n=>`<b>最近賣出</b>　${n} 筆 · 已實現損益合計 <b class="${tone(totalNow().done)}">${money(totalNow().done)}</b>（全部 ${tp.closed.length} 筆）`};
 // B：今天若是除權息日，買進價、停損、60 日線依官方參考價同比例調整（A 不調整，維持原規則）
 function exAdj(h){if(!isB())return h;const b=todayBar(h.symbol),k=b?.ref>0&&h.lastClose>0?b.ref/h.lastClose:1;if(!(k>0.2&&k<1.2)||Math.abs(k-1)<=0.0005)return h;return {...h,entry:h.entry*k,shares:h.shares/k,lastClose:h.lastClose*k,stopPrice:h.stopPrice*k,ma60:Number.isFinite(h.ma60)?h.ma60*k:h.ma60,adjusted:true}}
 // B 的「為什麼買」：題材熱度、近 120 日漲幅排名、支撐、離 20 日線、大盤
 function whyBuy(theme,b,wait){if(!b)return '';return `<br><span class="tp-buywhy"><b>${wait?'為什麼選它':'為什麼買'}</b>：題材「${theme}」當時第 ${b.hk} 熱（成員近 60 日漲幅中位數 ${pct(b.h60)}）；近 120 日漲 ${pct(b.r120)}，${b.nc} 檔合格股中第 ${b.rk}；近 60 天有 ${Math.round(b.ab*100)}% 站在 60 日線上；離 20 日線 ${pct(b.ext)}${wait?'':`；大盤 0050 收 ${fmt(b.mc)}，在 60 日線 ${fmt(b.mm)} 上`}</span>`}
 function why(e){
  const d=e.kind==='hold'?exAdj(e.data):e.data;
  if(e.kind==='hold'){
   const tb=todayBar(e.sym),done=tb&&closedToday(tb),days=d.days+(tb?1:0);
   const now=tb?.c??livePrice(e.sym),parts=[`買進 ${md(d.entryDate)} 開盤 <b>${fmt(d.entry)}</b> · 持有第 <b>${days}</b> 天${tb?'（含今天）':`（到 ${md(tp.asOf)}）`} · ${md(tp.asOf)} 收盤 ${fmt(d.lastClose)}（${pct(d.ret)}）`];
   const val=d.shares*(Number.isFinite(now)?now:d.lastClose),pnl=val-d.cost*1.001425;parts.push(`<b>持倉金額</b> <b>${wan(val)}</b>（買進 ${wan(d.cost)}）· 未實現 <b class="${tone(pnl)}">${money(pnl)}</b>`);
   if(d.pendingSell)parts.push(`<b class="tp-warn">⚠ ${md(d.pendingSince)} 已觸發賣出（${d.pendingSell}），但收盤鎖跌停賣不掉：下個交易日開盤賣，開盤仍鎖跌停就再等</b>`);
   if(isB()){parts[0]+=`${d.theme?` · 題材：${d.theme}`:''}${d.adjusted?' · 買進價已還原除權息':''}`}
   parts.push(`<b class="tp-stop">停損</b>：收盤 ≤ <b>${fmt(d.stopPrice)}</b> 就賣`);
   if(!isB())parts.push(d.trailOn?`<b class="tp-trail">移動停利已啟動</b>：收盤 &lt; <b>${fmt(d.trailLine)}</b>（前 10 天最低價）就賣`:`<b>移動停利未啟動</b>：收盤 ≥ ${fmt(d.trigPrice)}（+10%）後啟動`);
   if(Number.isFinite(d.ma60))parts.push(`60 日線 ${fmt(d.ma60)}：收盤跌破就賣`);
   const warn=[],tag=done?'今天收盤':'現價',act=done?'照規則用今天收盤價賣出（約 17:30 正式入帳）':'收盤仍在線下就賣';
   // 移動停利：今天收盤若讓獲利首次 ≥ 10%，今天起就算啟動（出場線用前 10 天最低價，正式數字 17:30 更新）
   const trailOn=!isB()&&(d.trailOn||(done&&Number.isFinite(now)&&now>=d.trigPrice));
   if(Number.isFinite(now)){if(now<=d.stopPrice)warn.push(`${tag} ${fmt(now)} ≤ 停損 ${fmt(d.stopPrice)}，${done?act:'收盤仍 ≤ 就賣'}`);else if(trailOn&&Number.isFinite(d.trailLine)&&now<d.trailLine)warn.push(`${tag} ${fmt(now)} 低於移動停利線 ${fmt(d.trailLine)}，${act}`);else if(Number.isFinite(d.ma60)&&now<d.ma60)warn.push(`${tag} ${fmt(now)} 在 60 日線 ${fmt(d.ma60)} 下，${act}`)}
   if(isB()&&d.buy)parts[0]+=whyBuy(d.theme,d.buy);
   return parts.join('<br>')+(warn.length?`<br><b class="tp-warn">提醒</b>：${warn.join('；')}`:Number.isFinite(now)?`<br><span class="tp-ok">現價 ${fmt(now)}，離停損 ${pct(now/d.stopPrice-1)}</span>`:'');
  }
  if(e.kind==='order'||e.kind==='buy'||e.kind==='miss'){
   const f=e.live||{st:'pending'},role=d._i<(tp.free??0)?`預定第 ${d._i+1} 檔`:`候補第 ${d._i-(tp.free??0)+1} 檔`,base=isB()?`${role} · 題材：${d.theme} · ${md(d.signalDate)} 收盤 ${fmt(d.prevClose)}（60 日線 ${fmt(d.ma60)}）${d.buy?whyBuy(d.theme,d.buy):` · 近 120 日 ${pct(d.r120)}`}`:`${role} · 優先度 ${PRI[d.tier]||'低'}（技術第 ${d.rank} 名）· ${md(d.signalDate)} 收盤 ${fmt(d.prevClose)}`;
   if(f.st==='bought'){const b=f.bar,stop=f.open*(1-cfg().stop),c=b.c,done=closedToday(b);let s=`<b class="tp-trail">✅ 開盤 ${fmt(f.open)} 買進</b>（${f.gap>=0?'+':''}${(f.gap*100).toFixed(1)}%）· 停損 ${fmt(stop)}${isB()?' · 明天起收盤跌破 60 日線也賣':` · 收盤 ≥ ${fmt(f.open*1.1)} 啟動移動停利`}`;
    if(Number.isFinite(c)){s+=`<br>${done?'今天收盤':'現價'} ${fmt(c)}（${pct(c/f.open-1)}）`;if(c<=stop&&isB())s+=' · <b class="tp-warn">已低於停損價；買進當天不賣，明天收盤仍在線下就賣</b>';else if(c<=stop)s+=done?` · <b class="tp-warn">收盤已跌破停損，照規則用收盤價賣出</b>`:` · <b class="tp-warn">已到停損價，收盤仍 ≤ ${fmt(stop)} 就賣</b>`}
    return base+'<br>'+s}
   if(f.st==='skip')return base+`<br><b class="tp-stop">⏭ 開盤 ${fmt(f.open)}，比前一天收盤高 ${(f.gap*100).toFixed(1)}%，不追</b>`;
   if(f.st==='spare')return base+`<br>今天名額已補滿，這檔沒用到（開盤 ${fmt(f.open)}）`;
   return base+`<br>開盤 ≤ <b>${fmt(d.maxOpen)}</b> 才買，高過就不追；買進後停損＝實際開盤價 × ${(1-cfg().stop).toFixed(2)}`;
  }
  if(e.kind==='wait')return isB()?'題材與線型都符合，等 0050 收盤站回 60 日線才買'+(x=>x?whyBuy(x.theme,x.buy,true):'')(tp.waitingInfo?.[e.sym]):'條件都符合，等加權收盤站回 20 日線才買';
  if(e.kind==='closed')return `${md(d.entryDate)} 買 ${fmt(d.entry)} → ${md(d.exitDate)} 收盤賣 ${fmt(d.exit)} · <b class="${d.ret>=0?'tp-up':'tp-down'}">${pct(d.ret)}${closedPnl(d)!=null?'，'+money(closedPnl(d)):''}</b>（含成本）· 持有 ${d.days} 天 · ${d.reason}${isB()&&d.buy?whyBuy(d.theme,d.buy):''}`;
  return '';
 }
 function paint(){
  const title=momentumBoard.querySelector('.momentum-title-line h2');if(title)title.textContent='試驗帳戶';
  const sub=momentumBoard.querySelector('.momentum-title-line small');if(sub)sub.textContent=tp?`總報酬 ${pct(totalNow().ret)} · ${tp.asOf} 收盤 · 持有 ${tp.holdings.length}／${cfg().slots} · 明天要買 ${Math.min(tp.free??99,(tp.orders||[]).length)}`:'每個交易日收盤後更新';
  momentumBoard.querySelectorAll('.rank-pager,.ranking-pager,[data-rank-page],.ranking-pagination').forEach(n=>n.hidden=true);
  const wrap=momentumBoard.querySelector('.momentum-table-wrap');if(!wrap)return;
  // 版面會監看表格變動並重畫，所以只有內容真的不同時才動 DOM，避免互相觸發
  const setEmpty=html=>{const cur=wrap.querySelector('.tp-empty');if(!html){cur?.remove();return}if(cur&&cur.innerHTML===html)return;cur?.remove();const d=document.createElement('div');d.className='tp-empty';d.innerHTML=html;wrap.prepend(d)};
  const clearRows=()=>{const x=wrap.querySelectorAll('tr.tp-group,tr.tp-why');if(x.length)x.forEach(n=>n.remove())};
  const list=entries(),fills=tp?liveFills():new Map();for(const x of list)if(x.kind==='order'||x.kind==='buy'||x.kind==='miss')x.live=fills.get(x.sym);const by=new Map(list.map(x=>[x.sym,x])),rows=[...wrap.querySelectorAll('tr[data-momentum-stock]')];
  if(!tp){clearRows();setEmpty(tpLoaded?switcher()+'<br>試驗帳戶從 '+cfg().first+' 開盤開始。每個交易日收盤後約 17:30 會產生「明天開盤要買」的清單，之後每天更新持股、停損停利價位與提醒。':'讀取中…');return}
  if(rows.some(tr=>!by.has(tr.dataset.momentumStock))){clearRows();setEmpty('');return}
  if(!rows.length){clearRows();setEmpty(summary()+'<br>目前沒有持股，也沒有明天要買的股票。');return}
  setEmpty('');
  const sizes={};for(const x of list)sizes[x.kind]=(sizes[x.kind]||0)+1;
  const want=[];let prev='';
  for(const tr of rows){const e=by.get(tr.dataset.momentumStock);
   if(e.kind!==prev){want.push({tr,where:'before',cls:'tp-group tp-g-'+e.kind,html:(prev?'':summary()+'<hr>')+HEAD[e.kind](sizes[e.kind])});prev=e.kind}
   const w=why(e);if(w)want.push({tr,where:'after',cls:'tp-why tp-w-'+e.kind,html:w});
  }
  const have=[...wrap.querySelectorAll('tr.tp-group,tr.tp-why')];
  const ok=have.length===want.length&&want.every((w,i)=>(w.where==='before'?have[i].nextElementSibling===w.tr:have[i].previousElementSibling===w.tr)&&(have[i]._src??have[i].firstElementChild?.innerHTML)===w.html&&have[i].className==='momentum-outside-sep '+w.cls);
  // 保險：萬一比對一直不一致，2 秒內最多重建 4 次，避免和版面互相觸發卡住
  const now=Date.now();paint.hits=(paint.hits||[]).filter(t=>now-t<2000);
  if(!ok&&paint.hits.length<4){paint.hits.push(now);have.forEach(n=>n.remove());for(const w of want){const h=document.createElement('tr');h.className='momentum-outside-sep '+w.cls;h.innerHTML=`<td colspan="99">${w.html}</td>`;h._src=w.html;fullWidth(h,wrap);w.tr[w.where](h)}}else have.forEach(h=>fullWidth(h,wrap));
 }
 const prevLayout=applyRankingLayout;
 applyRankingLayout=function(...args){
  const bar=momentumBoard.querySelector('.momentum-controls');
  if(bar&&!bar.querySelector('[data-momentum-mode="trial"]')){const b=document.createElement('button');b.dataset.momentumMode='trial';b.textContent='試驗';const f=bar.querySelector('[data-momentum-mode="focus"]');f?f.after(b):bar.append(b)}
  const out=prevLayout.apply(this,args);
  if(momentumMode==='trial')paint();else{const x=momentumBoard?.querySelectorAll('tr.tp-group,tr.tp-why,.tp-empty');if(x?.length)x.forEach(n=>n.remove())}
  return out;
 };
 // 盤中每 30 秒更新現價提醒（只改原因列的文字，不重排）
 setInterval(()=>{if(document.hidden||momentumMode!=='trial'||!tp)return;const fills=liveFills(),list=entries();{const seen=[...momentumBoard.querySelectorAll('tr.tp-why')].map(r=>(r.className.match(/tp-w-(\w+)/)||[])[1]+':'+r.previousElementSibling?.dataset.momentumStock).join(),want=list.map(x=>x.kind+':'+x.sym).filter(k=>seen.includes(k.split(':')[1])).join();if(seen&&list.some(x=>{const r=[...momentumBoard.querySelectorAll('tr[data-momentum-stock="'+x.sym+'"]')][0]?.nextElementSibling;return r&&r.classList.contains('tp-why')&&!r.classList.contains('tp-w-'+x.kind)})){renderMomentumBoard({userAction:true});return}}for(const x of list)if(x.kind==='order'||x.kind==='buy'||x.kind==='miss')x.live=fills.get(x.sym);for(const row of momentumBoard.querySelectorAll('tr.tp-why.tp-w-hold,tr.tp-why.tp-w-order,tr.tp-why.tp-w-buy,tr.tp-why.tp-w-miss')){const tr=row.previousElementSibling,e=list.find(x=>x.sym===tr?.dataset.momentumStock);if(!e)continue;const html=why(e);if(row.firstElementChild&&(row._src??row.firstElementChild.innerHTML)!==html){row.firstElementChild.innerHTML=html;row._src=html}}const oh=momentumBoard.querySelector('tr.tp-g-order>td');if(oh){const n=list.filter(x=>x.kind==='order').length,html=(oh.innerHTML.includes('<hr>')?oh.innerHTML.split('<hr>')[0]+'<hr>':'')+HEAD.order(n);if(oh.innerHTML!==html){oh.innerHTML=html;oh.parentElement._src=html}}paint()},30000);
 const st=document.createElement('style');
 st.textContent='.tp-cells{flex-basis:100%;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:4px 0}.tp-cells>span{display:flex;flex-direction:column;min-width:0;padding:6px 8px;border-radius:8px;background:rgba(138,148,166,.12);white-space:normal}.tp-cells em{font-style:normal;opacity:.8}.tp-cells small{opacity:.75}#momentumBoard .momentum-table .tp-cells b{font-size:14px!important;font-variant-numeric:tabular-nums}.tp-total{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 10px;margin:8px 0 6px;padding:8px 10px;border-radius:10px;background:rgba(138,148,166,.12)}#momentumBoard .momentum-table .tp-total .tp-total-k{font-size:12px!important}#momentumBoard .momentum-table .tp-total .tp-total-v{font-size:24px!important;line-height:1.2!important;font-variant-numeric:tabular-nums}#momentumBoard .momentum-table .tp-total .tp-total-m{font-size:14px!important;font-weight:700}.tp-total-d{flex-basis:100%;opacity:.85}.tp-total i{font-style:normal}#momentumBoard .tp-total .tp-up{color:#e5484d!important}#momentumBoard .tp-total .tp-down{color:#2fb67c!important}'+
 '.tp-acct{display:flex;gap:6px;margin:0 0 8px;flex-wrap:wrap}#momentumBoard .tp-acct button{font-size:12px!important;line-height:1.3!important;min-height:34px;padding:6px 12px;border-radius:9px;border:1px solid var(--edge,#3a4656);background:transparent;color:var(--sub,#9aa4b2)!important;cursor:pointer;touch-action:manipulation}#momentumBoard .tp-acct button.on{background:#2f6fd0;border-color:#2f6fd0;color:#fff!important;font-weight:700}'+
 '#momentumBoard .momentum-table tr.tp-group>td,#momentumBoard .momentum-table tr.tp-group>td *{font-size:11px!important;line-height:1.45!important}#momentumBoard .momentum-table tr.tp-group>td>b{font-size:12.5px!important}#momentumBoard .momentum-table tr.tp-why>td,#momentumBoard .momentum-table tr.tp-why>td *{font-size:10px!important;line-height:1.5!important}'+
 '.tp-group td{background:rgba(70,130,220,.09)!important;border-top:2px solid #4a8fe0!important;color:var(--ink,#e6edf3)!important;padding:6px 10px!important}.tp-group hr{border:0;border-top:1px dashed rgba(138,148,166,.4);margin:6px 0}.tp-line{display:block;margin-top:2px}.tp-line.off{color:#d9a441}.tp-line.dim{opacity:.7}'+
 '.tp-why>td{padding:3px 8px 6px 28px!important;color:var(--sub,#9aa4b2)!important;background:rgba(138,148,166,.05)!important;border-top:0!important}.tp-why b{color:var(--ink,#e6edf3)}#momentumBoard .tp-why b.tp-stop{color:#ef7d4b!important}#momentumBoard .tp-why b.tp-trail{color:#2fb67c!important}#momentumBoard .tp-why b.tp-warn{color:#e5484d!important}#momentumBoard .tp-why .tp-ok{color:#2fb67c!important}#momentumBoard .tp-why b.tp-up{color:#e5484d!important}#momentumBoard .tp-why b.tp-down{color:#2fb67c!important}'+
 '.tp-pie{display:flex;gap:12px;align-items:center;margin:8px 0 4px;flex-wrap:wrap}.tp-pie svg{flex:none}.tp-pie-t{font-size:10px;fill:var(--sub,#9aa4b2)}.tp-pie-n{font-size:15px;font-weight:700;fill:var(--ink,#e6edf3)}.tp-legend{flex:1;min-width:min(100%,260px)}.tp-lg-help{display:block;opacity:.7;margin:1px 0 4px}.tp-lg-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),280px));column-gap:18px;justify-content:start;row-gap:2px}.tp-lg{display:grid;grid-template-columns:10px minmax(0,1fr) 62px 44px 48px;align-items:center;gap:5px;white-space:nowrap}.tp-lg i{width:9px;height:9px;border-radius:2px;display:inline-block}.tp-lg-n{overflow:hidden;text-overflow:ellipsis}.tp-lg-m,.tp-lg-s,.tp-lg-r{text-align:right;font-variant-numeric:tabular-nums}#momentumBoard .tp-lg-r.tp-up{color:#e5484d!important}#momentumBoard .tp-lg-r.tp-down{color:#2fb67c!important}#momentumBoard .tp-tag{font-style:normal;font-size:9px!important;padding:0 3px;margin-left:3px;border-radius:3px;background:rgba(47,182,124,.18);color:#2fb67c!important;vertical-align:1px}'+
 '#momentumBoard .momentum-table tr.tp-g-buy>td{border-top:3px solid #2fb67c!important;background:rgba(47,182,124,.10)!important;padding-top:10px!important}#momentumBoard .tp-group b.tp-h-buy{color:#2fb67c!important}#momentumBoard .momentum-table tr.tp-g-miss>td{border-top:3px solid #6b7686!important;background:rgba(107,118,134,.12)!important;padding-top:10px!important}#momentumBoard .tp-group b.tp-h-miss{color:#9aa4b2!important}#momentumBoard .momentum-table tr.tp-why.tp-w-miss>td{opacity:.75}'+
 '.tp-empty{margin:10px 4px;padding:10px 12px;border:1px dashed var(--edge,#3a4656);border-radius:10px;font-size:13px;line-height:1.6;color:var(--sub,#9aa4b2)}';
 document.head.appendChild(st);
})();
