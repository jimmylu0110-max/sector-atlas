/* Dated issuer milestones and news/price coincidence; no causal attribution. */
let companyHistoryRows={},companyEventRows={};const timelinePriceRequested=new Set();
function timelineSafeUrl(value){try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)?u.href:''}catch{return ''}}
function timelineSource(url,label='來源'){const safe=timelineSafeUrl(url);return safe?`<a href="${esc(safe)}" target="_blank" rel="noopener">${esc(label)}</a>`:''}
function companyMilestones(co){const p=companyHistoryRows[co.symbol],items=[];if(p?.founded)items.push([p.founded,'公司設立（官方登記日期）',p.source]);if(p?.listed)items.push([p.listed,p.market==='TWSE'?'於證交所上市':'於櫃買中心上櫃',p.source]);
 const curated=[...(typeof companyLearning==='object'?companyLearning[co.symbol]?.history||[]:[]),...(productDisclosure[co.symbol]?.history||[])];items.push(...curated);const seen=new Set();return items.filter(([d,t,u])=>{const key=d+'|'+t;if(seen.has(key)||!timelineSafeUrl(u))return false;seen.add(key);return true}).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))}
function newsPriceWindow(bars,event){const all=[...new Map((bars||[]).filter(b=>/^\d{4}-\d{2}-\d{2}$/.test(b.date)&&Number.isFinite(b.c)&&b.c>0).map(b=>[b.date,b])).values()].sort((a,b)=>a.date.localeCompare(b.date));let date=event.date,afterClose=false;
 if(Number.isFinite(event.time)){const local=new Date(event.time+8*3600000);date=local.toISOString().slice(0,10);afterClose=local.getUTCHours()*60+local.getUTCMinutes()>=810}
 const i=all.findIndex(b=>afterClose?b.date>date:b.date>=date);if(i<0)return null;const first=all[i],change=(a,b)=>a&&b?(a.c/b.c-1)*100:null;
 return {date:first.date,close:first.c,day:change(first,all[i-1]),five:change(all[i+5],first),twenty:change(all[i+20],first),fiveDate:all[i+5]?.date,twentyDate:all[i+20]?.date};
}
function companyTimelineEvents(co){const live=companyNewsCache.get(co.yahoo),seed=companyEventRows[co.symbol],source=live?.status==='ok'&&Date.parse(live.fetchedAt)>=Date.parse(seed?.fetchedAt||0)?live:seed||live;
 return {status:source?.status||'loading',rows:(source?.rows||[]).filter(r=>Number.isFinite(r.time)&&r.time<=Date.now()&&Date.now()-r.time<=30*86400000&&timelineSafeUrl(r.source)).slice(0,12).map(r=>({...r,date:new Date(r.time+8*3600000).toISOString().slice(0,10)}))};}
function timelinePercent(value){return Number.isFinite(value)?`<span class="${value>0?'positive':value<0?'negative':''}">${value>0?'+':''}${value.toFixed(1)}%</span>`:'—'}
function companyDevelopmentThemes(co,news){
 const d=productDisclosure[co.symbol],extra=typeof extraRevenueDisclosure==='object'?extraRevenueDisclosure[co.symbol]:null,topic=typeof conciseTopics==='object'?conciseTopics[co.symbol]:null;
 const confirmed=topic&&timelineSafeUrl(d?.source||extra?.source||companyLearning[co.symbol]?.source);
 const highlights=d?.highlights||[],evidence=highlights[topic?.[2]]||highlights.find(t=>/占|年增|季增|量產|出貨/.test(t))||extra?.rows?.map(([name,share])=>name+' '+share).join('、');
 const newsRows=news.rows.filter(r=>!/盤後解析|股市爆料同學會|紀念品|技術分析/.test(r.title)).slice(0,3);
 return `<section class="company-development-themes"><h3>公司題材</h3>${confirmed?`<div class="company-theme-card"><b>${esc(topic[0])}</b><p>${esc(topic[1])}</p>${evidence?`<p class="theme-evidence">${esc(evidence)}</p>`:''}<small>${esc(d?.period||extra?.period||'')} · ${timelineSource(confirmed,'公開來源')} · 業務關聯，非當日漲因</small></div>`:'<p class="data-note">尚未完成公司題材核對；不直接把產業名稱當作個股題材。</p>'}${newsRows.length?`<h4>近期題材線索</h4><ul class="company-theme-leads">${newsRows.map(r=>`<li><time>${esc(r.date)}</time>${timelineSource(r.source,r.title)}<small>${esc(r.publisher||'')} · 待核對</small></li>`).join('')}</ul>`:''}</section>`;
}
// Topic associations are explanatory inferences from disclosed business, not asserted price causes.
const businessThemeRules=[
 [/伺服器|雲端|HPC|GPU|液冷|散熱/, '資料中心擴建與運算設備升級；觀察出貨、產品單價及毛利率'],
 [/DRAM|NAND|記憶體|Flash/i,'記憶體供需循環；觀察報價、庫存及高階產品比重'],
 [/晶圓|半導體|封裝|載板|光罩|矽晶/,'半導體投資與規格升級；觀察產能利用率、接單及產品組合'],
 [/光通訊|光纖|交換器|網通|網路/,'網路頻寬升級；觀察高速產品出貨、客戶導入及毛利率'],
 [/PCB|印刷電路|銅箔|玻纖|電子材料/i,'電子產品規格升級；觀察高階材料占比、稼動率及原料成本'],
 [/利息|銀行|金融/,'利率與信用循環；觀察利差、放款成長及呆帳成本'],
 [/保險|保費/,'保險與資產配置；觀察保費、投資收益及匯率變動'],
 [/證券|經紀|手續費/,'資本市場交易活絡度；觀察成交量、承銷與經紀收入'],
 [/建設|營建|房地|房屋|土地|建築/,'房市與交屋認列；觀察推案銷售、完工時程及利率'],
 [/航運|貨運|船舶|貨櫃|物流/,'運輸供需；觀察運價、裝載率與燃料成本'],
 [/航空|機票/,'旅遊與航空運能；觀察載客率、票價及油價'],
 [/飯店|旅館|餐飲|旅遊|觀光/,'旅遊與內需消費；觀察來客數、客單價與展店進度'],
 [/食品|飲料|飼料|乳品|烘焙/,'民生消費；觀察銷量、售價及原料成本'],
 [/鋼|鐵|金屬|鋁|銅|螺絲/,'工業需求與原料循環；觀察金屬報價、接單與加工利差'],
 [/塑膠|石化|樹脂|化學|橡膠/,'材料供需與油價循環；觀察售價、原料價差與稼動率'],
 [/紡織|成衣|纖維|布|鞋/,'品牌補庫存與消費需求；觀察訂單、庫存及功能性產品占比'],
 [/汽車|車用|車輛|機車|輪胎/,'汽車產銷與零件升級；觀察車廠訂單、新車導入及產品單價'],
 [/醫療|藥|生技|醫材|檢測/,'醫療需求與產品上市；觀察核准、銷售及研發支出'],
 [/電力|電源|電池|太陽能|儲能|重電|電線|電纜/,'電力建設與能源效率；觀察設備訂單、建置進度及毛利率'],
 [/機械|工具機|機電|自動化/,'製造業設備投資；觀察接單、出貨及客戶擴產'],
 [/軟體|資訊|系統整合/,'企業數位化需求；觀察續約、專案認列與服務收入'],
 [/手機|電腦|筆電|面板|顯示|光學|鏡頭/,'電子產品換機與規格升級；觀察新品導入、出貨及庫存'],
 [/通路|零售|百貨|貿易/,'消費與通路庫存；觀察銷售、周轉及營業利益率']
];
function publicBusinessTheme(co){
 const row=companyRevenueRows[co.symbol],mix=(row?.rows||[]).filter(r=>r.percent>0).sort((a,b)=>b.percent-a.percent),main=mix.slice(0,2),rep=typeof chain!=='undefined'?chain.flatMap(g=>g.reps||[]).find(r=>r.symbol===co.symbol):null;
 const business=main.map(r=>r.name).join('、')||row?.business||rep?.role;
 if(!business)return '目前公開來源尚未提供具體產品資料，題材未定；不把產業名稱直接當成個股利多。';
 const driver=businessThemeRules.find(([re])=>re.test(business))?.[1]||'主力產品需求與訂單變化；觀察銷量、價格、成本與毛利率';
 return `${main.length?`${row.period}以${main.map(r=>r.name+(row.status==='ok'?' '+r.percent+'%':'')).join('、')}為主`:`主要業務為${business}`}。可追蹤題材：${driver}。這是依公開業務整理的觀察方向，非當日漲跌原因。`;
}
function companyNarrative(co){
 const profile=companyHistoryRows[co.symbol],d=productDisclosure[co.symbol],learning=typeof companyLearning==='object'?companyLearning[co.symbol]:null,extra=typeof extraRevenueDisclosure==='object'?extraRevenueDisclosure[co.symbol]:null,topic=typeof conciseTopics==='object'?conciseTopics[co.symbol]:null;
 const milestones=companyMilestones(co),sources=new Set(milestones.map(x=>x[2])),paragraphs=[];
 const clean=t=>String(t||'').replace(/[。；;]+$/,'');
 let history=profile?.founded?`${co.name||profile.name}於${profile.founded}設立`:(co.name||'本公司');
 if(profile?.listed)history+=`，${profile.listed}${profile.market==='TWSE'?'上市':'上櫃'}`;
 history+='。';
 const curated=milestones.filter(([,t])=>!t.includes('官方登記日期')&&!t.includes('於證交所')&&!t.includes('於櫃買中心')&&!/成立|設立/.test(t));
 for(const [date,text]of curated){const sentence=`${date}，${clean(text)}。`;if(history.length+sentence.length<=250)history+=sentence}
 if(learning?.summary&&history.length+learning.summary.length<=300)history+=learning.summary;
 paragraphs.push(history);
 let themes='';const verified=topic&&timelineSafeUrl(d?.source||extra?.source||learning?.source);
 if(verified){themes=`相關題材為${topic[0]}；${clean(topic[1]).replace(' → ','，')}。`;sources.add(verified)}
 else if(d?.model){themes=clean(d.model)+'。';sources.add(d.source)}
 const evidence=d?.highlights?.[topic?.[2]]||d?.highlights?.find(t=>/占|年增|季增|出貨|量產/.test(t));
 const detail=evidence?`${d.period}資料顯示，${clean(evidence)}。`:extra?`${extra.period}，${extra.rows.slice(0,2).map(([n,v])=>n+'營收占比'+v).join('、')}。`:'';
 if(detail){themes+=detail;sources.add(d?.source||extra?.source)}
 const budget=500-history.length;let accepted='';for(const sentence of themes.match(/[^。]+。?/g)||[])if(accepted.length+sentence.length<=budget)accepted+=sentence;
 if(!verified&&!d?.model){const missing=publicBusinessTheme(co);if(companyRevenueRows[co.symbol]?.source)sources.add(companyRevenueRows[co.symbol].source);if(companyRevenueRows[co.symbol]?.businessSource)sources.add(companyRevenueRows[co.symbol].businessSource);const rep=typeof chain!=='undefined'?chain.flatMap(g=>g.reps||[]).find(r=>r.symbol===co.symbol):null;if(rep?.source)sources.add(rep.source);if(accepted.length+missing.length<=budget)accepted+=missing}
 if(accepted)paragraphs.push(accepted);
 return {paragraphs,sources:[...sources].filter(timelineSafeUrl)};
}
const revenuePlainRules=[
 [/利息淨收益/,'放款等利息收入扣除存款等利息成本後的差額。'],[/利息收入/,'借出資金或持有債券收到的利息。'],[/公允價值|公平價值/,'金融資產價格變動形成的評價或交易損益。'],[/保險|保費/,'承擔保險風險相關的收入；須搭配理賠與準備金看獲利。'],[/手續費|經紀|佣金/,'替客戶交易或提供金融服務收取的費用。'],[/股利/,'持有其他公司股票分得的股息。'],[/兌換/,'外幣匯率變動造成的賺賠。'],[/權益法/,'按持股比例認列被投資公司的損益。'],[/其他|重分類|減損/,'來源合併列示的分類，未提供足以拆分的產品內容。'],
 [/商品銷售|電子商務/,'出售商品取得的收入，這個分類未細分商品種類。'],[/勞務|技術服務|服務收入/,'替客戶提供技術、人力或專業服務。'],[/租賃|租金/,'出租資產或設備收取租金。'],[/模具/,'大量製造零件時用來固定形狀的工具。'],[/工程|建造|營建|建設/,'承包建築、廠房或設施的施工與建造。'],[/房地|不動產/,'房屋、土地等資產的銷售、出租或投資業務。'],[/電源供應器|變壓器/,'把電力轉成設備需要的電壓與供電形式。'],[/電力/,'發電、售電或相關供電業務。'],[/醫療器材/,'用於診斷、治療或照護的設備與耗材。'],[/保健食品/,'供營養補充使用的食品，不等同治療藥品。'],[/汽車零件/,'裝配或維修汽車所需的零件。'],[/電子零組件|積體電路|\(IC\)|半導體/,'電子設備內負責運算、控制或訊號處理的晶片與零件。'],[/晶圓/,'製造晶片的圓片；奈米或微米數字表示製程分類。'],[/工業電腦/,'供工廠或商用設備控制、運算的電腦。'],[/機殼/,'保護與固定電腦、伺服器內部零件的外殼。'],[/餐飲/,'提供餐點、飲料與用餐服務。'],[/飯店|旅館/,'提供住宿及相關旅客服務。'],[/成衣|紡織|紗|布|絲/,'用於衣物或工業用途的纖維、布料及製成品。'],[/水泥/,'混合砂石與水製成混凝土，用於建築工程。'],[/化學|樹脂|塑膠/,'供其他產業加工成成品的化學原料或材料。'],[/鋼|鋁|銅|金屬/,'加工成機械、建築或電子零件使用的金屬材料。'],[/物流|運輸|航運/,'替客戶運送貨物或提供倉儲服務。'],[/食品|飲料|酒/,'供消費者食用或飲用的商品。'],[/加工/,'依客戶規格將材料加工成零件或成品。'],[/授權|權利金/,'授權技術、專利或內容給客戶使用的收入。'],[/維修/,'檢修設備並更換故障零件。'],[/廢棄物/,'回收、分類或處理廢棄物。'],[/螺絲/,'用來固定、連接機械或其他零件的扣件。']
];
function revenuePlainMeaning(name){const specific=typeof productUseRules!=='undefined'?productUseRules.find(([r])=>r.test(name))?.[1]:null;return specific||revenuePlainRules.find(([r])=>r.test(name))?.[1]||'這是來源的營收分類名稱，未細分實際商品；可用下方 Google 連結查詢具體用途。'}
function selectedCompanyRevenue(co){const options=companyRevenueOptions(co);return options.find(d=>d.id===companyRevenueBasis.get(co.symbol))||options[0]||companyRevenueRows[co.symbol]}
function companyTimelineMarkup(co){
 const n=companyNarrative(co),mix=selectedCompanyRevenue(co),items=[...(mix?.rows||[])].sort((a,b)=>b.percent-a.percent),parts=[];let left=190;
 for(const r of items.slice(0,3)){const text=`${r.name}：${revenuePlainMeaning(r.name)}`;if(text.length<=left){parts.push(text);left-=text.length}}
 const explanation=parts.join('')||companyRevenueRows[co.symbol]?.business||'尚未取得產品分類，無法確認主要產品用途。';
 let theme=n.paragraphs[1]||publicBusinessTheme(co);
 const history=n.paragraphs[0]+(companyMilestones(co).length<=2?'產品轉型、併購與擴產沿革尚待補齊。':'');
 const fit=(text,max)=>{let out='';for(const sentence of text.match(/[^。]+。?/g)||[])if(out.length+sentence.length<=max)out+=sentence;return out};
 theme=fit(theme,Math.max(80,500-explanation.length-Math.min(200,history.length)));
 const h=fit(history,500-explanation.length-theme.length),sources=[...new Set([...n.sources,mix?.source].filter(timelineSafeUrl))];
 return `<section class="company-timeline company-narrative"><h3>題材與歷史</h3><div class="company-narrative-body"><h4>1. 說明</h4><p>${esc(explanation)}</p><h4>2. 題材</h4><p>${esc(theme)}</p><h4>3. 發展史</h4><p>${esc(h)}</p></div>${sources.length?`<details class="company-narrative-sources"><summary>資料來源</summary>${sources.map((url,i)=>timelineSource(url,'公開資料 '+(i+1))).join(' · ')}</details>`:''}</section>`;
}
let companyRevenueRows={},companyRevenueLoaded=false;const companyRevenueBasis=new Map();
function companyRevenueOptions(co){
 const out=[],d=productDisclosure[co.symbol],annual=companyRevenueRows[co.symbol];
 if(d?.mix?.length&&d.mix.every(r=>Number.isFinite(r[1])&&r[1]>=0)&&Math.abs(d.mix.reduce((n,r)=>n+r[1],0)-100)<=1)out.push({id:'issuer',period:d.mixPeriod||d.period,basis:d.mixTitle+'；'+d.denominator,source:d.source,rows:d.mix.map(([name,percent])=>({name,percent}))});
 if(annual?.status==='ok')out.push({id:'annual',...annual});return out;
}
function companyRevenuePie(co){
 const options=companyRevenueOptions(co),choice=options.find(d=>d.id===companyRevenueBasis.get(co.symbol))||options[0];
 if(!choice&&companyRevenueRows[co.symbol]?.status==='nonadditive'){const d=companyRevenueRows[co.symbol];return `<section class="company-revenue-pie"><h3>產品營收占比</h3><p class="data-note">${esc(d.period)} · 原始分類合計 ${d.total.toFixed(2)}%，非可直接相加的圓餅口徑，保留原值列示。</p><div class="company-revenue-grid"><ul>${d.rows.map(r=>`<li><span></span><span title="${esc(revenuePlainMeaning(r.name))}">${esc(r.name)}</span><b>${r.percent}%</b></li>`).join('')}</ul></div>${timelineSource(d.source,'占比資料來源')}</section>`}
 if(!choice)return `<section class="company-revenue-pie"><h3>產品營收占比</h3><p class="data-note">${companyRevenueLoaded?'此公司尚未取得可核對的完整占比，暫不繪製圓餅。':'正在載入產品營收占比…'}</p></section>`;
 const total=choice.rows.reduce((n,r)=>n+r.percent,0);let angle=-Math.PI/2;
 const colors=['#51b8c9','#df9d4d','#9377cf','#71b18e','#e47d87','#849baa','#679ed2','#a9ac57'];
 const segments=choice.rows.map((r,i)=>{const color=colors[i%colors.length],end=angle+r.percent/total*Math.PI*2,x=100+88*Math.cos(angle),y=100+88*Math.sin(angle),ex=100+88*Math.cos(end),ey=100+88*Math.sin(end);angle=end;const title=`<title>${esc(r.name)} ${r.percent}%</title>`;return r.percent===0?'':r.percent===total?`<circle cx="100" cy="100" r="88" fill="${color}">${title}</circle>`:`<path d="M100 100L${x} ${y}A88 88 0 ${r.percent/total>.5?1:0} 1 ${ex} ${ey}Z" fill="${color}">${title}</path>`}).join('');
 return `<section class="company-revenue-pie"><h3>產品營收占比</h3>${options.length>1?`<label class="data-note">資料期間 <select data-company-revenue-basis="${esc(co.symbol)}">${options.map(d=>`<option value="${d.id}" ${d.id===choice.id?'selected':''}>${esc(d.period)} · ${d.id==='issuer'?'公司揭露':'券商年度資料'}</option>`).join('')}</select></label>`:''}<p class="data-note">${esc(choice.period)} · ${esc(choice.basis)}</p><div class="company-revenue-grid"><svg viewBox="0 0 200 200" role="img" aria-label="${esc(co.name||co.symbol)} ${esc(choice.period)}產品營收占比">${segments}</svg><ul>${choice.rows.map((r,i)=>`<li><i style="background:${colors[i%colors.length]}"></i><span title="${esc(revenuePlainMeaning(r.name))}">${esc(r.name)}</span><b>${r.percent}%</b></li>`).join('')}</ul></div><small>${timelineSource(choice.source,'占比資料來源')}${choice.checkedAt?' · 核對 '+esc(choice.checkedAt.slice(0,10)):''}${Math.abs(total-100)>.001?' · 原始占比合計 '+total.toFixed(2)+'%':''}</small></section>`;
}
const companyTimelineReportBase=companyProductReport;
companyProductReport=function(co){return `<article class="company-product-report company-development-report" data-product-company="${esc(co.symbol)}">${companyRevenuePie(co)}${companyTimelineMarkup(co)}</article>`};
function refreshVisibleTimeline(){const key=document.querySelector('.factor-report')?.dataset.reportSymbol,co=uniqCompanies().find(c=>c.yahoo===key);if(co)refreshCompanyReport(co)}
fetch('/company-history.json').then(r=>r.ok?r.json():Promise.reject()).then(d=>{companyHistoryRows=d.rows||{};refreshVisibleTimeline()}).catch(()=>{});

fetch('/product-revenue.json').then(r=>r.ok?r.json():Promise.reject()).then(d=>{companyRevenueRows=d.rows||{};companyRevenueLoaded=true;refreshVisibleTimeline()}).catch(()=>{companyRevenueLoaded=true;refreshVisibleTimeline()});
document.addEventListener('change',e=>{const select=e.target.closest('[data-company-revenue-basis]');if(!select)return;companyRevenueBasis.set(select.dataset.companyRevenueBasis,select.value);refreshVisibleTimeline()});
