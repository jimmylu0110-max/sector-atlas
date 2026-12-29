/* 題材與歷史・一眼看懂（2026-12-11）
 * ① 一句話商模：依「這家公司自己的營收項目」判斷賺錢方式，不再套用板塊的通用文字
 * ② 關鍵數字 ③ 公司怎麼說（公開資訊觀測站重大訊息／法說會）④ 媒體怎麼說（近 30 日新聞標題分類）
 * ⑤ 相關公司（同業、海外同業、新聞一起出現）。只放標題、日期與連結，不轉載報導內文。 */
(()=>{
 if(typeof companyProductReport!=='function')return;
 const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
 const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
 /* 逐檔取資料（重大訊息走 /api/announcements，新聞沿用個股新聞快取），不下載整份大檔 */
 const data={peers:null},annBy=new Map(),annPending=new Set();let peersPending=false;
 function loadPeers(){if(data.peers||peersPending)return;peersPending=true;fetch('/data/foreign-peers.json').then(r=>r.ok?r.json():null).then(d=>{data.peers=d||{};rerender()}).catch(()=>{data.peers={}})}
 function loadAnn(sym){if(annBy.has(sym)||annPending.has(sym))return;annPending.add(sym);fetch('/api/announcements?symbol='+encodeURIComponent(sym)).then(r=>r.ok?r.json():null).then(d=>{annBy.set(sym,d?.rows||[]);rerender()}).catch(()=>annBy.set(sym,[])).finally(()=>annPending.delete(sym))}
 let confAll=null,confPending=false;
 function loadConf(){if(confAll||confPending)return;confPending=true;fetch('/api/earnings-calendar').then(r=>r.ok?r.json():null).then(d=>{confAll=d?.conferences||[];rerender()}).catch(()=>{confAll=[]})}
 const heads0=()=>null;
 const headRows=co=>{const d=typeof companyNewsCache!=='undefined'?companyNewsCache.get(co.yahoo):null;return d?.status==='ok'?d.rows||[]:null};
 function rerender(){try{const el=document.querySelector('.factor-report');if(!el)return;const co=uniqCompanies().find(c=>c.yahoo===el.dataset.reportSymbol);if(co&&typeof refreshCompanyReport==='function')refreshCompanyReport(co)}catch{}}

 /* ① 賺錢方式：依營收項目名稱歸類，取占比最高的類型 */
 const MODELS=[
  ['license',/權利金|授權|技術服務|矽智財|IP/,'授權型','客戶設計晶片或產品時付授權金，量產後依出貨收權利金；收入跟著客戶量產放大，幾乎沒有生產成本。','授權案數、量產客戶數、權利金年增'],
  ['software',/軟體|系統整合|維護|雲端|SaaS|資安|資訊服務|顧問/,'軟體服務型','專案建置收一次、維護與訂閱每年收；經常性收入比重越高越穩。','合約與訂閱金額、經常性收入占比、人力成本'],
  ['distribution',/代理|通路|經銷|貿易|買賣/,'通路型','代理原廠產品轉賣，賺價差與服務費；營收大、毛利薄。','存貨周轉、應收帳款、毛利率'],
  ['foundry',/代工|加工|製造服務|OEM|ODM|EMS|封裝|測試/,'代工型','替客戶生產，收加工費；產能滿不滿決定賺多少。','稼動率、毛利率、主要客戶與資本支出'],
  ['rent',/租賃|租金|出租/,'收租型','出租資產收租金，收入穩定、看出租率與資產價值。','出租率、租金調整、利率'],
  ['prepaid',/殯葬|生前契約|塔位|禮儀/,'預收型','生前契約與塔位多為預收款，提供服務時才認列收入。','預收款餘額、契約銷售、使用率'],
  ['finance',/利息|保費|手續費|證券|經紀|放款/,'金融型','靠利差、手續費與投資收益；不適用製造業的毛利率看法。','淨利差、手續費收入、資產品質'],
  ['property',/建案|房地|營建|工程|土地/,'建案型','按交屋或工程進度認列，營收集中在完工年度。','推案量、預售簽約、完工交屋時程'],
  ['retail',/零售|餐飲|門市|電商|百貨/,'零售型','直接賣給消費者，靠門市數、客單價與來客數。','同店營收、展店數、毛利率'],
  ['service',/潔淨|清洗|清潔|服務|維修|保全|物流|運輸|檢測/,'服務型','提供人力、設備或專業服務收費；看接案量、單價與人力利用率。','接案量與客戶數、服務單價、毛利率'],
 ];
 /* 營收項目是「應用別」（如 HPC、手機）看不出賺錢方式時，改用公司所在環節判斷 */
 const BY_GROUP=[[/晶圓製造|晶圓代工|封裝與測試|封測|電子代工|伺服器／系統整合|PCB／HDI|IC 測試/,'foundry'],[/IC通路/,'distribution'],[/矽智財/,'license'],[/資安|系統整合|企業軟體|雲端服務/,'software'],[/銀行|保險券商/,'finance'],[/營建地產/,'property'],[/殯葬/,'prepaid']];
 const PRODUCT=['product','','產品型','自己生產產品賣給客戶；賺多少看出貨量、單價和成本。','出貨量、單價（ASP）、毛利率、庫存'];
 function businessModel(rows){
  const score=new Map();for(const r of rows||[]){const m=MODELS.find(m=>m[1].test(r.name))||PRODUCT;score.set(m,(score.get(m)||0)+r.percent)}
  const best=[...score].sort((a,b)=>b[1]-a[1])[0];return best?best[0]:PRODUCT;
 }
 /* ② 關鍵數字 */
 function lastOf(co,k){try{const a=financeSeries(co,k);return a?.length?a[a.length-1]:null}catch{return null}}
 const pct=v=>Number.isFinite(v)?`<span class="${v>=0?'positive':'negative'}">${v>=0?'+':''}${v.toFixed(1)}%</span>`:'—';
 /* 標題／內容裡的數字標亮 */
 const NUM=/([+\-－]?\d[\d,]*(?:\.\d+)?\s*(?:兆(?:\d[\d,]*億)?|%|％|億元?|萬張|萬元|百萬元|千元|元|倍|奈米|nm|GW|MW))/g;
 const hi=s=>E(s).replace(NUM,'<mark class="cbf-num">$1</mark>');
 /* ③ 重大訊息 */
 function companyAnnouncements(co){
  const rows=(annBy.get(co.symbol)||[]).slice().sort((a,b)=>String(b.date+b.time).localeCompare(String(a.date+a.time)));
  const skip=/注意交易資訊|處置|董事會決議日期|代子公司公告背書|代重要子公司公告.*?資金貸與|法人說明會|法說/;
  return rows.filter(r=>!skip.test(r.title)).slice(0,6).map(r=>{
   const title=clean(r.title),detail=clean(r.detail);let point='';
   const m=detail.match(/擇要訊息[:：]\s*([^。]{6,90})/);if(m)point=m[1];
   if(!point){const nums=[];for(const x of detail.matchAll(/(營業收入|營收|稅前淨利|淨利|每股盈餘|毛利率|訂單|金額|交易總金額|投資金額)[^。；]{0,24}?(\d[\d,]*(?:\.\d+)?\s*(?:%|億|萬|百萬元|元))/g)){nums.push(x[0]);if(nums.length>=2)break}point=nums.join('；')}
   return {date:r.date,title,point,conf:/法人說明會|法說/.test(title)};
  });
 }
 /* ④ 新聞標題分類 */
 const TAGS=[['營收財報',/營收|EPS|獲利|財報|毛利|月增|年增|季增/],['法說展望',/法說|展望|指引|目標|看好|樂觀|保守/],['訂單接單',/訂單|接單|拿下|打入|供應鏈|客戶/],['擴產投資',/擴產|擴廠|新廠|投資|資本支出|產能/],['新產品技術',/新品|推出|量產|認證|技術|導入|發表/],['法人評等',/目標價|評等|調升|調降|外資報告|買進|中立/],['股價籌碼',/漲停|跌停|外資|投信|權證|大漲|重挫|股價|籌碼|強攻|挑/]];
 const FORUM=/爆料同學會|討論牆|股市爆料|PTT|Dcard|社團/;
 function companyHeadlines(co){
  const rows=(headRows(co)||[]).filter(r=>r.title&&!globalThis.newsQuality?.isLow(r.title,r.publisher));
  const cut=Date.now()-30*864e5;const recent=rows.filter(r=>!r.time||r.time>=cut);
  const tags=new Map();for(const r of recent){if(FORUM.test(r.title))continue;for(const [t,re] of TAGS)if(re.test(r.title))tags.set(t,(tags.get(t)||0)+1)}
  /* 只重述數字（營收速報、自結 EPS）或只講股價的標題沒有結論，不列出 */
  const WHY=/受惠|帶動|因為|由於|來自|拉抬|挹注|發酵|看好|展望|預期|預估|驅動|導入|打入|取得|拿下|擴產|新廠|新品|推出|量產|認證|合作|併購|轉型|布局|搶攻|商機|需求|缺貨|漲價|降價|調升|調降|目標價|評等|衝擊|下修|上修|利空|利多|風險|疑慮|關稅|政策/;
  const BARE=/營收速報|自結|個股概覽|注意股|處置股|漲停|跌停|股價|權證|挑逾|強攻|大漲|重挫|收盤|盤中|開高|開低|成交量|籌碼|外資.*(買|賣)超|投信.*(買|賣)超|^\S{1,8}(營收)?[／/]\d+月/;
  const NUMONLY=t=>/\d/.test(t)&&/營收|EPS|獲利|淨利|每股|年增|月增/.test(t)&&!WHY.test(t);
  const good=recent.filter(r=>!FORUM.test(r.title)),kept=good.filter(r=>WHY.test(r.title)||!(BARE.test(r.title)||NUMONLY(r.title)));
  const seen=new Set(),list=kept.filter(r=>{const k=clean(r.title).replace(/\s*[-｜|].*$/,'').slice(0,18);if(seen.has(k))return false;seen.add(k);return true}).slice(0,6);
  return {total:recent.length,tags:[...tags].sort((a,b)=>b[1]-a[1]),list,forum:recent.length-good.length,dropped:good.length-kept.length};
 }
 /* ⑤ 相關公司 */
 function homeGroup(co){const id=primaryIndustryForSymbol.get(co.symbol)||co.groupId;return chain.find(g=>g.id===id)}
 function relatedCompanies(co,heads){
  const g=homeGroup(co),peers=g&&!g.id.startsWith('official-')?parseCompanies(g).filter(c=>c.symbol!==co.symbol&&c.market===co.market):[];
  const ranked=peers.map(c=>({c,t:typeof rankingTradingActivity==='function'?rankingTradingActivity(c).turnover||0:0})).sort((a,b)=>b.t-a.t).slice(0,6).map(x=>x.c);
  const names=new Map();if(typeof officialStockIdentity!=='undefined')for(const [s,v] of officialStockIdentity)if(s!==co.symbol&&v?.name&&v.name.length>=2)names.set(v.name,s);
  const co_m=new Map(),seenT=new Set();for(const r of (headRows(co)||[]).slice(0,30)){const t=String(r.title).replace(/\s+-\s+[^-]+$/,'').replace(/[｜|][^｜|]*$/,'');if(seenT.has(t))continue;seenT.add(t);const pub=String(r.publisher||'');for(const [n,s] of names)if(t.includes(n)&&!pub.includes(n)){co_m.set(s,(co_m.get(s)||0)+1)}}
  const mentioned=[...co_m].filter(([,k])=>k>=2).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([s,k])=>({s,n:officialStockIdentity.get(s).name,k}));
  const fp=[];const P=data.peers||{};const keys=g?[g.name,...(g.mergedFrom||[])]:[];for(const k of keys)for(const [m,l] of Object.entries(P[k]||{}))for(const x of l)if(fp.length<6&&!fp.some(y=>y[0]===x[0]))fp.push([x[0],x[1],m]);
  return {g,peers:ranked,mentioned,foreign:fp};
 }

 /* ── 要盯的數字：實際數值＋好壞 ── */
 const Q=co=>fundamentals[co.yahoo]?.quarterly||{};
 const at=(arr,date)=>(arr||[]).find(x=>x.date===date);
 const yearAgo=d=>String(Number(d.slice(0,4))-1)+d.slice(4);
 const sortD=a=>(a||[]).filter(x=>Number.isFinite(x.value)).slice().sort((a,b)=>a.date.localeCompare(b.date));
 const median=a=>{a=a.filter(Number.isFinite).sort((x,y)=>x-y);return a.length?(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2:null};
 const J={good:['好','cbf-good'],mid:['普通','cbf-mid'],bad:['偏弱','cbf-bad'],info:['觀察','cbf-mid']};
 function monthYoY(co){try{const m=sortD(financeSeries(co,'monthlyRevenue')).filter(x=>Number.isFinite(x.yoy));return m}catch{return []}}
 function metricRows(co,model){
  const q=Q(co),out=[];
  const m=monthYoY(co);if(m.length){const last=m.at(-1),avg3=m.slice(-3).reduce((s,x)=>s+x.yoy,0)/Math.min(3,m.length);const j=avg3>=15?'good':avg3<0?'bad':'mid';out.push({k:'營收成長',v:`近3月平均年增 ${avg3.toFixed(1)}%`,sub:`${last.date.slice(0,7).replace('-','/')} 單月 ${last.yoy>=0?'+':''}${last.yoy.toFixed(1)}%`,j})}
  const margin=(key)=>{let a=[];try{a=sortD(financeSeries(co,key))}catch{}const last=a.at(-1);if(!last)return null;const prev=a.find(x=>x.date===yearAgo(last.date));return {date:last.date,cur:last.value,chg:prev?last.value-prev.value:null}};
  const g=margin('grossMargin');if(g){const j=g.chg==null?'info':g.chg>=1?'good':g.chg<=-1?'bad':'mid';out.push({k:'毛利率',v:`${g.cur.toFixed(1)}%`,sub:g.chg==null?g.date.slice(0,7):`比去年同季 ${g.chg>=0?'+':''}${g.chg.toFixed(1)} 個百分點`,j})}
  const o=margin('operatingMargin');if(o&&model[0]!=='finance'){const j=o.chg==null?'info':o.chg>=1?'good':o.chg<=-1?'bad':'mid';out.push({k:'營益率',v:`${o.cur.toFixed(1)}%`,sub:o.chg==null?o.date.slice(0,7):`比去年同季 ${o.chg>=0?'+':''}${o.chg.toFixed(1)} 個百分點`,j})}
  if(['product','distribution','retail'].includes(model[0])){const rev=sortD(q.TotalRevenue),last=rev.at(-1);const days=d=>{const r=at(rev,d),gp=at(q.GrossProfit,d),inv=at(q.Inventory,d);return r&&gp&&inv&&r.value-gp.value>0?inv.value/(r.value-gp.value)*91:null};if(last){const c=days(last.date),p=days(yearAgo(last.date));if(Number.isFinite(c)){const j=p==null?'info':c<=p*0.95?'good':c>=p*1.1?'bad':'mid';out.push({k:'存貨天數',v:`${c.toFixed(0)} 天`,sub:p==null?'':`去年同季 ${p.toFixed(0)} 天`,j})}}}
  if(model[0]==='foundry'){const rev=sortD(q.TotalRevenue),last=rev.at(-1),cx=last&&at(q.CapitalExpenditure,last.date);if(cx&&last.value){const r=Math.abs(cx.value)/last.value*100;out.push({k:'資本支出／營收',v:`${r.toFixed(0)}%`,sub:r>=30?'積極擴產，折舊壓力之後會上來':'擴產力道溫和',j:'info'})}}
  if(['software','distribution','prepaid','property','license'].includes(model[0])){const ni=sortD(q.NetIncome).slice(-4),ocf=sortD(q.OperatingCashFlow).filter(x=>ni.some(n=>n.date===x.date));if(ni.length===4&&ocf.length===4){const a=ocf.reduce((s,x)=>s+x.value,0),b=ni.reduce((s,x)=>s+x.value,0);if(b>0){const r=a/b;out.push({k:'現金流／淨利',v:`${r.toFixed(2)} 倍`,sub:'近四季營業現金流 ÷ 淨利',j:r>=1?'good':r<0.7?'bad':'mid'})}}}
  return out;
 }
 /* ── 產業成長與競爭力（同環節同業比較） ── */
 function industryView(co){
  const g=homeGroup(co);if(!g||g.id.startsWith('official-'))return null;
  const peers=parseCompanies(g).filter(c=>c.market===co.market);if(peers.length<3)return null;
  const yo=peers.map(c=>{const m=monthYoY(c);return m.length?m.slice(-3).reduce((s,x)=>s+x.yoy,0)/Math.min(3,m.length):null});
  const recent=median(yo),nRecent=yo.filter(Number.isFinite).length;
  const fwd=peers.map(c=>{const f=typeof forecastValuations!=='undefined'?forecastValuations.get(c.yahoo):null;const e=sortD(Q(c).DilutedEPS||Q(c).BasicEPS).slice(-4);if(!f?.eps||e.length<4)return null;const t=e.reduce((s,x)=>s+x.value,0);return t>0?(f.eps/t-1)*100:null});
  const forecast=median(fwd),nF=fwd.filter(Number.isFinite).length;const fy=(peers.map(c=>typeof forecastValuations!=='undefined'?forecastValuations.get(c.yahoo)?.year:null).find(Boolean)||'').slice(0,4);
  const lastRev=c=>{try{const m=sortD(financeSeries(c,'monthlyRevenue'));return m.at(-1)?.value??m.at(-1)?.revenue??null}catch{return null}};
  const sizes=peers.map(c=>({c,v:lastRev(c)})).filter(x=>Number.isFinite(x.v)).sort((a,b)=>b.v-a.v),rank=sizes.findIndex(x=>x.c.symbol===co.symbol)+1;
  const gmOf=c=>{const q=Q(c),r=sortD(q.TotalRevenue).at(-1),gp=r&&at(q.GrossProfit,r.date);return gp&&r.value?gp.value/r.value*100:null};
  const gmPeers=median(peers.map(gmOf)),gmMe=gmOf(co),me=yo[peers.findIndex(c=>c.symbol===co.symbol)];
  const comp=[];
  if(rank)comp.push(`規模：月營收在 ${sizes.length} 家同業排第 ${rank}`);
  if(Number.isFinite(me)&&Number.isFinite(recent))comp.push(`成長：近3月年增 ${me.toFixed(1)}%，${me>=recent+5?'快於':me<=recent-5?'慢於':'接近'}同業中位數 ${recent.toFixed(1)}%`);
  if(Number.isFinite(gmMe)&&Number.isFinite(gmPeers))comp.push(`獲利力：毛利率 ${gmMe.toFixed(1)}%，${gmMe>=gmPeers+3?'高於':gmMe<=gmPeers-3?'低於':'接近'}同業中位數 ${gmPeers.toFixed(1)}%`);
  const strong=(Number.isFinite(me)&&Number.isFinite(recent)&&me>=recent+5)+(Number.isFinite(gmMe)&&Number.isFinite(gmPeers)&&gmMe>=gmPeers+3)+(rank&&rank<=Math.max(1,Math.ceil(sizes.length/4)));
  const weak=(Number.isFinite(me)&&Number.isFinite(recent)&&me<=recent-5)+(Number.isFinite(gmMe)&&Number.isFinite(gmPeers)&&gmMe<=gmPeers-3);
  return {g,recent,nRecent,forecast,nF,fy,n:peers.length,comp,verdict:strong>=2&&!weak?['競爭力強','cbf-good']:weak>=2?['競爭力偏弱','cbf-bad']:['競爭力中等','cbf-mid']};
 }
 /* ── 一次性認列 ── */
 function oneOff(co){
  const q=Q(co),pre=sortD(q.PretaxIncome).slice(-4);if(!pre.length)return null;
  /* 近四季裡業外損益最大、且占稅前 25% 以上的一季（會影響近四季 EPS 與本益比） */
  let pick=null;for(const p of pre){const op=at(q.OperatingIncome,p.date);if(!op||!Number.isFinite(op.value)||!p.value)continue;const nonop=p.value-op.value,share=nonop/Math.abs(p.value)*100;if(Math.abs(share)>=25&&(!pick||Math.abs(nonop)>Math.abs(pick.nonop)))pick={p,op,nonop,share}}
  const last=pick?.p||pre.at(-1);let core=null,nonop=pick?.nonop??null,share=pick?.share??null;const eps=at(q.DilutedEPS||q.BasicEPS,last.date);
  if(pick){const ni=at(q.NetIncome,last.date),tax=at(q.TaxProvision,last.date);if(eps&&ni&&ni.value&&tax){const t=Math.min(.4,Math.max(0,tax.value/last.value));core=eps.value*(pick.op.value*(1-t))/ni.value}}
  const anns=(annBy.get(co.symbol)||[]).filter(r=>/處分|出售|認列|評價|匯兌|減損|損失|利益|賠償|補助|和解/.test(r.title||'')&&!/注意交易|處置/.test(r.title||'')).slice(0,3).map(r=>({date:r.date,title:clean(r.title)}));
  const big=!!pick;
  return {date:last.date,nonop,share,core,eps:eps?.value,big,anns};
 }

 /* ── 法說會：日期、主辦、性質、公司摘要、最新一季成績、媒體對法說的解讀 ── */
 function conferences(co,heads){
  const today=new Date().toISOString().slice(0,10);
  const fromCal=(confAll||[]).filter(c=>c.code===co.symbol).map(c=>({date:c.date,time:c.time,place:clean(c.place),summary:clean(c.summary)}));
  const fromAnn=(annBy.get(co.symbol)||[]).filter(r=>/法人說明會|法說/.test(r.title||'')).map(r=>{const d=clean(r.detail);const day=d.match(/召開法人說明會之日期[:：]\s*(\d{3})\/(\d{2})\/(\d{2})/);const date=day?`${Number(day[1])+1911}-${day[2]}-${day[3]}`:r.date;const pl=d.match(/召開法人說明會之地點[:：]\s*(.+?)\s*\d+\.\s*法人說明會擇要訊息/);const sm=d.match(/擇要訊息[:：]\s*(.+?)(?:\s*\d+\.\s*\S{2,12}[:：]|$)/);return {date,time:'',place:pl?clean(pl[1]):'',summary:sm?clean(sm[1]):clean(r.title)}});
  const all=[...fromCal];for(const a of fromAnn)if(!all.some(x=>x.date===a.date))all.push(a);
  all.sort((a,b)=>b.date.localeCompare(a.date));
  const allHeads=headRows(co)||[];
  return all.slice(0,3).map(c=>{
   const host=(c.summary.match(/受邀(?:參加)?(.{2,24}?)(?:所)?(?:舉辦|主辦)/)||[])[1]||'';
   const own=!/受邀/.test(c.summary);
   const video=(c.summary.match(/https?:\/\/\S+/)||[])[0]||'';
   const summary=c.summary.replace(/影音資訊網址[:：]?\s*https?:\/\/\S+/,'').replace(/https?:\/\/\S+/g,'').trim();
   const t0=Date.parse(c.date)-864e5,t1=Date.parse(c.date)+10*864e5;
   const press=allHeads.filter(h=>{const t=h.time||Date.parse(h.date);return t>=t0&&t<=t1&&/法說|法人說明會|展望|指引|看好|預估|預期|營運|接單|訂單|產能|毛利/.test(h.title)&&!FORUM.test(h.title)}).slice(0,4);
   return {...c,host:clean(host),own,video,summary,upcoming:c.date>today,press};
  });
 }
 function brief(co){
  if(co.market!=='TW')return '';
  loadAnn(co.symbol);loadPeers();loadConf();if(typeof loadCompanyNews==='function')loadCompanyNews(co);
  const mix=typeof selectedCompanyRevenue==='function'?selectedCompanyRevenue(co):null,items=[...(mix?.rows||[])].filter(r=>r.percent>0).sort((a,b)=>b.percent-a.percent);
  let model=businessModel(items);if(model===PRODUCT){const hg=homeGroup(co);const hit=hg&&BY_GROUP.find(([re])=>re.test(hg.name));if(hit)model=MODELS.find(m=>m[0]===hit[1])||model}
  const top=items.filter(r=>r.name!=='其他').slice(0,3);
  const lead=top.length?`${E(co.name)}的營收主要來自 ${top.map(r=>`<b>${E(r.name)}</b> ${r.percent.toFixed(0)}%`).join('、')}`:`${E(co.name)}尚無公開營收比重`;
  const mr=lastOf(co,'monthlyRevenue'),gm=lastOf(co,'grossMargin'),eps=lastOf(co,'eps'),om=lastOf(co,'operatingMargin');
  const card=(label,val,sub)=>`<div class="cbf-metric"><small>${label}</small><b>${val}</b>${sub?`<span>${sub}</span>`:''}</div>`;
  const metrics=[mr&&card(`${mr.date.slice(0,7).replace('-','/')} 月營收`,`${(mr.value??mr.revenue)?.toFixed?.(1)??'—'} 億`,`年增 ${pct(mr.yoy)}・月增 ${pct(mr.mom)}`),gm&&card(`${gm.date.slice(0,7).replace('-','/')} 毛利率`,`${gm.value?.toFixed?.(1)??'—'}%`,om?`營益率 ${om.value?.toFixed?.(1)??'—'}%`:''),eps&&card('單季 EPS',`${eps.value?.toFixed?.(2)??'—'} 元`,eps.date?.slice(0,7).replace('-','/'))].filter(Boolean).join('');
  const mrows=metricRows(co,model),iv=industryView(co),oo=oneOff(co);
  const watchHtml=`<div class="cbf-watch"><b>要盯的數字</b>${mrows.length?`<table>${mrows.map(r=>`<tr><th>${E(r.k)}</th><td><b>${E(r.v)}</b><small>${E(r.sub||'')}</small></td><td><span class="cbf-j ${J[r.j][1]}">${J[r.j][0]}</span></td></tr>`).join('')}</table>`:''}${model[0]==='license'?'<small class="cbf-note">授權案數與權利金明細沒有逐月公開，先用營收與利潤率觀察。</small>':`<small class="cbf-note">還要看：${E(model[4])}</small>`}</div>`;
  const indHtml=iv?`<div class="cbf-block"><h4>產業與競爭力 <small>比較對象：${E(iv.g.name)} ${iv.n} 家</small> <span class="cbf-j ${iv.verdict[1]}">${iv.verdict[0]}</span></h4><p class="cbf-line">產業近況：同業近3月營收年增中位數 <b>${Number.isFinite(iv.recent)?iv.recent.toFixed(1)+'%':'—'}</b> <small>（${iv.nRecent} 家）</small></p><p class="cbf-line">產業預估：${Number.isFinite(iv.forecast)?`分析師預估${iv.fy?` ${iv.fy} 年`:'明年'} EPS 比近四季成長中位數 <b>${iv.forecast>=0?'+':''}${iv.forecast.toFixed(0)}%</b> <small>（有預估的 ${iv.nF} 家）</small>`:'<small>同業多數沒有分析師預估，暫不列。</small>'}</p><ul class="cbf-comp">${iv.comp.map(t=>`<li>${E(t)}</li>`).join('')}</ul></div>`:'';
  const ooHtml=oo&&(oo.big||oo.anns.length)?`<div class="cbf-block cbf-oneoff"><h4>一次性認列提醒</h4>${oo.big?`<p class="cbf-line">${E(oo.date.slice(0,7).replace('-','/'))} 業外損益 <b>${oo.nonop>=0?'+':''}${(oo.nonop/1e8).toFixed(1)} 億</b>，占稅前淨利 <b>${oo.share.toFixed(0)}%</b>${Number.isFinite(oo.core)&&Number.isFinite(oo.eps)?`；帳上 EPS ${oo.eps.toFixed(2)} 元，只算本業約 <b>${oo.core.toFixed(2)} 元</b>`:''}。</p><small class="cbf-note">業外通常來自處分資產、投資評價、匯兌或補助，多半不會每季重複；看獲利趨勢時以本業為準。</small>`:''}${oo.anns.length?`<ul class="cbf-list">${oo.anns.map(a=>`<li><time>${E(a.date.slice(5).replace('-','/'))}</time><span>${hi(a.title)}</span></li>`).join('')}</ul><small class="cbf-note">以上重大訊息可能帶來一次性損益，入帳那一季的 EPS 會因此偏高或偏低。</small>`:''}</div>`:'';
  const confs=confAll?conferences(co,heads0()):null;
  const qn=(()=>{const q=Q(co),r=sortD(q.TotalRevenue).at(-1);if(!r)return '';const p=at(q.TotalRevenue,yearAgo(r.date)),gp=at(q.GrossProfit,r.date),op=at(q.OperatingIncome,r.date),e=at(q.DilutedEPS||q.BasicEPS,r.date);const parts=[`營收 ${(r.value/1e8).toFixed(1)} 億${p?.value?`（年增 ${((r.value/p.value-1)*100).toFixed(1)}%）`:''}`];if(gp)parts.push(`毛利率 ${(gp.value/r.value*100).toFixed(1)}%`);if(op)parts.push(`營益率 ${(op.value/r.value*100).toFixed(1)}%`);if(e)parts.push(`EPS ${e.value.toFixed(2)} 元`);return `${r.date.slice(0,4)}Q${Math.floor((Number(r.date.slice(5,7))-1)/3)+1}：${parts.join('、')}`})();
  const confHtml=confs===null?'<p class="cbf-muted">法說會資料載入中…</p>':confs.length?confs.map(c=>`<div class="cbf-conf"><p class="cbf-conf-head"><time>${E(c.date.replace(/-/g,'/'))}${c.time?' '+E(c.time):''}</time>${c.upcoming?'<em class="cbf-badge">即將舉行</em>':''}<em class="cbf-badge cbf-badge-soft">${c.own?'公司自辦':'券商論壇'}</em>${c.host?`<span>主辦：${E(c.host)}</span>`:''}</p>${c.place?`<p class="cbf-line"><small>地點：${E(c.place)}</small></p>`:''}<p class="cbf-line">公司摘要：${hi(c.summary||'—')}</p>${!c.upcoming&&qn?`<p class="cbf-line"><small>法說說明的最新一季成績 → ${hi(qn)}</small></p>`:''}${c.press.length?`<p class="cbf-line"><small>媒體對這場法說的解讀：</small></p><ul class="cbf-list">${c.press.map(h=>`<li><time>${E(String(h.date||'').slice(5).replace('-','/'))}</time><span><a href="${E(h.source)}" target="_blank" rel="noopener">${hi(clean(h.title).replace(/\s*-\s*[^-]+$/,''))}</a><small>${E(h.publisher||'')}</small></span></li>`).join('')}</ul>`:(!c.upcoming?'<p class="cbf-line"><small>這場法說之後沒有找到媒體解讀報導。</small></p>':'')}<p class="cbf-line"><small>${c.video?`<a href="${E(c.video)}" target="_blank" rel="noopener">影音 ↗</a> · `:''}<a href="https://mopsov.twse.com.tw/mops/web/t100sb07_1" target="_blank" rel="noopener">公開資訊觀測站法說簡報 ↗</a></small></p></div>`).join(''):'<p class="cbf-muted">近兩個月沒有法說會紀錄。</p>';
  const anns=annBy.has(co.symbol)?companyAnnouncements(co):null,heads=headRows(co)?companyHeadlines(co):{total:0,tags:[],list:[],forum:0},rel=relatedCompanies(co,heads);
  const annHtml=anns===null?'<p class="cbf-muted">載入中…</p>':anns.length?`<ul class="cbf-list">${anns.map(a=>`<li><time>${E(a.date.slice(5).replace('-','/'))}</time>${a.conf?'<em class="cbf-badge">法說</em>':''}<span>${hi(a.title)}${a.point?`<small>${hi(a.point)}</small>`:''}</span></li>`).join('')}</ul><p class="cbf-src">來源：公開資訊觀測站重大訊息 · <a href="https://mops.twse.com.tw/mops/#/web/t05st01" target="_blank" rel="noopener">查全部 ↗</a></p>`:'<p class="cbf-muted">近期沒有重大訊息。</p>';
  const headHtml=headRows(co)?(heads.list.length||heads.tags.length?`${heads.tags.length?`<p class="cbf-tags">${heads.tags.map(([t,k])=>`<span>${t} ${k}</span>`).join('')}${heads.forum?`<span class="cbf-forum">論壇 ${heads.forum}（未列）</span>`:''}${heads.dropped?`<span class="cbf-forum">只報數字或股價 ${heads.dropped}（未列）</span>`:''}</p>`:''}${heads.list.length?`<ul class="cbf-list">${heads.list.map(r=>`<li><time>${E(String(r.date||'').slice(5).replace('-','/'))}</time><span><a href="${E(r.source)}" target="_blank" rel="noopener">${hi(clean(r.title).replace(/\s*-\s*[^-]+$/,''))}</a><small>${E(r.publisher||'')}</small></span></li>`).join('')}</ul>`:'<p class="cbf-muted">這期間的報導都只是重述數字或股價，沒有新的看法。</p>'}`:(heads.total?'<p class="cbf-muted">近 30 日的報導都只是重述數字或股價，沒有新的看法。</p>':'<p class="cbf-muted">近 30 日沒有新聞標題。</p>')):'<p class="cbf-muted">載入中…</p>';
  const chip=(s,n,extra='')=>`<button type="button" class="cbf-co" data-brief-stock="${E(s)}">${E(n)}${extra}</button>`;
  const relHtml=[rel.peers.length&&`<p><span>同業${rel.g?`（${E(rel.g.name)}）`:''}</span>${rel.peers.map(c=>chip(c.yahoo,c.name)).join('')}</p>`,rel.foreign.length&&`<p><span>海外同業</span>${rel.foreign.map(x=>`<i>${E(x[1])} <small>${E(x[0])}</small></i>`).join('')}</p>`,rel.mentioned.length&&`<p><span>新聞常一起出現</span>${rel.mentioned.map(x=>chip(x.s+(officialStockIdentity.get(x.s)?.market==='TPEx'?'.TWO':'.TW'),x.n,`<small> ${x.k}</small>`)).join('')}</p>`].filter(Boolean).join('');
  return `<section class="company-brief">
   <div class="cbf-model"><small>怎麼賺錢 · ${E(model[2])}</small><p class="cbf-lead">${lead}。</p><p>${E(model[3])}</p>${watchHtml}${mix?.period?`<p class="cbf-src">${E(mix.period)}${mix.basis?` · ${E(mix.basis)}`:''}</p>`:''}</div>
   ${metrics?`<div class="cbf-metrics">${metrics}</div>`:''}
   ${indHtml}${ooHtml}
   <div class="cbf-block"><h4>公司怎麼說</h4><h5>法說會</h5>${confHtml}<h5>其他重大訊息</h5>${annHtml}</div>
   <div class="cbf-block"><h4>媒體怎麼說 <small>近 30 日 ${heads.total} 則</small></h4>${headHtml}</div>
   ${relHtml?`<div class="cbf-block cbf-rel"><h4>相關公司</h4>${relHtml}</div>`:''}
  </section>`;
 }
 const prev=companyProductReport;
 companyProductReport=function(co){
  let html=prev(co);let b='';try{b=brief(co)}catch(e){console.warn('company-brief',e)}
  if(!b)return html;
  html=html.replace(/<section class="company-buy">[\s\S]*?<\/section>/,'');
  let pie='';html=html.replace(/<section class="company-revenue-pie">[\s\S]*?<\/section>/,m=>{pie=m;return ''});
  const look=typeof companyExternalLookup==='function'?companyExternalLookup(co):'';
  return html.replace(/(<article[^>]*>)([\s\S]*)(<\/article>\s*)$/,(m,a,inner,z)=>`${a}${pie}${b}${look}${z}`);
 };
 document.addEventListener('click',e=>{const b=e.target.closest?.('[data-brief-stock]');if(!b)return;const sym=b.dataset.briefStock;const co=uniqCompanies().find(c=>c.yahoo===sym||c.symbol===sym.split('.')[0]);if(!co)return;selectedCompany=co.yahoo;try{if(chain.some(c=>c.id===co.groupId))active=co.groupId}catch{}renderPanel({userAction:true})});

 /* 財務卡片「待比較」：同業改用「同一細分環節的所有成員」（不只主產業相同者），缺財報的同業在背景補抓；至少 4 檔且過半才分高中低 */
 if(typeof financePeerPosition==='function'&&typeof financePeerObservation==='function'){
  const requested=new Set();
  financePeerPosition=function(co,key,companies=uniqCompanies()){
   const home=chain.find(c=>c.id===co.groupId);
   const inHome=home?new Set(parseCompanies(home).map(c=>c.symbol)):new Set();
   const members=companies.filter(p=>p.market===co.market&&(p.groupId===co.groupId||inHome.has(p.symbol))).filter((p,i,a)=>a.findIndex(x=>x.symbol===p.symbol)===i);
   const target=financePeerObservation(co,key),period=o=>o?.basis.startsWith('月')?o.date?.slice(0,7):o?.basis==='預估年度'?o.date:Math.floor((Number(o?.date?.slice(5,7))-1)/3)+'|'+o?.date?.slice(0,4);
   if(!co.groupId||!target?.date)return {level:'unknown',label:'待比較',detail:'此項數據不足，無法比較同業。'};
   const need=members.filter(p=>p.symbol!==co.symbol&&!fundamentals[p.yahoo]?.quarterly&&!requested.has(p.yahoo)).slice(0,12);
   if(need.length&&typeof loadFundamentals==='function'&&selectedCompany===co.yahoo){need.forEach(p=>requested.add(p.yahoo));setTimeout(()=>{try{Promise.resolve(loadFundamentals({},need)).then(()=>{if(selectedCompany===co.yahoo){try{refreshFinancialSummaryCards(co)}catch{}try{refreshCompanyReport(co)}catch{}}})}catch{}},0)}
   const ratios=['grossMargin','operatingMargin','netMargin','roic','pe','forwardPE'],obs=members.map(p=>financePeerObservation(p,key)).filter(o=>o?.date&&o.basis===target.basis&&period(o)===period(target)&&(ratios.includes(key)||!!target.currency&&o.currency===target.currency)),values=obs.map(o=>o.value);
   const minimum=Math.max(4,Math.ceil(members.length*.5)),scope=home?.name||'同產業',context=`${scope}；${target.basis} ${target.date}；同期間可比 ${values.length}/${members.length} 檔。`;
   if(values.length<minimum)return {level:'unknown',label:need.length?'比較中':'待比較',detail:context+(need.length?'正在補抓同業財報。':'至少需4檔且涵蓋一半同業，不以少數樣本判定高低。')};
   const below=values.filter(v=>v<target.value).length,equal=values.filter(v=>v===target.value).length,pc=(below+(equal-1)/2)/(values.length-1),level=pc>=2/3?'high':pc<=1/3?'low':'mid',label={high:'高',mid:'中',low:'低'}[level];
   const caveat=['pe','forwardPE'].includes(key)?'本益比高代表估值倍數較高，不代表較好。':['monthlyRevenue','quarterRevenue','revenue','capex','eps'].includes(key)?'此為數值大小；規模、資本支出或每股盈餘高，不等於體質較好。':'此為該指標相對位置，不代表整體投資評等。';
   return {level,label,detail:context+'依同業數值分為高／中／低三等分。'+caveat};
  };
 }
 const st=document.createElement('style');st.textContent=`
.company-brief{display:grid;gap:10px;margin:0 0 12px}
.company-brief .cbf-model{padding:10px 12px;border:1px solid var(--edge,rgba(120,140,150,.3));border-radius:10px;background:var(--card,rgba(255,255,255,.45))}
.company-brief .cbf-model>small{font-size:12px;color:var(--accent,#166b69);font-weight:700}
.company-brief .cbf-model p{margin:4px 0;font-size:13.5px;line-height:1.6}
.company-brief .cbf-lead{font-size:15px!important}
.company-brief .cbf-watch b{color:var(--accent,#166b69)}
.company-brief .cbf-src{font-size:11px!important;color:var(--muted,#6b7a85);margin:4px 0 0}
.company-brief .cbf-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px}
.company-brief .cbf-metric{padding:8px 10px;border-radius:8px;background:rgba(120,140,150,.1);display:grid;gap:2px}
.company-brief .cbf-metric small{font-size:11.5px;color:var(--muted,#6b7a85)}.company-brief .cbf-metric b{font-size:18px}.company-brief .cbf-metric span{font-size:12px}
.company-brief .cbf-block{padding:8px 12px;border:1px solid var(--edge,rgba(120,140,150,.25));border-radius:10px}
.company-brief h4{margin:0 0 6px;font-size:14px}.company-brief h4 small{font-weight:400;color:var(--muted,#6b7a85);font-size:12px}
.company-brief .cbf-list{list-style:none;margin:0;padding:0;display:grid;gap:6px}
.company-brief .cbf-list li{display:flex;gap:8px;font-size:13px;line-height:1.5}
.company-brief .cbf-list time{flex:none;color:var(--muted,#6b7a85);font-size:12px;min-width:38px}
.company-brief .cbf-list span{min-width:0}.company-brief .cbf-list small{display:block;color:var(--muted,#6b7a85);font-size:12px}
.company-brief .cbf-badge{font-style:normal;font-size:11px;padding:0 6px;border-radius:999px;background:rgba(196,122,24,.18);color:#8a5410;flex:none;align-self:flex-start}
.company-brief mark.cbf-num{background:rgba(196,122,24,.2);color:inherit;border-radius:3px;padding:0 2px}
.company-brief .cbf-tags{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 6px}.company-brief .cbf-tags span{font-size:12px;padding:1px 8px;border-radius:999px;background:rgba(120,140,150,.14)}
.company-brief .cbf-tags .cbf-forum{opacity:.7}
.company-brief .cbf-rel p{margin:4px 0;display:flex;flex-wrap:wrap;gap:4px;align-items:center;font-size:12.5px}
.company-brief .cbf-rel p>span{color:var(--muted,#6b7a85);margin-right:4px}
.company-brief .cbf-rel i{font-style:normal;padding:1px 8px;border-radius:999px;border:1px dashed rgba(120,140,150,.4)}
.company-brief .cbf-co{font:inherit;font-size:12.5px;padding:1px 8px;border-radius:999px;border:1px solid var(--edge,rgba(120,140,150,.4));background:transparent;color:inherit;cursor:pointer}
.company-brief .cbf-muted{font-size:12.5px;color:var(--muted,#6b7a85);margin:0}
.company-brief .cbf-watch{margin-top:6px}.company-brief .cbf-watch>b{font-size:12.5px;color:var(--accent,#166b69)}
.company-brief .cbf-watch table{width:100%;border-collapse:collapse;margin:4px 0;font-size:13px}.company-brief .cbf-watch th{text-align:left;font-weight:400;color:var(--muted,#6b7a85);width:7.5em;padding:3px 0;vertical-align:top}
.company-brief .cbf-watch td{padding:3px 0;vertical-align:top}.company-brief .cbf-watch td small{display:block;font-size:11.5px;color:var(--muted,#6b7a85)}.company-brief .cbf-watch td:last-child{text-align:right;width:3.5em}
.company-brief .cbf-j{display:inline-block;font-size:11.5px;padding:0 7px;border-radius:999px;font-weight:700}.company-brief .cbf-good{background:rgba(214,64,64,.14);color:#c23a3a}.company-brief .cbf-bad{background:rgba(26,140,90,.14);color:#167a4f}.company-brief .cbf-mid{background:rgba(120,140,150,.15);color:var(--muted,#5b6a75)}
.company-brief .cbf-note{display:block;font-size:11.5px;color:var(--muted,#6b7a85);margin-top:2px}.company-brief .cbf-line{margin:3px 0;font-size:13px}.company-brief .cbf-comp{margin:4px 0 0;padding-left:18px;font-size:13px}
.company-brief .cbf-oneoff{border-color:rgba(196,122,24,.45)}
.company-brief h5{margin:8px 0 4px;font-size:12.5px;color:var(--accent,#166b69)}.company-brief .cbf-conf{padding:6px 0;border-top:1px dashed rgba(120,140,150,.3)}.company-brief .cbf-conf:first-of-type{border-top:0}.company-brief .cbf-conf-head{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0;font-size:13px}.company-brief .cbf-conf-head time{font-weight:700}.company-brief .cbf-badge-soft{background:rgba(120,140,150,.16);color:inherit}
.cbf-more{margin-top:6px}.cbf-more>summary{cursor:pointer;font-size:13px;color:var(--accent,#166b69)}`;document.head.append(st);
})();
