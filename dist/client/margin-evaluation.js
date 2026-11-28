/* Trailing-only margin assessments. Missing trading dates never become daily flows. */
const marginEvaluationCache=new Map();
function marginEvaluatedRows(co){
 const rows=analysisSeries(co,'chips:margin'),bars=quoteFor(co)?.bars||[],cached=marginEvaluationCache.get(co.yahoo);
 if(cached?.rows===rows&&cached?.bars===bars)return cached.data;
 const dates=[...new Set(bars.map(b=>b.date))].sort(),previous=new Map(dates.map((d,i)=>[d,dates[i-1]])),byDate=new Map(rows.map(r=>[r.date,r]));
 const enriched=rows.filter(r=>finite(r.value)&&r.value>=0).map(r=>{const prev=byDate.get(previous.get(r.date));return {...r,delta:prev?r.value-prev.value:null,pct:prev?.value>0?(r.value/prev.value-1)*100:null}});
 const data=new Map();
 for(let i=0;i<enriched.length;i++){
  const r=enriched[i],cutoff=Date.parse(r.date)-365*86400000,hist=enriched.slice(0,i).filter(p=>Date.parse(p.date)>=cutoff),changes=hist.filter(p=>finite(p.pct));
  const percentile=hist.length?(hist.filter(p=>p.value<r.value).length+hist.filter(p=>p.value===r.value).length*.5)/hist.length*100:null;
  const mags=changes.map(p=>Math.abs(p.pct)).sort((a,b)=>a-b),threshold=mags.length?mags[Math.max(0,Math.ceil(mags.length*.8)-1)]:null;
  const level=hist.length>=60?(percentile>=80?'高':percentile<=20?'低':'中'):'資料不足';
  const change=r.delta===0?'持平':!finite(r.pct)||changes.length<60?'資料不足':(Math.abs(r.pct)>=threshold?'大':'小')+(r.delta>0?'增':'減');
  data.set(r.date,{...r,percentile,level,change,samples:hist.length,changeSamples:changes.length});
 }
 marginEvaluationCache.set(co.yahoo,{rows,bars,data});return data;
}
const marginRates=new Map();
function marginRateLabel(co,date){
 if(!date)return '—';let entry=marginRates.get(co.yahoo);
 if(!entry||Date.now()-entry.at>900000){entry={at:Date.now(),rows:entry?.rows||new Map(),pending:true};marginRates.set(co.yahoo,entry);fetch('/api/margin-maintenance?symbol='+encodeURIComponent(co.yahoo)).then(r=>r.json()).then(d=>{entry.pending=false;for(const x of d.rows||[])entry.rows.set(x.date,x.value);document.querySelectorAll('[data-margin-rate]').forEach(el=>{if(el.dataset.marginRate===co.yahoo)el.textContent=marginRateLabel(co,el.dataset.date)})}).catch(()=>{entry.pending=false;document.querySelectorAll('[data-margin-rate]').forEach(el=>{if(el.dataset.marginRate===co.yahoo)el.textContent=marginRateLabel(co,el.dataset.date)})})}
 const v=entry.rows.get(date);return finite(v)?decimal(v,1)+'%':entry.pending?'查詢中':'當日資料不足'}
function marginEvaluationMarkup(co,p){
 const date=p?.sourceDate||p?.date,r=marginEvaluatedRows(co).get(date);
 if(!r)return '<span class="margin-assessment"><span>水位：— · 變化：—</span><span>此日資料未取得</span></span>';
 const sign=v=>(v>0?'+':'')+decimal(v,2),cls=r.delta>0?'positive':r.delta<0?'negative':'neutral';
 const detail=`比較${r.samples}日，變動樣本${r.changeSamples}日。${r.samples>=60?'高於約'+Math.round(r.percentile)+'%歷史水位。':''}以此日前一年資料比較，至少60筆才評級；餘額最高20%為高、最低20%為低；變動絕對百分比最大20%為大增／大減。紅增綠減不代表多空。`;
 return `<span class="margin-assessment" title="${esc(detail)}"><span class="m-rate"><span title="個股融資成本估算，假設融資六成；非個人帳戶實際維持率">維持率（估）</span> <b data-margin-rate="${esc(co.yahoo)}" data-date="${esc(date)}">${marginRateLabel(co,date)}</b></span><span class="m-level">水位：${r.level} · <span class="${cls}">${r.change}</span></span><span class="m-delta ${cls}">${finite(r.delta)?sign(r.delta)+'張':'增減 —'}${finite(r.pct)?'（'+sign(r.pct)+'%）':''}</span></span>`;
}
const marginGraphBase=terminalChipGraph;
terminalChipGraph=function(co,id,bars,points){
 if(id!=='chips:margin'||!points.some(Boolean))return marginGraphBase(co,id,bars,points);
 const data=marginEvaluatedRows(co),state=analysisState(),W=900,H=150,L=16,R=76,x=i=>L+(i+.5)*(W-L-R)/bars.length,known=points.filter(Boolean),vals=known.map(p=>p.value),low=Math.min(...vals),high=Math.max(...vals),pad=(high-low||high*.05||1)*.12,y=v=>10+(high+pad-v)/(high-low+pad*2)*118;
 const dailyBars=quoteFor(co)?.bars||[];
 const deltas=points.map((p,i)=>{if(!p)return null;if(stockInterval==='day')return data.get(p.sourceDate||p.date)?.delta??null;
 const lower=bars[i-1]?.date||state?.all[state.start-1]?.date||periodLowerBound(bars[0].date,stockInterval),days=dailyBars.filter(b=>b.date>lower&&b.date<=bars[i].date),rs=days.map(b=>data.get(b.date));return rs.length&&rs.every(r=>finite(r?.delta))?rs.reduce((s,r)=>s+r.delta,0):null});
 const bound=Math.max(1,...deltas.filter(finite).map(Math.abs)),zero=69,dy=v=>zero-v/bound*59,bw=Math.max(1,Math.min(18,808/bars.length*.7)),cursor=Math.max(0,Math.min(bars.length-1,state?.cursor??bars.length-1));
 return `<svg class="synced-chip-chart terminal-chip-svg margin-evaluation-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-label="融資餘額線與增減柱疊圖，獨立刻度，日期對齊K線"><title>右軸：融資餘額（張）；柱狀獨立刻度：−${decimal(bound,0)}～+${decimal(bound,0)}張</title><g class="m-line">${[low,high].map(v=>`<line class="chart-grid" x1="16" x2="824" y1="${y(v)}" y2="${y(v)}"/><text x="829" y="${y(v)+4}">${decimal(v,0)}</text>`).join('')}</g><g class="m-bars"><line class="chart-grid" x1="16" x2="824" y1="${zero}" y2="${zero}" stroke-dasharray="4 4"/>${deltas.map((v,i)=>finite(v)?`<rect x="${x(i)-bw/2}" width="${bw}" y="${Math.min(zero,dy(v))}" height="${Math.max(1,Math.abs(dy(v)-zero))}" fill="${v>0?'var(--rise)':v<0?'var(--fall)':'var(--muted)'}" opacity=".6"/>`:'').join('')}<text x="18" y="${zero-4}" class="margin-zero-label">增減 0</text></g><g class="m-line"><path d="${analysisPath(points,x,y,false)}" fill="none" stroke="#edaa45" stroke-width="2"/></g><line class="sync-crosshair" x1="${x(cursor)}" x2="${x(cursor)}" y1="8" y2="130"/><text x="16" y="147">${bars[0]?.date||''}</text><text x="824" y="147" text-anchor="end">${bars.at(-1)?.date||''}</text></svg>`;
};
const marginCardBase=terminalModuleCard;
terminalModuleCard=function(co,id,place){let html=marginCardBase(co,id,place);if(id!=='chips:margin')return html;const s=analysisState(),bars=s?.all.slice(s.start,s.start+s.count)||[],points=analysisModuleSeries(co,id,bars),p=points[s?.cursor??points.length-1];html=html.replace('data-analysis-module="chips:margin"','data-analysis-module="chips:margin" data-margin-hide="'+marginHiddenParts().join(' ')+'"');return html.replace(/(<div class="terminal-module-values[^\"]*"><strong>[\s\S]*?<\/strong>)/,(_,readout)=>readout+marginEvaluationMarkup(co,p)).replace(/(<div class="terminal-module-heading">[\s\S]*?<\/b>)/,(_,h)=>h+marginSettingsMarkup())};
const marginInspectionBase=updateInspection;
updateInspection=function(g){marginInspectionBase(g);const s=tradeChartStore.get(g.id),co=analysisCompany(),el=tradeChartElement(g.id);if(!s||!co||!el)return;const node=el.closest('.stock-terminal')?.querySelector('[data-analysis-module="chips:margin"] .margin-assessment');if(node){const bars=s.all.slice(s.start,s.start+s.count),p=(g.series?.['chips:margin']||analysisModuleSeries(co,'chips:margin',bars))[s.cursor];node.outerHTML=marginEvaluationMarkup(co,p)}};

/* 融資餘額：顯示設定（維持率、水位、增減、餘額線、增減柱），此裝置記住 */
const marginDisplayKey='atlas-margin-display-v1',marginDisplayParts=[['rate','維持率'],['level','水位與變化'],['delta','增減張數'],['line','餘額線'],['bars','增減柱']];
let marginSettingsOpen=false;
function marginHiddenParts(){try{const v=JSON.parse(localStorage.getItem(marginDisplayKey)||'[]');return Array.isArray(v)?v.filter(k=>marginDisplayParts.some(p=>p[0]===k)):[]}catch{return []}}
function marginSettingsMarkup(){const hidden=marginHiddenParts();return `<details class="margin-display-settings" ${marginSettingsOpen?'open':''}><summary title="選擇要顯示的項目">顯示設定</summary><div>${marginDisplayParts.map(([k,l])=>`<label><input type="checkbox" data-margin-opt="${k}" ${hidden.includes(k)?'':'checked'}>${l}</label>`).join('')}</div></details>`}
document.addEventListener('toggle',e=>{if(e.target.classList?.contains('margin-display-settings'))marginSettingsOpen=e.target.open},true);
document.addEventListener('change',e=>{const t=e.target;if(!t.matches?.('[data-margin-opt]'))return;const hidden=new Set(marginHiddenParts());t.checked?hidden.delete(t.dataset.marginOpt):hidden.add(t.dataset.marginOpt);const list=[...hidden];try{localStorage.setItem(marginDisplayKey,JSON.stringify(list))}catch{}document.querySelectorAll('[data-analysis-module="chips:margin"]').forEach(el=>{el.dataset.marginHide=list.join(' ');el.querySelectorAll('[data-margin-opt]').forEach(i=>i.checked=!hidden.has(i.dataset.marginOpt))})});
(()=>{const st=document.createElement('style');st.textContent=marginDisplayParts.map(([k])=>`[data-margin-hide~="${k}"] .m-${k}`).join(',')+`{display:none!important}
.terminal-data-module[data-analysis-module="chips:margin"] .terminal-module-heading{display:flex;align-items:center;gap:8px;position:relative}
.margin-display-settings{margin-left:auto;font-size:12px;font-weight:400}
.margin-display-settings>summary{cursor:pointer;list-style:none;padding:1px 8px;border:1px solid var(--line,rgba(120,140,150,.35));border-radius:7px;opacity:.75;white-space:nowrap}
.margin-display-settings>summary::-webkit-details-marker{display:none}.margin-display-settings>summary::after{content:' ▾'}
.margin-display-settings[open]>summary{opacity:1;border-color:rgba(22,107,105,.6)}.margin-display-settings[open]>summary::after{content:' ▴'}
.margin-display-settings>div{position:absolute;right:0;top:calc(100% + 4px);z-index:30;display:flex;flex-direction:column;gap:5px;min-width:9.5em;padding:8px 12px;border:1px solid var(--line,rgba(120,140,150,.35));border-radius:10px;background:var(--panel,#edf1f3);box-shadow:0 6px 18px rgba(0,0,0,.16)}
.margin-display-settings label{display:flex;align-items:center;gap:6px;white-space:nowrap;cursor:pointer}.margin-display-settings input{accent-color:var(--accent,#166b69)}`;document.head.append(st)})();
