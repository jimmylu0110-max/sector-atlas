/* 財務小圖找公司：也認得「板塊虛擬公司」 */
function financeCompanyOf(y){return window.__ikSynthByYahoo?.(y)||uniqCompanies().find(c=>c.yahoo===y)}
/* Compact, source-backed financial charts and single-session price sparklines. */
const financeWindows=new Map();
/* 記住使用者習慣的財務圖時間長度（依指標＋月／季分別記），換股或重開頁面都沿用 */
let financeSpanPrefs={};try{financeSpanPrefs=JSON.parse(localStorage.getItem('atlas-finance-span-v1')||'{}')||{}}catch{}
function financeSpanKey(metric,basis){return String(metric).replace(/^[^|]*\|/,'')+'|'+(String(basis).startsWith('月')?'m':'q')}
function saveFinanceSpan(metric,basis,count,total){financeSpanPrefs[financeSpanKey(metric,basis)]=count>=total?'all':count;try{localStorage.setItem('atlas-finance-span-v1',JSON.stringify(financeSpanPrefs))}catch{}}
const financeSeriesPreferenceKey='atlas-finance-series-v1';
const financeSeriesDefaults={value:true,qoq:true,yoy:true,price:true,labels:true,revenuePeriod:'monthly'};
function normalizeFinanceSeriesPreferences(saved){return {...financeSeriesDefaults,...Object.fromEntries(Object.keys(financeSeriesDefaults).filter(k=>k!=='revenuePeriod'&&typeof saved?.[k]==='boolean').map(k=>[k,saved[k]])),revenuePeriod:saved?.revenuePeriod==='quarterly'?'quarterly':'monthly'}}
let financeSeriesPrefs=financeSeriesDefaults;
try{financeSeriesPrefs=normalizeFinanceSeriesPreferences(JSON.parse(localStorage.getItem(financeSeriesPreferenceKey)||'null'))}catch{}
function financeRevenueSwitch(co,key){return co.market==='TW'&&key==='monthlyRevenue'}
function financePlotKey(co,key){return financeRevenueSwitch(co,key)&&financeSeriesPrefs.revenuePeriod==='quarterly'?'quarterlyRevenue':key}

/* 財務圖「跟隨K線」：時間範圍跟著上方股價圖目前顯示的區間一起變 */
let financeFollowPrice=false;try{financeFollowPrice=localStorage.getItem('atlas-finance-follow-v1')==='1'}catch{}
function financePriceSpan(co){const ind=co?.synthetic&&co.groupId,chart=ind?document.querySelector(`.industry-kline[data-industry-kline="${CSS.escape(co.groupId)}"] .trade-chart`):document.querySelector('.stock-terminal .trade-chart'),st=chart&&typeof tradeChartStore!=='undefined'?tradeChartStore.get(chart.dataset.tradeChart):null;if(!st?.all?.length||(!ind&&typeof selectedCompany!=='undefined'&&selectedCompany&&co.yahoo!==selectedCompany))return null;const a=st.all[st.start],b=st.all[Math.min(st.all.length-1,st.start+st.count-1)];return a&&b?{from:a.date,to:b.date}:null}
function setFinanceFollow(on){financeFollowPrice=!!on;try{localStorage.setItem('atlas-finance-follow-v1',on?'1':'0')}catch{}document.querySelectorAll('.compact-finance-plot').forEach(p=>repaintFinancePlot(p))}
const financeFollowSigs=new Map();setInterval(()=>{if(!financeFollowPrice||document.hidden||typeof tradeChartStore==='undefined')return;
 for(const root of document.querySelectorAll('.stock-terminal,.industry-kline')){const chart=root.querySelector('.trade-chart'),st=chart&&tradeChartStore.get(chart.dataset.tradeChart),sig=st?[chart.dataset.tradeChart,st.start,st.count,st.all?.length].join('|'):'',key=root.matches('.industry-kline')?'ik:'+root.dataset.industryKline:'stock';if(financeFollowSigs.get(key)===sig)continue;
  if(typeof mobileInteractionBusy==='function'&&mobileInteractionBusy()&&!root.matches('.inspection-active'))continue;financeFollowSigs.set(key,sig);(key==='stock'?[...document.querySelectorAll('.compact-finance-plot')].filter(p=>!p.closest('.industry-kline')):root.querySelectorAll('.compact-finance-plot')).forEach(p=>repaintFinancePlot(p))}},400);
function financeWindow(co,key){
 const metric=financePlotKey(co,key),data=financeCardData(co,metric),n=data.rows.length,id=co.yahoo+'|'+metric;
 const periods=data.basis.startsWith('月')?24:8;
 const pref=financeSpanPrefs[financeSpanKey(metric,data.basis)],want=pref==='all'?n:(Number(pref)>0?Number(pref):periods);
 const saved=financeWindows.get(id)||{start:Math.max(0,n-want),count:Math.min(n,want)};
 let count=Math.max(Math.min(2,n),Math.min(n,saved.count)),start=Math.max(0,Math.min(n-count,saved.start));
 const span=financeFollowPrice?financePriceSpan(co):null,follow=!!span;
 if(span&&n){const monthly=data.basis.startsWith('月'),endLimit=new Date(Date.parse(span.to)+(monthly?31:92)*864e5).toISOString().slice(0,10);let a=data.rows.findIndex(r=>r.date>=span.from);if(a<0)a=n-1;let b=n-1;while(b>a&&data.rows[b].date>endLimit)b--;if(b-a+1<2)a=Math.max(0,b-1);start=a;count=b-a+1}
 return {...data,id,metric,start,count,total:n,follow,visible:data.rows.slice(start,start+count)};
}
function compactPointReadout(_co,_key,row,basis){
 if(!row)return '';
 if(basis.startsWith('月'))return `<b>${row.date.slice(0,7)} · 每月公告營收</b>`;
 const period=row.date.slice(0,4)+' Q'+Math.ceil(Number(row.date.slice(5,7))/3);
 return `<b>${period} · ${row.date} · ${basis==='TTM'?'近十二個月':'季度財報'}</b>`;
}
function financeMonthId(date){return Number(date.slice(0,4))*12+Number(date.slice(5,7))-1}
function financeMonthX(date,rows,{W,L,R,inset=4}){const first=financeMonthId(rows[0].date),last=financeMonthId(rows.at(-1).date);return last===first?L+inset:L+inset+(financeMonthId(date)-first)/(last-first)*(W-L-R-2*inset)}
function financeMonthlyPrices(co,rows){
 if(!rows.length)return [];const byMonth=new Map(),first=rows[0].date.slice(0,7),last=rows.at(-1).date.slice(0,7);
 for(const b of quoteFor(co)?.bars||[]){const month=b.date.slice(0,7),old=byMonth.get(month);if(finite(b.c)&&month>=first&&month<=last&&(!old||b.date>old.date))byMonth.set(month,{date:b.date,value:b.c})}
 return [...byMonth.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
function financePlotScale(values,top,bottom,{zero=false,padding=.1}={}){
 const lo=Math.min(...values,...(zero?[0]:[])),hi=Math.max(...values,...(zero?[0]:[])),pad=(hi-lo||Math.abs(hi)*.1||1)*padding;
 const min=zero&&lo===0&&hi>0?0:lo-pad,max=zero&&hi===0&&lo<0?0:hi+pad,y=v=>top+(max-v)/(max-min)*(bottom-top);
 return {y,ticks:[max,(max+min)/2,min]};
}
function financeGrowthPoints(all,visible,basis,kind){
 const monthly=basis.startsWith('月'),period=date=>monthly?financeMonthId(date):Math.floor(financeMonthId(date)/3),byPeriod=new Map(all.map(r=>[period(r.date)+'|'+(r.currency||''),r]));
 return visible.map(row=>{const lookup=(gap,reported)=>{
  const previous=byPeriod.get((period(row.date)-gap)+'|'+(row.currency||''));
  if(!finite(row.value)||kind==='rate')return null;
  if(previous&&finite(previous.value)){if(kind==='margin')return row.value-previous.value;return previous.value>0?(row.value/previous.value-1)*100:null}
  return monthly&&finite(row[reported])?row[reported]:null;
 };return {...row,qoq:lookup(1,'mom'),yoy:lookup(monthly?12:4,'yoy')}});
}
function financeGrowthLine(points,key,x,y,monthly){
 const gap=monthly?1:3,known=points.filter(p=>finite(p[key]));
 return `<g class="finance-growth-${key}"><path d="${known.map((p,i)=>`${i&&financeMonthId(p.date)-financeMonthId(known[i-1].date)===gap?'L':'M'}${x(p.date)},${y(p[key])}`).join(' ')}" fill="none" stroke="currentColor" stroke-width="1.8" ${key==='yoy'?'stroke-dasharray="4 2"':''}/>${known.map(p=>`<circle cx="${x(p.date)}" cy="${y(p[key])}" r="2.1" fill="currentColor"/>`).join('')}</g>`;
}
function financePriceOverlay(co,rows,dimensions){
 const prices=financeMonthlyPrices(co,rows);if(!prices.length)return '';
 const {W,R,H,T,B}=dimensions,scale=financePlotScale(prices.map(p=>p.value),T,H-B),y=scale.y,x=date=>financeMonthX(date,rows,dimensions);
 return `<g class="finance-month-overlay" pointer-events="none" aria-label="同月份最後交易日收盤價，右軸"><path d="${prices.map((p,i)=>`${i&&financeMonthId(p.date)-financeMonthId(prices[i-1].date)===1?'L':'M'}${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--finance-price-line)" stroke-width="2"/>${prices.map(p=>`<circle cx="${x(p.date)}" cy="${y(p.value)}" r="2" fill="var(--finance-price-line)"/>`).join('')}${scale.ticks.map(v=>`<text x="${W-R+6}" y="${y(v)+4}" class="finance-month-axis">${decimal(v,Math.max(...prices.map(p=>p.value))-Math.min(...prices.map(p=>p.value))<10?1:0)}</text>`).join('')}</g>`;
}
function financeInspectMonths(co,rows){return [...new Set(rows.map(r=>r.date.slice(0,7)).concat(financeMonthlyPrices(co,rows).map(p=>p.date.slice(0,7))))].sort()}
function financeGrowthValue(value,unit){return finite(value)?(value>0?'+':'')+decimal(value,2)+unit:'—'}
function financeMonthlyReadout(co,key,month,prepared){
 const metric=financePlotKey(co,key),{rows,basis}=prepared||financeCardData(co,metric),def=financeMetricDefs[metric],row=rows.find(r=>r.date.slice(0,7)===month),price=financeSeriesPrefs.price?financeMonthlyPrices(co,[{date:month+'-01'},{date:month+'-31'}])[0]:null;
 const monthly=basis.startsWith('月'),unit=def.kind==='margin'?' 百分點':'%',growth=def.kind!=='rate'&&row?financeGrowthPoints(rows,[row],basis,def.kind)[0]:null;
 const label=row?compactPointReadout(co,metric,row,basis):`<b>${esc(month)}</b>`;
 return label+(financeSeriesPrefs.value?(row?`<span>${esc(def.label.replace('季度',''))} ${decimal(row.value,2)}${def.unit} ${esc(row.currency||'')}</span>`:'<span>該月無對應財報</span>'):'')+(financeSeriesPrefs.price?`<span>月收盤價 ${price?'$'+decimal(price.value,2)+'（'+price.date+'）':'—'}</span>`:'')+(growth&&financeSeriesPrefs.qoq?`<span class="finance-growth-qoq">${monthly?'月增':'季增'} ${financeGrowthValue(growth.qoq,unit)}</span>`:'')+(growth&&financeSeriesPrefs.yoy?`<span class="finance-growth-yoy">年增 ${financeGrowthValue(growth.yoy,unit)}</span>`:'');
}
function compactFinancePlot(co,key){
 const v=financeWindow(co,key),rows=v.visible,def=financeMetricDefs[v.metric],monthly=v.basis.startsWith('月'),prefs=financeSeriesPrefs,W=460,L=51,R=48,T=13;
 const series=[['value','數值柱 · 左軸',def.color],...(def.kind==='rate'?[]:[['qoq',monthly?'月增':'季增','var(--finance-qoq-line)'],['yoy','年增','var(--finance-yoy-line)']]),['price','股價月線 · 右軸','var(--finance-price-line)'],['labels','柱上數字',null]];
 const choices=`<div class="finance-series-controls" role="group" aria-label="圖表顯示項目">${series.map(([id,label,color])=>`<label><input type="checkbox" data-finance-series="${id}" ${prefs[id]?'checked':''} ${id==='labels'&&!prefs.value?'disabled':''}>${color?`<i style="--curve-color:${color}"></i>`:''}${label}</label>`).join('')}</div>`;
 const switcher=financeRevenueSwitch(co,key)?`<div class="finance-period-controls" role="group" aria-label="營收期間"><button type="button" data-finance-period="monthly" aria-pressed="${prefs.revenuePeriod==='monthly'}">月營收</button><button type="button" data-finance-period="quarterly" aria-pressed="${prefs.revenuePeriod==='quarterly'}">季營收</button></div>`:'';
 const wrap=inner=>`<div class="compact-finance-plot" data-finance-symbol="${esc(co.yahoo)}" data-finance-key="${key}">${inner}</div>`;
 if(!rows.length)return wrap(switcher+choices+`<p class="data-note">${financialPointReadout(co,v.metric,null,v.basis)}</p>`);
 const growth=financeGrowthPoints(v.rows,rows,v.basis,def.kind),growthKeys=def.kind==='rate'?[]:['qoq','yoy'].filter(k=>prefs[k]);
 const growthValues=growth.flatMap(row=>growthKeys.map(k=>row[k]).filter(finite)),prices=prefs.price?financeMonthlyPrices(co,rows):[];
 const topPane=prefs.value||prices.length>0,growthPane=growthValues.length>0,topEnd=120,growthTop=topPane?143:T,growthEnd=growthTop+64,chartEnd=growthPane?growthEnd:topEnd,H=chartEnd+24;
 const slots=Math.max(1,financeMonthId(rows.at(-1).date)-financeMonthId(rows[0].date)+1),plotWidth=W-L-R,barW=Math.min(26,plotWidth/slots*(monthly?.64:1.25)),inset=rows.length===1?plotWidth/2:Math.max(4,barW/2+1);
 const dims={W,H:topEnd,T,B:0,L,R,inset},x=date=>financeMonthX(date,rows,dims);
 const top=prefs.value?financePlotScale(rows.map(r=>r.value),T,topEnd,{zero:true,padding:prefs.labels?.16:.08}):null;
 const growthAxis=growthPane?financePlotScale(growthValues,growthTop,growthEnd,{zero:true}):null;
 const grid=(scale,{suffix='',zero=false}={})=>scale.ticks.map(value=>`<line class="chart-grid" x1="${L}" x2="${W-R}" y1="${scale.y(value)}" y2="${scale.y(value)}"/><text x="${L-5}" y="${scale.y(value)+4}" text-anchor="end">${decimal(value,Math.abs(value)>=100?0:1)}${suffix}</text>`).join('')+(zero?`<line class="finance-zero-line" x1="${L}" x2="${W-R}" y1="${scale.y(0)}" y2="${scale.y(0)}"/>`:'');
 const bars=top?`<g class="finance-value-bars">${grid(top)}${rows.map(r=>{const cx=x(r.date),py=top.y(r.value),zero=top.y(0),label=prefs.labels&&rows.length<=12?`<text class="finance-bar-label" text-anchor="middle" x="${cx}" y="${r.value<0?Math.min(topEnd+9,py+10):py-3}">${decimal(r.value,Math.abs(r.value)>=100?0:2)}</text>`:'';return `<rect x="${cx-barW/2}" y="${Math.min(py,zero)}" width="${barW}" height="${Math.max(1,Math.abs(py-zero))}" rx="1.4" fill="${def.color}" fill-opacity=".65"><title>${r.date}：${decimal(r.value,2)}${def.unit}</title></rect>${label}`}).join('')}</g>`:'';
 const compare=growthAxis?`<g class="finance-growth-pane"><text class="finance-growth-unit" x="${L}" y="${growthTop-7}">變動（${def.kind==='margin'?'百分點':'%'}）</text>${grid(growthAxis,{zero:true})}${growthKeys.map(k=>financeGrowthLine(growth,k,x,growthAxis.y,monthly)).join('')}</g>`:'';
 const priceCurve=prices.length?financePriceOverlay(co,rows,dims):'';
 const months=prefs.price?financeInspectMonths(co,rows):rows.map(r=>r.date.slice(0,7)),hits=months.map((month,i)=>{const px=x(month+'-01'),left=i?(x(months[i-1]+'-01')+px)/2:L,right=i===months.length-1?W-R:(px+x(months[i+1]+'-01'))/2;return `<rect class="profit-hit" data-compact-point="${month}" data-point-x="${px}" tabindex="0" role="button" aria-label="查看 ${month} 圖表數值" x="${left}" y="${T}" width="${right-left}" height="${chartEnd-T}"/>`}).join('');
 const ticks=(rows.length===1?rows:[rows[0],rows.at(-1)]).map((row,i)=>`<text x="${x(row.date)}" y="${H-7}" text-anchor="${rows.length===1?'middle':i?'end':'start'}">${row.date.slice(0,7)}</text>`).join('');
 const graph=topPane||growthPane?`<svg class="compact-finance-svg" style="--finance-plot-aspect:${W}/${H}" viewBox="0 0 ${W} ${H}" aria-label="${esc(def.label)} ${v.basis}財務與股價圖">${bars}${priceCurve}${compare}${ticks}${hits}</svg><div class="compact-plot-readout">${financeMonthlyReadout(co,key,rows.at(-1).date.slice(0,7),v)}</div>`:'';
 const note=growthKeys.length&&!growthPane?'目前沒有可比較的同幣別期間。':!graph?'請勾選要顯示的系列。':'';
 return wrap(`<div class="compact-plot-tools"><span>${v.basis} · ${esc(rows[0].currency||'')} · ${v.count}/${v.total}期</span><div><button data-finance-follow class="finance-follow${v.follow?' on':''}" aria-pressed="${v.follow?'true':'false'}" title="時間範圍跟著上方股價圖一起變">跟隨K線</button><button data-finance-zoom="out" aria-label="縮小財務時間軸" ${v.count>=v.total?'disabled':''}>−</button><button data-finance-zoom="reset">全期</button><button data-finance-zoom="in" aria-label="放大財務時間軸" ${v.count<=2?'disabled':''}>＋</button></div></div>${switcher}${choices}${graph}${note?`<p class="data-note">${note}</p>`:''}`);
}
financialCardChart=function(co,key){return `<div class="finance-chart-title"><b>${financeRevenueSwitch(co,key)?'營收':financeMetricDefs[key].label.replace('季度','')}</b><div><button data-open-finance-overlay="${key}" data-overlay-symbol="${esc(co.yahoo)}" ${financeCardData(co,financePlotKey(co,key)).rows.length?'':'disabled'}>疊加K線</button><button data-close-financial>收合</button></div></div>${compactFinancePlot(co,key)}`};
financeMiniChart=compactFinancePlot;

function repaintFinancePlot(plot){
 const co=financeCompanyOf(plot.dataset.financeSymbol);if(!co||!plot.isConnected)return;
 const date=plot.dataset.inspectedDate;delete plot.dataset.inspectedDate;const holder=document.createElement('div');holder.innerHTML=compactFinancePlot(co,plot.dataset.financeKey);plot.innerHTML=holder.firstElementChild.innerHTML;if(date)showCompactPoint(plot.querySelector(`[data-compact-point="${date}"]`));
}
function adjustFinanceWindow(plot,factor,anchor=.5,shift=0){
 const co=financeCompanyOf(plot.dataset.financeSymbol);if(!co)return;
 let v=financeWindow(co,plot.dataset.financeKey);
 if(v.follow){financeWindows.set(v.id,{start:v.start,count:v.count});financeFollowPrice=false;try{localStorage.setItem('atlas-finance-follow-v1','0')}catch{}document.querySelectorAll('.compact-finance-plot').forEach(p=>p!==plot&&repaintFinancePlot(p));v=financeWindow(co,plot.dataset.financeKey)}if(!v.total)return;
 const count=factor===0?v.total:Math.max(Math.min(2,v.total),Math.min(v.total,Math.round(v.count*factor)));
 const start=factor===0?0:Math.max(0,Math.min(v.total-count,Math.round(v.start+v.count*anchor-count*anchor+shift)));
 financeWindows.set(v.id,{count,start});saveFinanceSpan(v.metric,v.basis,count,v.total);repaintFinancePlot(plot);
}
function showCompactPoint(point){
 const plot=point?.closest('.compact-finance-plot');if(!plot)return;
 const co=financeCompanyOf(plot.dataset.financeSymbol),key=plot.dataset.financeKey;
 const date=point.dataset.compactPoint;if(plot.dataset.inspectedDate===date)return;plot.dataset.inspectedDate=date;
 plot.querySelector('.compact-plot-readout').innerHTML=financeMonthlyReadout(co,key,date.slice(0,7));
 const svg=plot.querySelector('svg'),x=Number(point.getAttribute('data-point-x')??(Number(point.getAttribute('x'))+Number(point.getAttribute('width'))/2));
 let cross=svg?.querySelector('.finance-hover-cross');if(svg&&!cross){cross=document.createElementNS('http://www.w3.org/2000/svg','line');cross.setAttribute('class','finance-hover-cross');cross.setAttribute('y1',point.getAttribute('y'));cross.setAttribute('y2',Number(point.getAttribute('y'))+Number(point.getAttribute('height')));svg.append(cross)}if(cross){cross.setAttribute('x1',x);cross.setAttribute('x2',x)}
 plot.querySelectorAll('[data-compact-point]').forEach(el=>el.classList.toggle('selected',el===point));
}
document.addEventListener('click',e=>{
 const period=e.target.closest('[data-finance-period]');if(period){changeFinanceSeriesPreference('revenuePeriod',period.dataset.financePeriod,period);return}
 const zoom=e.target.closest('[data-finance-zoom]'),overlay=e.target.closest('[data-open-finance-overlay]');
 const follow=e.target.closest('[data-finance-follow]');if(follow){setFinanceFollow(!financeFollowPrice);return}
 if(zoom){adjustFinanceWindow(zoom.closest('.compact-finance-plot'),zoom.dataset.financeZoom==='reset'?0:zoom.dataset.financeZoom==='in'?.65:1.6);return}
 if(overlay){
  const co=financeCompanyOf(overlay.dataset.overlaySymbol);if(!co)return;
  const key=financePlotKey(co,overlay.dataset.openFinanceOverlay);active=co.groupId;selectedCompany=co.yahoo;financePreviewMetric=key;
  if(analysisCompany()?.yahoo!==co.yahoo)renderPanel();
  activateFinancialComparison();chooseAnalysisOverlay('finance:'+key);drawMap();renderMomentumBoard();
 }
 showCompactPoint(e.target.closest('[data-compact-point]'));
});
function changeFinanceSeriesPreference(key,value,control){
 financeSeriesPrefs=normalizeFinanceSeriesPreferences({...financeSeriesPrefs,[key]:value});
 try{localStorage.setItem(financeSeriesPreferenceKey,JSON.stringify(financeSeriesPrefs))}catch{}
 const parent=control.closest('.compact-finance-plot'),restore=document.activeElement===control;
 for(const plot of document.querySelectorAll('.compact-finance-plot')){
  if(key==='revenuePeriod'&&plot.dataset.financeKey!=='monthlyRevenue')continue;
  repaintFinancePlot(plot);
  const title=plot.previousElementSibling?.querySelector('[data-open-finance-overlay]'),co=financeCompanyOf(plot.dataset.financeSymbol);
  if(title&&co)title.disabled=!financeCardData(co,financePlotKey(co,plot.dataset.financeKey)).rows.length;
 }
 if(restore)parent?.querySelector(key==='revenuePeriod'?`[data-finance-period="${value}"]`:`[data-finance-series="${key}"]`)?.focus({preventScroll:true});
}
document.addEventListener('change',e=>{const control=e.target.closest('[data-finance-series]');if(control)changeFinanceSeriesPreference(control.dataset.financeSeries,control.checked,control)});
/* Hover reads the nearest fiscal observation without rebuilding the chart. */
let financeHoverFrame=0,financeHoverPoint=null;
document.addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse'||e.buttons)return;const svg=e.target.closest('.compact-finance-svg');if(!svg)return;
 const points=[...svg.querySelectorAll('[data-compact-point]')];if(!points.length)return;
 const matrix=svg.getScreenCTM?.();let x;
 if(matrix){const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;x=p.matrixTransform(matrix.inverse()).x}else{const box=svg.getBoundingClientRect();x=(e.clientX-box.left)/Math.max(1,box.width)*460}
 financeHoverPoint=points.reduce((best,p)=>Math.abs(Number(p.getAttribute('data-point-x')??(Number(p.getAttribute('x'))+Number(p.getAttribute('width'))/2))-x)<Math.abs(Number(best.getAttribute('data-point-x')??(Number(best.getAttribute('x'))+Number(best.getAttribute('width'))/2))-x)?p:best);
 if(!financeHoverFrame)financeHoverFrame=requestAnimationFrame(()=>{financeHoverFrame=0;if(financeHoverPoint?.isConnected)showCompactPoint(financeHoverPoint)});
},{passive:true});
document.addEventListener('focusin',e=>{const point=e.target.closest('[data-compact-point]');if(point)showCompactPoint(point)});
document.addEventListener('keydown',e=>{const point=e.target.closest('[data-compact-point]');if(point&&['Enter',' '].includes(e.key)){e.preventDefault();showCompactPoint(point)}});
document.addEventListener('wheel',e=>{
 const svg=e.target.closest('.compact-finance-svg'),plot=svg?.closest('.compact-finance-plot');if(!plot)return;
 e.preventDefault();e.stopPropagation();const box=svg.getBoundingClientRect();adjustFinanceWindow(plot,e.deltaY>0?1.3:.7,Math.max(0,Math.min(1,(e.clientX-box.left)/box.width)));
},{passive:false,capture:true});
let financeGesture=null,financeClickUntil=0;
document.addEventListener('pointerdown',e=>{
 const svg=e.target.closest('.compact-finance-svg'),plot=svg?.closest('.compact-finance-plot');if(!plot||e.button!==0)return;
 e.stopPropagation();if(financeGesture&&financeGesture.plot!==plot)return;
 if(!financeGesture)financeGesture={plot,pointers:new Map(),moved:false,point:e.target.closest('[data-compact-point]')};
 financeGesture.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});plot.setPointerCapture(e.pointerId);financeGesture.distance=null;
},{capture:true});
document.addEventListener('pointermove',e=>{
 const g=financeGesture,old=g?.pointers.get(e.pointerId);if(!old)return;
 e.preventDefault();e.stopPropagation();g.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 const pts=[...g.pointers.values()];
 if(pts.length===2){const distance=Math.hypot(pts[1].x-pts[0].x,pts[1].y-pts[0].y);if(g.distance&&Math.abs(distance-g.distance)>16){adjustFinanceWindow(g.plot,g.distance/distance);g.moved=true;g.distance=distance}else if(!g.distance)g.distance=distance;}
 else {const co=financeCompanyOf(g.plot.dataset.financeSymbol),v=financeWindow(co,g.plot.dataset.financeKey),width=g.plot.getBoundingClientRect().width;g.dx=(g.dx||0)+e.clientX-old.x;const shift=Math.trunc(-g.dx/width*v.count);if(shift){adjustFinanceWindow(g.plot,1,.5,shift);g.dx=0;g.moved=true}}
},{passive:false,capture:true});
function finishFinancePointer(e){const g=financeGesture;if(!g?.pointers.has(e.pointerId))return;g.pointers.delete(e.pointerId);if(g.plot.hasPointerCapture(e.pointerId))g.plot.releasePointerCapture(e.pointerId);if(g.moved)financeClickUntil=Date.now()+300;else if(e.type!=='pointercancel'&&g.point?.isConnected)showCompactPoint(g.point);if(!g.pointers.size)financeGesture=null;g.distance=null}
document.addEventListener('pointerup',finishFinancePointer,true);document.addEventListener('pointercancel',finishFinancePointer,true);
document.addEventListener('click',e=>{if(Date.now()<financeClickUntil&&e.target.closest('.compact-finance-plot')){e.preventDefault();e.stopImmediatePropagation()}},true);

const retainedMinuteRows=new Map();
try{const saved=JSON.parse(localStorage.getItem('atlas-minute-history-v1')||'null');if(saved&&Date.now()-saved.savedAt<4*86400000)for(const [symbol,row]of saved.rows||[])if(row?.sessionDate&&Array.isArray(row.series))retainedMinuteRows.set(symbol,row)}catch{}
function saveMinuteHistory(){try{localStorage.setItem('atlas-minute-history-v1',JSON.stringify({savedAt:Date.now(),rows:[...retainedMinuteRows].slice(-100)}))}catch{}}

function retainMinuteHistory(symbol,row){
 if(!row?.sessionDate)return retainedMinuteRows.get(symbol)||row;
 const old=retainedMinuteRows.get(symbol);
 if(old?.sessionDate>row.sessionDate)return old;
 const same=old?.sessionDate===row.sessionDate,points=new Map();
 for(const p of [...(same?old.series||[]:[]),...(row.series||[])])if(finite(p.price)&&finite(p.minute)&&p.minute>=0&&p.minute<=390)points.set(p.minute,p);
 const merged={...(same?old:{}),...row,series:[...points.values()].sort((a,b)=>a.minute-b.minute)};
 if(same&&old.asOf>row.asOf)for(const k of ['price','asOf','status','currentVolume','changePct'])merged[k]=old[k];
 retainedMinuteRows.set(symbol,merged);return merged;
}
// 日內線縱軸統一：所有已取得分時的股票，取「離平盤最遠的幅度」最大者當共同範圍（至少 ±1%），各檔可直接比較高低
let intradayClipSeq=0,intradaySpanCache={at:0,v:2};
// 每分鐘的最高、最低也算進共同範圍，短暫碰到漲跌停的那一下不會被裁掉
function intradayCommonSpan(){if(Date.now()-intradaySpanCache.at<2000)return intradaySpanCache.v;let m=1;try{for(const k of Object.keys(intradayVolume||{})){const l=intradayVolume[k],ref=l?.previousClose;if(!(ref>0))continue;for(const p of l.series||[])for(const v of [p.price,p.high,p.low])if(Number.isFinite(v)){const d=Math.abs(v/ref-1)*100;if(d>m&&d<11)m=d}}}catch{}intradaySpanCache={at:Date.now(),v:m*1.08};return intradaySpanCache.v}
function intradayPriceCell(co){
 const live=retainMinuteHistory(co.yahoo,intradayVolume[co.yahoo]),q=quoteFor(co),metric=liveMetric(co,q),series=(live?.series||[]).filter(p=>finite(p.price)&&finite(p.minute));
 const price=metric.price,pricePair=`<span class="quote-pair"><b data-pair-price>${decimal(price,2)}</b><span data-pair-change class="${Number.isFinite(metric.change)?tone(metric.change):'neutral'}">${Number.isFinite(metric.change)?signed(metric.change):'—'}</span></span>`;
 const observation=typeof dailyLimitLive==='function'?dailyLimitLive(co.yahoo):live;const stamp=observation?.sessionDate&&finite(observation?.asOf)?observation.sessionDate+' '+new Date(observation.asOf*1000).toLocaleTimeString('zh-TW',{timeZone:'Asia/Taipei',hour12:false}):q?.date||'待取得';
 if(!series.length)return `<td class="rank-price-cell">${pricePair}<span class="intraday-spark intraday-placeholder" aria-hidden="true"></span><small class="intraday-empty" title="${esc(stamp)} · 分時資料待來源回傳">${esc(stamp)} · 分時待回傳</small></td>`;
 const limits=co.market==='TW'&&observation?.sessionDate===live.sessionDate&&(!observation.limitSessionDate||observation.limitSessionDate===live.sessionDate)&&finite(observation.limitUp)&&finite(observation.limitDown)&&observation.limitUp>observation.limitDown&&observation.limitDown>0?[observation.limitUp,observation.limitDown]:[];
 const tail=co.market==='TW'?intradayLivePoint(live,observation,series):null,plot=intradayPlotSeries(series,tail),eps=.00001;
 const highOf=p=>finite(p.high)?Math.max(p.high,p.price):p.price,lowOf=p=>finite(p.low)?Math.min(p.low,p.price):p.price;
 const sameDay=observation?.sessionDate===live.sessionDate,dayHigh=Math.max(...plot.map(highOf),sameDay&&finite(observation?.sessionHigh)?observation.sessionHigh:-Infinity),dayLow=Math.min(...plot.map(lowOf),sameDay&&finite(observation?.sessionLow)?observation.sessionLow:Infinity);
 const touchUp=limits.length&&dayHigh>=limits[0]-eps,touchDown=limits.length&&dayLow<=limits[1]+eps;
 const ref=live.previousClose,lo=Math.min(...plot.map(lowOf)),hi=Math.max(...plot.map(highOf)),span=finite(ref)?intradayCommonSpan():null,pad=Math.max((hi-lo)*.08,Math.abs(hi)*.0004,0.005);
 let min=finite(ref)?ref*(1-span/100):lo-pad,max=finite(ref)?ref*(1+span/100):hi+pad;
 // 碰過漲停／跌停時，那條紅／綠線一定畫得出來
 if(touchUp&&limits[0]>max)max=limits[0];if(touchDown&&limits[1]<min)min=limits[1];
 const inRange=v=>finite(v)&&v>=min-eps&&v<=max+eps,W=144,H=40,x=m=>3+m/(co.market==='TW'?270:390)*(W-6),y=p=>Math.max(1,Math.min(H-1,3+(max-p)/(max-min)*(H-6))),color=finite(ref)?(plot.at(-1).price>=ref?'var(--rise)':'var(--fall)'):'var(--muted)';
 const shownAt=tail?tail.time:live.asOf,asOf=finite(shownAt)?new Date(shownAt*1000).toLocaleTimeString('zh-TW',{timeZone:co.market==='TW'?'Asia/Taipei':'America/New_York',hour12:false,hour:'2-digit',minute:'2-digit',second:'2-digit'}):'—';
 const path=plot.map((p,i)=>`${!i||p.minute-plot[i-1].minute>5?'M':'L'}${x(p.minute).toFixed(1)},${y(p.price).toFixed(1)}`).join(' ');
 const gaps=plot.slice(1).map((p,i)=>p.minute-plot[i].minute>5?`<path d="M${x(plot[i].minute)},${y(plot[i].price)} L${x(p.minute)},${y(p.price)}" fill="none" stroke="var(--muted)" stroke-dasharray="2 2" stroke-width="1" vector-effect="non-scaling-stroke"><title>此段分鐘資料不完整，虛線僅連接已知價格</title></path>`:'').join('');
 // 每分鐘的最高到最低畫成淡色細線：一分鐘內短暫衝上漲停也看得到
 const band=plot.filter(p=>highOf(p)-lowOf(p)>eps).map(p=>`M${x(p.minute).toFixed(1)},${y(highOf(p)).toFixed(1)}V${y(lowOf(p)).toFixed(1)}`).join('');
 const clock=p=>{const m=540+p.minute;return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`};
 const touchMark=(hit,v,cls,word)=>{if(!hit||!inRange(v))return'';const at=plot.find(p=>cls==='rise'?highOf(p)>=v-eps:lowOf(p)<=v+eps)||plot.at(-1);return `<circle cx="${x(at.minute).toFixed(1)}" cy="${y(v).toFixed(1)}" r="2.4" fill="var(--${cls})" stroke="var(--bg,#111)" stroke-width=".8" vector-effect="non-scaling-stroke"><title>${word} ${decimal(v,2)}${plot.find(p=>cls==='rise'?highOf(p)>=v-eps:lowOf(p)<=v+eps)?' · 約 '+clock(at)+' 首次碰到':' · 官方當日最高／最低已碰到，分鐘資料缺這一段'}</title></circle>`};
 const clipId='ic'+(++intradayClipSeq),baseline=y(ref);
 const signPaint=finite(ref)?`<defs><clipPath id="${clipId}u"><rect x="0" y="-5" width="${W}" height="${baseline+5}"/></clipPath><clipPath id="${clipId}d"><rect x="0" y="${baseline}" width="${W}" height="${H-baseline+5}"/></clipPath></defs>`:'';
 const last=plot.at(-1);

 return `<td class="rank-price-cell">${pricePair}<svg class="intraday-spark" preserveAspectRatio="none" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(co.name)} ${live.sessionDate}單日分時價格，來源可能延遲"><title>${live.sessionDate} · 每分鐘價格（淡色細線為該分鐘最高到最低）${tail?' · 最後一點為官方即時成交價':''} · 來源可能延遲${span?` · 縱軸統一為平盤 ±${span.toFixed(1)}%`:''}</title>${inRange(ref)?`<line x1="0" x2="${W}" y1="${y(ref)}" y2="${y(ref)}" stroke="var(--sub)" stroke-dasharray="3 3" opacity=".6" vector-effect="non-scaling-stroke"/>`:''}${limits.map((v,i)=>inRange(v)?`<line x1="0" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="${i?'var(--fall)':'var(--rise)'}" stroke-dasharray="5 3" opacity=".8"><title>${i?'跌停':'漲停'} ${decimal(v,2)}</title></line>`:'').join('')}${signPaint}${band?`<path d="${band}" fill="none" stroke="var(--sub)" stroke-width="1" opacity=".45" vector-effect="non-scaling-stroke"/>`:''}${gaps}${finite(ref)?`<path d="${path}" fill="none" stroke="var(--rise)" clip-path="url(#${clipId}u)" stroke-width="1.2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/><path d="${path}" fill="none" stroke="var(--fall)" clip-path="url(#${clipId}d)" stroke-width="1.2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>`:`<path d="${path}" fill="none" stroke="${color}" stroke-width="1.2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>`}${touchMark(touchUp,limits[0],'rise','碰到漲停')}${touchMark(touchDown,limits[1],'fall','碰到跌停')}<circle cx="${x(last.minute)}" cy="${y(last.price)}" r="1.8" fill="${color}"/></svg><small>${esc(live.sessionDate)} ${asOf} · ${tail?(observation.status==='closed'?'收盤':observation.status==='stale'?'報價延遲':'官方報價'):live.status==='closed'?'收盤':live.status==='stale'?'資料稍舊':'可能延遲'}</small></td>`;
}
// 官方每 5 秒的成交價放在它自己的那一分鐘，讓線的終點和旁邊的價格、漲停燈一致
function intradayLivePoint(live,observation,series){
 if(!observation||observation.sessionDate!==live.sessionDate||!finite(observation.price)||!finite(observation.asOf)||observation.status==='preopen')return null;
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(observation.asOf*1000)).map(x=>[x.type,x.value])),minute=Math.min(270,Number(parts.hour)*60+Number(parts.minute)-540),last=series.at(-1);
 if(!(minute>=0)||last&&(minute<last.minute||finite(last.time)&&observation.asOf<last.time))return null;
 return {minute,price:observation.price,time:observation.asOf,official:true};
}
function intradayPlotSeries(series,tail){
 if(!tail)return series;const last=series.at(-1),hl=p=>[finite(p?.high)?p.high:p?.price,finite(p?.low)?p.low:p?.price];
 if(last&&last.minute===tail.minute){const [h,l]=hl(last);return [...series.slice(0,-1),{...last,price:tail.price,high:Math.max(h,tail.price),low:Math.min(l,tail.price),official:true}]}
 return [...series,{...tail,high:tail.price,low:tail.price}];
}
const compactRankingCells=rankingCells;
const compactRankingSortValue=rankingSortValue;
rankingSortValue=function(co,key,item={}){if(key==='price')return liveMetric(co,quoteFor(co)).price;return compactRankingSortValue(co,key,item)};
rankingCells=function(co){
 let html=compactRankingCells(co).replace(/^<td>[\s\S]*?<\/td>/,intradayPriceCell(co));
 html=html.replace('<small>破60MA</small>','');
 if(technicalDetail(co).weak)html=html.replace(/(<td class="breakout-cell[^>]*>)([\s\S]*?)(<\/td>)/,(_,start,body,end)=>start+body+'<small class="broken-season">季線下方 · 破60MA</small>'+end);
 return html;
};
const compactOverlay=applyFinancialOverlay;
applyFinancialOverlay=function(co){
 compactOverlay(co);
 if(analysisOverlay?.startsWith('finance:')){const data=financeCardData(co,analysisOverlay.slice(8)),legend=$('.stock-terminal .finance-overlay-legend');if(legend&&!legend.classList.contains('unavailable'))legend.insertAdjacentHTML('beforeend',`<small>${data.basis} · 財報期末定位</small>`)}
};
renderMomentumBoard();if(active)renderPanel();
