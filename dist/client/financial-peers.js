/* Comparable-period industry positions; amount/valuation rank is not a quality rating. */
function financePeerObservation(co,key){
 if(key==='pe'){const f=fundamentals[co.yahoo],eps=fval(co,'DilutedEPS'),q=quoteFor(co),price=liveMetric(co,q).price,v=f?.values?.DilutedEPS;return eps>0&&finite(price)&&v?.currencyCode===q?.currency?{value:price/eps,date:v.asOfDate,basis:'TTM',currency:''}:null}
 if(key==='forwardPE'){const f=forecastValuations.get(co.yahoo),price=liveMetric(co,quoteFor(co)).price;return f?.eps>0&&finite(price)&&f.year?{value:price/f.eps,date:f.year,basis:'預估年度',currency:''}:null}
 const data=key==='quarterRevenue'?{rows:financeSeries(co,'revenue'),basis:'季度'}:financeCardData(co,key),row=data.rows.at(-1);return row&&finite(row.value)?{...row,basis:data.basis}:null;
}
function financePeerPosition(co,key,companies=uniqCompanies()){
 const target=financePeerObservation(co,key),members=companies.filter(p=>p.groupId===co.groupId&&p.market===co.market),period=o=>o?.basis.startsWith('月')?o.date?.slice(0,7):o?.basis==='預估年度'?o.date:Math.floor((Number(o?.date?.slice(5,7))-1)/3)+'|'+o?.date?.slice(0,4);
 if(!co.groupId||!target?.date)return {level:'unknown',label:'待比較',detail:'此項數據不足，無法比較同業。'};
 const ratios=['grossMargin','operatingMargin','netMargin','roic','pe','forwardPE'],observations=members.map(p=>financePeerObservation(p,key)).filter(o=>o?.date&&o.basis===target.basis&&period(o)===period(target)&&(ratios.includes(key)||!!target.currency&&o.currency===target.currency)),values=observations.map(o=>o.value);
 const minimum=Math.max(5,Math.ceil(members.length*.5)),scope=chain.find(c=>c.id===co.groupId)?.name||'同產業',context=`${scope}；${target.basis} ${target.date}；同期間可比 ${values.length}/${members.length} 檔。`;
 if(values.length<minimum)return {level:'unknown',label:'待比較',detail:context+'至少需5檔且涵蓋一半同業，不以少數樣本判定高低。'};
 const below=values.filter(v=>v<target.value).length,equal=values.filter(v=>v===target.value).length,percentile=(below+(equal-1)/2)/(values.length-1),level=percentile>=2/3?'high':percentile<=1/3?'low':'mid',label={high:'高',mid:'中',low:'低'}[level];
 const caveat=['pe','forwardPE'].includes(key)?'本益比高代表估值倍數較高，不代表較好。':['monthlyRevenue','quarterRevenue','revenue','capex','eps'].includes(key)?'此為數值大小；規模、資本支出或每股盈餘高，不等於體質較好。':'此為該指標相對位置，不代表整體投資評等。';
 return {level,label,detail:context+'依同業數值分為高／中／低三等分；相同數值以並列中間位置計算。'+caveat};
}
function financePeerBadge(co,key,companies){const p=financePeerPosition(co,key,companies);return `<span class="finance-peer-position peer-${p.level}" data-finance-peer title="${esc(p.detail)}" aria-label="同業比較：${p.label}。${esc(p.detail)}">${p.label}</span>`}
function decorateFinancePeers(root,co,companies=uniqCompanies()){
 for(const tile of root.querySelectorAll('[data-financial-toggle]')){const key=tile.dataset.financialToggle,strong=tile.querySelector('strong');if(!strong)continue;
 if(key==='monthlyRevenue'){const monthly=financePeerObservation(co,key),quarter=financePeerObservation(co,'quarterRevenue'),part=(row,k)=>`<span class="finance-peer-number">${row?decimal(row.value,2)+'億':'—'}${financePeerBadge(co,k,companies)}</span>`,markup=part(monthly,key)+' / '+part(quarter,'quarterRevenue');if(strong.innerHTML!==markup)strong.innerHTML=markup}
 else{const prior=strong.querySelector('[data-finance-peer]'),markup=financePeerBadge(co,key,companies);if(prior?.outerHTML!==markup){prior?.remove();strong.insertAdjacentHTML('beforeend',markup)}}
 }
 for(const [selector,key]of [['.valuation-metrics>div:first-child strong','pe'],['[data-forecast-tile] strong','forwardPE']]){const el=root.querySelector(selector);if(!el)continue;const old=el.querySelector('[data-finance-peer]'),markup=financePeerBadge(co,key,companies);if(old?.outerHTML!==markup){old?.remove();el.insertAdjacentHTML('beforeend',markup)}}
 for(const badge of root.querySelectorAll('[data-finance-peer]')){if(!badge.closest('button')){badge.tabIndex=0;badge.setAttribute('role','button')}else badge.closest('button').title=badge.title}
 if(!root.querySelector('[data-peer-legend]')){const line=document.createElement('small');line.dataset.peerLegend='';line.className='finance-peer-legend';line.innerHTML='同業數值：<span class="peer-high">高</span>／<span class="peer-mid">中</span>／<span class="peer-low">低</span> · 點標記看比較依據';root.querySelector('.operation-metrics')?.before(line)}
}
function refreshFinancePeers(){if(document.hidden)return;const companies=uniqCompanies();for(const root of document.querySelectorAll('.financial-summary')){const co=companies.find(c=>c.yahoo===root.dataset.financialSymbol);if(co)decorateFinancePeers(root,co,companies)}}
const financePeerFetches=new Map();
function ensureFinancePeerData(co){
 if(typeof analysisCompany!=='function'||analysisCompany()?.yahoo!==co.yahoo)return;
 const id=co.market+'|'+co.groupId,last=financePeerFetches.get(id)||0;if(Date.now()-last<300000)return;
 const group=chain.find(c=>c.id===co.groupId),members=uniqCompanies().filter(p=>p.groupId===co.groupId&&p.market===co.market);if(!group||!members.some(needsFundamentals))return;
 financePeerFetches.set(id,Date.now());setTimeout(()=>{if(!document.hidden&&analysisCompany()?.yahoo===co.yahoo)loadFundamentals(group,members)},0);
}
const peerFinancialGrid=financialMetricGrid;financialMetricGrid=function(co){const holder=document.createElement('div');holder.innerHTML=peerFinancialGrid(co);const root=holder.firstElementChild;if(root)decorateFinancePeers(root,co);ensureFinancePeerData(co);return holder.innerHTML};
const peerLoadFundamentals=loadFundamentals;loadFundamentals=async function(...args){try{return await peerLoadFundamentals(...args)}finally{refreshFinancePeers()}};
const peerUpdateValuation=updateSummaryValuation;updateSummaryValuation=function(root,co){peerUpdateValuation(root,co);decorateFinancePeers(root,co)};
function explainFinancePeer(e){const badge=e.target.closest('[data-finance-peer]');if(!badge)return;e.preventDefault();e.stopImmediatePropagation();const root=badge.closest('.financial-summary');let note=root.querySelector('[data-peer-explanation]');if(!note){note=document.createElement('p');note.dataset.peerExplanation='';note.className='finance-peer-explanation';root.querySelector('[data-peer-legend]')?.after(note)}note.textContent=badge.title;}
document.addEventListener('click',explainFinancePeer,true);document.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key))explainFinancePeer(e)},true);
refreshFinancePeers();
