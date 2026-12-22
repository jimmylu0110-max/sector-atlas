/* The same functions are embedded into the Worker by scripts/sync-score-policy.mjs. */
function basicFinancialPoint(f){
 const fields=['TotalRevenue','OperatingIncome','NetIncome','OperatingCashFlow'], candidates=[];
 const add=(date,ns,currency,method)=>{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!currency||!ns.every(Number.isFinite)||ns[0]<=0)return;
  const rates=ns.slice(1).map(n=>100*n/ns[0]),score=Math.round(rates.reduce((s,v,i)=>s+[40,30,30][i]*Math.max(0,Math.min(1,v/[30,20,25][i])),0));
  candidates.push({date,score,rates,currency,method});
 };
 const v=fields.map(k=>f?.values?.[k]);
 if(v.every(x=>x?.periodType==='TTM'&&x.asOfDate===v[0]?.asOfDate&&x.currencyCode===v[0]?.currencyCode))add(v[0].asOfDate,v.map(x=>x.reportedValue?.raw),v[0].currencyCode,'TTM');
 for(const type of ['trailing','quarterly']){
  const series=fields.map(k=>new Map((f?.[type]?.[k]||[]).filter(r=>r.currency&&Number.isFinite(r.value)).map(r=>[r.date+'|'+r.currency,r.value])));
  for(const [id] of series[0]){const [date,currency]=id.split('|');let ids=[id];
   if(type==='quarterly'){if(!/^\d{4}-(03-31|06-30|09-30|12-31)$/.test(date))continue;
    ids=Array.from({length:4},(_,i)=>new Date(Date.UTC(+date.slice(0,4),+date.slice(5,7)-3*i,0)).toISOString().slice(0,10)+'|'+currency)}
   if(series.every(m=>ids.every(k=>m.has(k))))add(date,series.map(m=>ids.reduce((a,k)=>a+m.get(k),0)),currency,type==='quarterly'?'連續四季':'TTM');
  }
 }
 return candidates.sort((a,b)=>b.date.localeCompare(a.date))[0]||financialSectorPoint(f);
}
// 金融業（銀行、金控、保險、證券）沒有營收／營業利益可比：改用 ROE（近四季淨利÷股東權益，12% 滿分，60 分）＋獲利年增（20% 滿分，40 分）。
function financialSectorPoint(f){
 const ni=(f?.trailing?.NetIncome||[]).filter(r=>Number.isFinite(r.value)).sort((a,b)=>a.date.localeCompare(b.date)),last=ni.at(-1);if(!last||last.value<=0)return null;
 const eq=(f?.quarterly?.StockholdersEquity||[]).filter(r=>Number.isFinite(r.value)&&r.value>0&&r.date<=last.date).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
 if(!eq||(Date.parse(last.date)-Date.parse(eq.date))/86400000>200)return null;
 const roe=100*last.value/eq.value,qn=f?.quarterly?.NetIncome||[],y0=+last.date.slice(0,4)-1,mo=+last.date.slice(5,7),ends=[0,1,2,3].map(i=>new Date(Date.UTC(y0,mo-3*i,0)).toISOString().slice(0,10)),qv=ends.map(d=>qn.find(r=>r.date===d)?.value);
 let priorValue=ni.find(r=>Math.abs((Date.parse(last.date)-Date.parse(r.date))/86400000-365)<=20)?.value;if(!Number.isFinite(priorValue)&&qv.every(Number.isFinite))priorValue=qv.reduce((a,b)=>a+b,0);
 const growth=Number.isFinite(priorValue)&&priorValue>0?100*(last.value/priorValue-1):null;
 const c=x=>Math.max(0,Math.min(1,x)),score=Math.round(growth===null?100*c(roe/12):60*c(roe/12)+40*c(growth/20));
 return {date:last.date,score,rates:[roe,growth],currency:last.currency||'TWD',method:'金融業'};
}
// 動能分：與排行榜相同＝技術40＋籌碼24＋延續16＋大戶持股位階20；缺延續分或大戶位階時，其權重按比例分給其餘項目。
function momentumComposite(s){const ok=Number.isFinite,w={technical:34,chips:20,continuity:14,holders:17,mainForce:15};if(!ok(s?.technical)||!ok(s?.chips))return null;const known=Object.keys(w).filter(k=>ok(s[k])),sum=known.reduce((a,k)=>a+w[k],0);return known.reduce((a,k)=>a+s[k]*w[k],0)/sum}
// 加權總分＝動能45＋基本35＋產業20。技術、籌碼、新聞只透過動能或作參考，不另外計權。
function weightedComposition(scores,newsStatus='pending'){
 scores={...scores,momentum:Number.isFinite(scores?.momentum)?scores.momentum:momentumComposite(scores)};
 const weights={momentum:.45,basic:.35,industry:.20,chips:0,technical:0,news:0};
 const known=Object.keys(weights).filter(k=>weights[k]>0&&Number.isFinite(scores[k])),coverage=known.reduce((n,k)=>n+weights[k]*100,0),subtotal=known.reduce((n,k)=>n+scores[k]*weights[k],0);
 return {scores,weights,newsStatus,coverage,subtotal,total:coverage>99.999?subtotal:null};
}
function industryAssessment(record,now=Date.now()){
 const definitions=[['demand','需求實績',4],['outlook','有依據的需求展望',4],['balance','供需／存貨',3],['advantage','競爭門檻與議價力',3],['exposure','相關產品營收比重',3],['execution','訂單／量產實現',3]];
 const rows=definitions.map(([key,name,max])=>{const x=record?.items?.[key],fresh=x&&Date.parse(x.date)<=now&&Date.parse(x.expires+'T23:59:59+08:00')>=now,ok=fresh&&/^https:\/\//.test(x.source||'')&&x.text&&Number.isFinite(x.value)&&x.value>=0&&x.value<=max;return {key,name,max,value:ok?x.value:null,evidence:ok?x.text:x&&!fresh?'依據已到期，待核對新資料':'尚無已核對依據',source:ok?x.source:null,date:ok?x.date:null}});
 const known=rows.filter(r=>Number.isFinite(r.value)),subtotal=known.reduce((n,r)=>n+r.value,0);
 return {score:known.length===rows.length?subtotal*5:null,subtotal,coverage:known.reduce((n,r)=>n+r.max,0),rows,date:known.map(r=>r.date).sort().at(-1),reason:'需求8、供需與競爭6、公司受益6，共20點；轉為百分制後占總分20%。為網站規則判讀，非官方評等；缺乏依據不給完整分。',label:record?.label||'',newsExclusions:known.length?record?.newsExclusions||[]:[]};
}
function industryNewsFilter(rows,industry){
 const patterns=industry?.newsExclusions||[];
 return rows.filter(r=>!patterns.some(p=>{try{return new RegExp(p,'i').test(r.title||'')}catch{return false}}));
}
// Quantitative sector cycle model. Missing observations never become zero.
function sectorFeatures(finance,monthly=[]){
 const months=monthly.filter(r=>Number.isFinite(r.yoy)&&r.date).sort((a,b)=>a.date.localeCompare(b.date)).slice(-3).map(r=>({date:r.date,value:r.yoy}));
 const q=finance?.quarterly||{},revenues=q.TotalRevenue||[],income=q.OperatingIncome||[],profits=[];
 for(const r of revenues){const priorDate=String(Number(r.date.slice(0,4))-1)+r.date.slice(4),p=revenues.find(x=>x.date===priorDate),n=income.find(x=>x.date===r.date),o=income.find(x=>x.date===priorDate);if(p&&n&&o&&[r,p,n,o].every(x=>Number.isFinite(x.value)&&x.currency===r.currency)&&r.value>0&&p.value>0)profits.push({date:r.date,value:100*(n.value/r.value-o.value/p.value)})}
 return {months,profits:profits.sort((a,b)=>a.date.localeCompare(b.date)).slice(-3)};
}
function sectorCycleAssessment(members,now=Date.now()){
 const median=a=>{a=[...a].sort((x,y)=>x-y);return a.length?(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2:null},clip=x=>Math.max(0,Math.min(1,x));
 const cohort=(key,maxAge)=>{const dates=[...new Set(members.flatMap(x=>(x?.[key]||[]).map(r=>r.date)))].filter(d=>Date.parse(d)<=now&&now-Date.parse(d)<maxAge*86400000).sort().reverse();for(const date of dates){const values=members.map(x=>x?.[key]?.find(r=>r.date===date)?.value).filter(Number.isFinite);if(values.length>=3&&values.length/members.length>=.6)return {date,values}}return {date:null,values:[]}};
 const revenue=cohort('months',75),profit=cohort('profits',200),growth=median(revenue.values),breadth=revenue.values.length?revenue.values.filter(x=>x>0).length/revenue.values.length:null,delta=median(profit.values);
 const rows=[{key:'growth',name:'同業月營收年增中位數',max:40,value:growth===null?null:40*clip((growth+20)/40),date:revenue.date,evidence:growth===null?'同期間有效樣本不足':`${growth.toFixed(1)}%；${revenue.values.length}/${members.length}家；−20%至+20%對應0至40分`},{key:'breadth',name:'同業營收成長家數比',max:30,value:breadth===null?null:30*breadth,date:revenue.date,evidence:breadth===null?'同期間有效樣本不足':`${(breadth*100).toFixed(1)}%；正成長家數／有效樣本 × 30分`},{key:'profit',name:'同業營益率年變化中位數',max:30,value:delta===null?null:30*clip((delta+5)/10),date:profit.date,evidence:delta===null?'同期間有效樣本不足':`${delta.toFixed(2)}個百分點；${profit.values.length}/${members.length}家；−5至+5個百分點對應0至30分`}];
 const complete=rows.every(r=>Number.isFinite(r.value)),subtotal=rows.reduce((n,r)=>n+(r.value??0),0);
 return {score:complete?subtotal:null,subtotal,coverage:rows.filter(r=>Number.isFinite(r.value)).reduce((n,r)=>n+r.max,0),date:revenue.date,rows,newsExclusions:[],reason:'產業景氣模型：營收成長40、成長廣度30、獲利改善30，占加權總分20%。採同市場官方產業分類、同期間至少3家且覆蓋60%；月資料75天、季資料200天內。門檻為網站模型設定，非報酬預測。'};
}
function applySectorCycle(rows,now=Date.now()){
 const groups=new Map();for(const r of rows){const key=r.exchange+':'+r.industry;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r)}
 for(const members of groups.values()){const industry=sectorCycleAssessment(members.map(r=>r.sectorFeatures),now);for(const row of members){const scores={...row.report.scores,industry:industry.score};row.report={...weightedComposition(scores,row.report.newsStatus),industry};row.sourceDates={...row.sourceDates,industry:industry.date};row.report.sourceDates=row.sourceDates;row.report.stale=Object.entries({basic:200,technical:7,chips:7,news:3}).filter(([key,days])=>{if(!Number.isFinite(scores[key])&&!(key==='news'&&row.report.newsStatus==='empty'))return false;const raw=row.sourceDates[key]||'',date=/^\d{8}$/.test(raw)?raw.slice(0,4)+'-'+raw.slice(4,6)+'-'+raw.slice(6):raw;return !Number.isFinite(Date.parse(date))||now-Date.parse(date)>days*86400000}).map(([key])=>key);row.refreshIncomplete=!Number.isFinite(row.report.total)||row.report.stale.length>0}}
}

// Unified institutional-flow core (v2). One formula for ranking, weighted total and tiers.
// Net buying is measured against the stock's own 20-day average volume, so a token
// 10-share daily buy no longer earns full marks on a heavily traded stock.
function chipAverageVolume(bars){const v=(bars||[]).slice(-20).map(b=>b?.v).filter(x=>Number.isFinite(x)&&x>=0);return v.length>=10?v.reduce((a,b)=>a+b,0)/v.length:null}
function chipFlowPart(values,avgVolume){
 if(!Array.isArray(values)||values.length!==5||!values.every(Number.isFinite))return null;
 const clamp=x=>Math.max(0,Math.min(1,x)),buy=values.filter(v=>v>0).length,net=values.reduce((s,v)=>s+v,0),gross=values.reduce((s,v)=>s+Math.abs(v),0);
 let streak=0;for(let i=4;i>=0&&values[i]>0;i--)streak++;
 const base=Number.isFinite(avgVolume)&&avgVolume>0?5*avgVolume:null,ratio=base?net/base:null,strength=base?clamp(ratio/.10):gross?clamp(net/gross)*.5:0;
 const parts={frequency:25*buy/5,strength:45*strength,streak:30*streak/5};
 return {score:parts.frequency+parts.strength+parts.streak,parts,buy,net,streak,ratio,method:base?'volume':'fallback'};
}
var industryEvidence={companies:{}};
function companyIndustryDetail(co){return industryEvidence.companies[co.yahoo]||sectorCycleAssessment([])}
if(typeof document!=='undefined')fetch('/weighted-seed.json').then(r=>r.ok?r.json():null).then(data=>{if(!data?.rows)return;applySectorCycle(data.rows);industryEvidence.companies=Object.fromEntries(data.rows.map(r=>[r.yahoo,r.report.industry]));if(typeof selectedCompany!=='undefined'&&selectedCompany){const co=companyForSymbol(selectedCompany);if(co)refreshCompanyReport(co)}}).catch(()=>{});
