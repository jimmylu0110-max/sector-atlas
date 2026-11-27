/* Evidence-backed report layout; views filter observations, never fabricate forecasts. */
let companyReportMode='full';
const companyReportLabels={basic:'基本',chips:'籌碼',theme:'新聞／題材',technical:'技術'};
function companyReportFacts(facts,mode=companyReportMode){
 const allowed=mode==='near'?['chips','technical']:mode==='mid'?['basic','theme']:Object.keys(companyReportLabels),seen=new Set();
 return facts.filter(f=>allowed.includes(f.category)&&typeof f.good==='boolean'&&f.body&&(/\d/.test(f.body)||f.category==='theme'&&f.source&&f.date)).filter(f=>{const id=f.category+'|'+f.head+'|'+f.body;if(seen.has(id))return false;seen.add(id);return true}).sort((a,b)=>Number(!!b.critical)-Number(!!a.critical)||Object.keys(companyReportLabels).indexOf(a.category)-Object.keys(companyReportLabels).indexOf(b.category));
}
const companyNewsCache=new Map(),companyNewsPending=new Set();
function classifyCompanyNews(row){
 const title=row.title||'',negative=/(取消訂單|砍單|下修|衰退|虧損|停產|失去訂單|訴訟|制裁|禁令|延後投產|需求疲弱)/.test(title),positive=/(接獲|獲得訂單|拿下訂單|訂單滿|上修|認證通過|通過認證|量產|擴產|新產品|新技術|營收創高|獲利創高|獲利成長)/.test(title);
 if(negative===positive||/(並非|不會|否認|未證實|謠言)/.test(title))return null;
 const critical=/(取消訂單|砍單|上修|下修|制裁|禁令|認證通過|通過認證|獲利創高)/.test(title);
 return {...row,category:'theme',good:positive,critical,head:title,body:'新聞標題事件訊號；'+(critical?'可能改變訂單、獲利或市場規模預期。':'觀察是否轉為實際出貨與獲利。')+'不等於已證實的財務影響。'};
}
function companyNewsAssessment(co){
 const data=companyNewsCache.get(co.yahoo);if(data?.status!=='ok'||!Array.isArray(data.rows))return {score:null,facts:[],status:'unavailable'};
 if(!data.rows.length)return {score:null,facts:[],status:'empty'};
 const facts=industryNewsFilter(data.rows,companyIndustryDetail(co)).map(classifyCompanyNews).filter(Boolean).slice(0,8),delta=facts.reduce((sum,r)=>sum+(r.good?1:-1)*(r.critical?10:5),0);
 return {score:Math.max(0,Math.min(100,50+delta)),facts,status:'ok'};
}
function loadCompanyNews(co){
 const previous=companyNewsCache.get(co?.yahoo),age=Date.now()-Date.parse(previous?.fetchedAt||'');
 if(!co||co.market!=='TW'||companyNewsPending.has(co.yahoo)||(previous&&age<(previous.status==='ok'?1800000:60000)))return;
 companyNewsPending.add(co.yahoo);return fetch('/api/company-news?symbol='+encodeURIComponent(co.symbol)+'&name='+encodeURIComponent(co.name),{signal:AbortSignal.timeout(30000)}).then(r=>r.json()).then(data=>{if(data.status==='ok')companyNewsCache.set(co.yahoo,data);else if(companyNewsCache.get(co.yahoo)?.status!=='ok')companyNewsCache.set(co.yahoo,{status:'unavailable',fetchedAt:new Date().toISOString()});refreshCompanyReport(co);refreshInlineCompanyScores(co);if(typeof scheduleWeightedRankingRefresh==='function')scheduleWeightedRankingRefresh()}).catch(()=>{if(companyNewsCache.get(co.yahoo)?.status!=='ok')companyNewsCache.set(co.yahoo,{status:'unavailable',fetchedAt:new Date().toISOString()})}).finally(()=>companyNewsPending.delete(co.yahoo));
}
function refreshInlineCompanyScores(co){for(const host of document.querySelectorAll('[data-company]'))if(host.dataset.company===co.yahoo){const score=host.querySelector('.inline-company-scores')||host.parentElement?.querySelector('.inline-company-scores');if(score)score.outerHTML=inlineCompanyScores(co)}}
function companyReportScores(co){
 const news=companyNewsAssessment(co),industry=companyIndustryDetail(co),scores={basic:quality(co),industry:industry.score,chips:chipScore(co),technical:technical(co),news:news.score};
 return {...weightedComposition(scores,news.status),industry};
}
function detailedScoreTable(title,detail){const rows=detail?.rows||[];return `<details class="score-component-detail"><summary>${esc(title)} · ${decimal(detail?.score,1)}／100</summary>${rows.length?`<table class="score-audit"><thead><tr><th>子項</th><th>得分／上限</th><th>實際依據</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.name)}</td><td>${decimal(r.value,1)}／${r.max}</td><td>${esc(r.evidence)}${r.source?` · <a href="${esc(r.source)}" target="_blank" rel="noopener">依據</a>`:''}</td></tr>`).join('')}</tbody></table>`:''}<p>${esc(detail?.reason||'資料未取得')}</p>${detail?.date?`<small>資料日 ${esc(detail.date)}</small>`:''}</details>`}
function basicScoreDetail(co){const p=(typeof sharedWeightedRows!=="undefined"?sharedWeightedRows.get(co.yahoo)?.basicPoint:null)||basicFinancialPoint(fundamentals[co.yahoo]);const definitions=[['營業利益率','OperatingIncome',40,30],['淨利率','NetIncome',30,20],['營運現金流／營收','OperatingCashFlow',30,25]],rows=definitions.map(([name,key,max,threshold],i)=>{const observation=p?.rates[i];return {name,max,value:finite(observation)?max*Math.max(0,Math.min(1,observation/threshold)):null,evidence:finite(observation)?`${decimal(observation,2)}%；${threshold}%以上滿分`:'同期間財務資料未齊'}});return{score:p?.score,rows,date:p?.date,reason:'財務體質規則分；三項須同期間且完整，不代表產業間估值便宜程度。'};}
function supplementaryChipEvidence(co){const history=(ownership.series?.[co.symbol]||[]).slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))),last=history.at(-1)||ownership.rows?.[co.symbol],previous=history.at(-2),main=mainForceRows.get(co.yahoo),rows=[];
 for(const [key,label]of [['over400','400張以上持股'],['over1000','1,000張以上持股']])if(finite(last?.[key]))rows.push([label,decimal(last[key],2)+'%',finite(previous?.[key])?'週變化 '+decimal(last[key]-previous[key],2)+'個百分點':'單期快照',last.date||last.asOfDate]);
 if(finite(main?.value))rows.push(['分點買賣超',decimal(main.value,0)+'張','前15大買超－前15大賣超券商',main.date]);
 return rows.length?`<details class="score-component-detail"><summary>大戶／分點補充證據</summary><table class="score-audit"><tbody>${rows.map(row=>`<tr>${row.map(v=>`<td>${esc(v||'—')}</td>`).join('')}</tr>`).join('')}</tbody></table><small>週持股與盤後分點不併入法人分數；400張級距已包含1,000張，不能相加。</small></details>`:'';}
function companyScoreAudit(co){const report=companyReportScores(co),news=companyNewsCache.get(co.yahoo),assessment=companyNewsAssessment(co),rows=[['industry','產業',report.weights.industry,report.industry?.date,'同業月營收與季度營益率'],['basic','基本',report.weights.basic,report.sourceDates?.basic||basicFinancialPoint(fundamentals[co.yahoo])?.date,'近四季財報'],['chips','籌碼',report.weights.chips,chipDetail(co).date,'TWSE／TPEx法人日報'],['technical','技術',report.weights.technical,technicalDetail(co).date,'股價K線與量比'],['news','新聞',report.weights.news,news?.fetchedAt?.slice(0,10),news?.status==='ok'?(news.rows.length+'則近30日來源標題'):'來源未取得']];return `<table class="score-audit"><thead><tr><th>項目</th><th>原分</th><th>權重</th><th>加權貢獻</th><th>資料日／來源</th></tr></thead><tbody>${rows.map(([key,label,w,date,source])=>`<tr><td>${label}</td><td>${decimal(report.scores[key],1)}</td><td>${decimal(w*100,2)}%</td><td>${decimal(finite(report.scores[key])?report.scores[key]*w:null,1)}</td><td>${esc(report.sourceDates?.[key]||date||'未取得')} · ${esc(source)}</td></tr>`).join('')}</tbody></table>${detailedScoreTable('產業景氣3項',report.industry||companyIndustryDetail(co))}${detailedScoreTable('基本面3項',basicScoreDetail(co))}${detailedScoreTable('技術面11項',technicalDetail(co))}${detailedScoreTable('籌碼面6項',chipDetail(co))}${supplementaryChipEvidence(co)}<details class="score-component-detail"><summary>新聞事件計分 · ${decimal(assessment.score,1)}／100</summary><p>中性50分，一般事件±5、重大事件±10；近30日標題規則，上下限0／100。</p>${(assessment.facts||[]).map(f=>`<p>${esc(f.good?'+':'−')}${f.critical?'10':'5'} · ${esc(f.head)} · ${esc(f.date||'')}</p>`).join('')||'<small>沒有符合規則的事件，或來源尚未取得。</small>'}</details>`}
const scoreDetailDialog=document.createElement('dialog');scoreDetailDialog.className='score-detail-dialog';document.body.append(scoreDetailDialog);
document.addEventListener('click',e=>{const b=e.target.closest('[data-score-detail]');if(b){e.preventDefault();e.stopImmediatePropagation();const co=companyForSymbol(b.dataset.scoreDetail);if(!co)return;scoreDetailDialog.innerHTML=`<header><b>${esc(co.name)} ${esc(co.symbol)} · 評分明細</b><button type="button" data-score-detail-close aria-label="關閉評分明細">×</button></header>${companyReportScore(co)}`;scoreDetailDialog.showModal();scoreDetailDialog.querySelector('.report-score-rules').open=true;const key=b.dataset.scoreDimension;for(const d of scoreDetailDialog.querySelectorAll('.score-component-detail'))if(key==='technical'&&d.firstElementChild.textContent.startsWith('技術')||key==='chips'&&d.firstElementChild.textContent.startsWith('籌碼'))d.open=true;return}if(e.target.closest('[data-score-detail-close]')||e.target===scoreDetailDialog)scoreDetailDialog.close();},true);
function companyReportScore(co){
 if(!co)return '';const {scores,coverage,subtotal,total,weights,newsStatus}=companyReportScores(co);
 return `<div class="report-total"><div><small>${finite(total)?'加權總分':'已取得項目加權分'}</small><strong>${decimal(finite(total)?total:subtotal,1)}<span>／${Math.round(coverage)}</span></strong></div><p>${Object.entries({basic:'基本',industry:'產業',chips:'籌碼',technical:'技術',news:'新聞'}).map(([k,label])=>label+decimal(weights[k]*100,2)+'%').join(' ＋ ')}${newsStatus==='empty'?' · 查無近期新聞，已按比例分配':''}</p><div class="report-sub-scores">${Object.entries({basic:'基本面',industry:'產業景氣',chips:'籌碼',technical:'技術',news:'新聞'}).map(([key,label])=>`<span>${label} <b>${decimal(scores[key],1)}</b></span>`).join('')}</div><details class="report-score-rules"><summary>評分依據與紀錄</summary>${companyScoreAudit(co)}技術11項、籌碼6項，分數保留一位小數。跌破60MA的技術分最高25分，動能榜排除進攻。新聞為近30日標題事件規則分：50為中性，一般事件±5、重大事件±10，上限100下限0。訂單、認證、產能與展望事件可能影響基本面想像空間，但不作獲利預測。查詢成功且近30日新聞為零，新聞5%依35:20:25:15分配給其餘四項。有新聞但無方向訊號為50分；來源失敗不給分、不調權重。產業景氣採同業營收成長、成長家數比例與營益率改善；不以題材文字直接加分。其餘缺項不補零、不重分配權重；總分亦可在排行榜點「加權總分」排序；動能榜預設仍依技術40%＋籌碼24%＋延續性16%＋大戶持股位階20%。</details></div>`;
}
function groupedCompanyFactors(rows){
 return [true,false].map(good=>{
 const items=rows.filter(f=>f.good===good);if(!items.length)return '';
 return `<section class="factor-direction ${good?'factor-positive':'factor-negative'}"><h3>${good?'正向因素':'負向因素'}</h3>${Object.entries(companyReportLabels).map(([key,label])=>{const group=items.filter(f=>f.category===key);if(!group.length)return '';return `<article class="factor-report-item" data-factor-category="${key}"><span class="factor-tag factor-${key}">${label}</span>${group.map(f=>`<div class="factor-evidence"><div class="factor-report-title">${f.critical?'<span class="factor-report-dot factor-major" title="重大影響訊號"></span>':''}<b>${esc(f.head)}</b></div><p>${esc(f.body)}</p><small class="factor-date">${esc(f.date||'來源未提供日期')}${f.source?` · <a href="${esc(f.source)}" target="_blank" rel="noopener">${esc(f.publisher||'來源')}</a>`:''}</small></div>`).join('')}</article>`}).join('')}</section>`;
 }).join('');
}

factorGroups=function(facts,co){
 loadCompanyNews(co);const rows=companyReportFacts([...facts,...companyNewsAssessment(co).facts]),dates=rows.map(f=>f.date).filter(Boolean).sort();
 return `<section class="factor-report" data-report-symbol="${esc(co?.yahoo||'')}">${companyReportScore(co)}<header class="factor-report-heading"><div><b>${esc(co?.name||'')} ${esc(co?.symbol||'')}</b><select data-report-view aria-label="個股分析範圍">${[['full','全面檢視'],['product','題材與歷史']].map(([id,label])=>`<option value="${id}" ${companyReportMode===id?'selected':''}>${label}</option>`).join('')}</select></div><span>最新資料 ${esc(dates.at(-1)||'待更新')}</span></header><div class="factor-report-columns ${companyReportMode==='full'?'factor-evidence-grid':''}">${companyReportMode==='product'?companyProductReport(co):groupedCompanyFactors(rows)}</div></section>`;
};
function refreshCompanyReport(co){
 const current=document.querySelector('.factor-report');if(!current||current.dataset.reportSymbol!==co.yahoo)return;
 const markup=factorGroups(buildCompanyFacts(co),co);if(current.dataset.reportMarkup===markup)return;
 const holder=document.createElement('div');holder.innerHTML=markup;const next=holder.firstElementChild;next.dataset.reportMarkup=markup;current.replaceWith(next);
}
document.addEventListener('click',e=>{const button=e.target.closest('[data-report-mode]');if(!button)return;companyReportMode=button.dataset.reportMode;const co=uniqCompanies().find(c=>c.yahoo===button.closest('.factor-report').dataset.reportSymbol);if(co)refreshCompanyReport(co)});
if(selectedCompany){const co=uniqCompanies().find(c=>c.yahoo===selectedCompany),legacy=document.querySelector('.factor-groups');if(co&&legacy)legacy.outerHTML=factorGroups(buildCompanyFacts(co),co)}

document.addEventListener('change',e=>{const select=e.target.closest('[data-report-view]');if(!select)return;companyReportMode=select.value;const co=uniqCompanies().find(c=>c.yahoo===select.closest('.factor-report').dataset.reportSymbol);if(co)refreshCompanyReport(co)});

if(typeof fetch==='function')fetch('/scoring-evidence.json').then(r=>r.ok?r.json():null).then(data=>{for(const [symbol,row]of Object.entries(data?.stocks||{})){if(row.news?.status==='ok'&&!companyNewsCache.has(symbol))companyNewsCache.set(symbol,row.news)}if(selectedCompany){const co=uniqCompanies().find(c=>c.yahoo===selectedCompany);if(co)refreshCompanyReport(co)}}).catch(()=>{});
