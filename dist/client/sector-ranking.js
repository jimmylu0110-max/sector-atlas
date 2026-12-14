/* 產業排行：在排行榜裡直接比較各產業強弱。
   分數＝產業地圖同一套產業分（依目前「綜合／技術／籌碼」模式）；漲跌、量比取成員的中位數，避免單一個股拉偏。 */
if(!personalTabs.includes('sector')){personalTabs.push('sector');personalTabNames.sector='產業排行'}
if(!personalTabOrder.includes('sector')){const i=personalTabOrder.indexOf('rank');personalTabOrder.splice(i<0?0:i+1,0,'sector')}
const sectorRankCols=[['score','動能分'],['wscore','含基本面'],['trend','趨勢'],['r1','今日'],['r5','5日'],['r20','20日'],['rvol','量比'],['breadth','上漲比例']];
let sectorRankSort={key:'score',dir:'desc'},sectorRankShowAll=false,sectorRankOnlyFine=false,sectorRankMin3=true;
try{const s=JSON.parse(localStorage.getItem('atlas-sector-rank-v1')||'null');if(s){if(sectorRankCols.some(c=>c[0]===s.key))sectorRankSort={key:s.key,dir:s.dir==='asc'?'asc':'desc'};sectorRankOnlyFine=!!s.fine;sectorRankMin3=s.min3!==false}}catch{}
function saveSectorRankPrefs(){try{localStorage.setItem('atlas-sector-rank-v1',JSON.stringify({...sectorRankSort,fine:sectorRankOnlyFine,min3:sectorRankMin3}))}catch{}}
function sectorMedian(a){const v=a.filter(finite).sort((x,y)=>x-y);if(!v.length)return null;const m=v.length>>1;return v.length%2?v[m]:(v[m-1]+v[m])/2}
function sectorRankRows(){
 return chain.filter(g=>!g.external&&!g.referenceSegment&&parseCompanies(g).length>=(sectorRankMin3?3:1)&&(!sectorRankOnlyFine||!/^official-/.test(g.id))).map(g=>{
  const members=parseCompanies(g),qs=members.map(co=>({co,q:quoteFor(co)})).filter(x=>x.q),s=atlasScore(g);
  const r1=qs.map(x=>x.q.r1).filter(finite),up=r1.filter(v=>v>0).length;
  const lead=qs.filter(x=>finite(x.q.r1)).sort((a,b)=>b.q.r1-a.q.r1).slice(0,2);
  return {g,n:members.length,s,score:finite(s.score)?s.score:null,r1:sectorMedian(r1),r5:sectorMedian(qs.map(x=>x.q.r5)),r20:sectorMedian(qs.map(x=>x.q.r20)),rvol:sectorMedian(qs.map(x=>x.q.rvol)),breadth:r1.length?up/r1.length*100:null,up,priced:r1.length,lead};
 });
}
function sectorPct(v,d=1){return finite(v)?`<span class="${v>0?'positive':v<0?'negative':''}">${v>0?'+':''}${decimal(v,d)}%</span>`:'—'}
function sectorRankMarkup(){
 const rows=sectorRankRows(),{key,dir}=sectorRankSort,sign=dir==='asc'?1:-1;
 rows.sort((a,b)=>(finite(a[key])?0:1)-(finite(b[key])?0:1)||sign*((a[key]??0)-(b[key]??0))||a.g.name.localeCompare(b.g.name));
 const visible=sectorRankShowAll?rows:rows.slice(0,30),label=scoreMode==='technical'?'技術':scoreMode==='chips'?'籌碼':'綜合';
 const head=`<div class="sr-head"><span>#</span><span>產業</span>${sectorRankCols.map(([k,t])=>`<button type="button" data-sector-sort="${k}" class="${k===key?'on':''}"><span class="srh-t">${t}</span><i class="srh-a${k===key?' on':''}">${k===key&&dir==='asc'?'▲':'▼'}</i></button>`).join('')}<span>領漲</span></div>`;
 const body=visible.map((r,i)=>`<div class="sr-row" data-score-tier="${scoreTier(r.score)}">
<span class="sr-rank" title="全產業名次（依排序的分數欄）">${(k=>finite(k)?k:(k===undefined?i+1:'—'))(sectorRankSort.key==='wscore'?r.wrank:r.rank)}${typeof sectorRankMoveHtml==='function'?sectorRankMoveHtml(r.g.id):''}</span>
<button type="button" class="sr-name" data-sector-open="${esc(r.g.id)}" title="打開「${esc(r.g.name)}」">${esc(r.g.name.replace('（官方分類）',''))}${/^official-/.test(r.g.id)?'<i>官方</i>':''}<small>${r.n} 檔</small></button>
<span class="sr-score"><b data-score-tier="${scoreTier(r.score)}">${finite(r.score)?decimal(r.score,1):'—'}</b><em style="--w:${finite(r.score)?Math.max(0,Math.min(100,r.score)):0}%"></em>${r.s.complete?'':'<small>部分</small>'}</span>
<span class="sr-wscore"><b data-score-tier="${scoreTier(r.wscore)}">${finite(r.wscore)?decimal(r.wscore,1):'—'}</b><small>含基本面</small></span>
<span class="sr-trend-cell">${typeof sectorTrendHtml==='function'?sectorTrendHtml(r.g.id):'—'}</span>
<span class="sr-num" data-k="今日">${sectorPct(r.r1,2)}</span>
<span class="sr-num" data-k="5日">${sectorPct(r.r5)}</span>
<span class="sr-num" data-k="20日">${sectorPct(r.r20)}</span>
<span class="sr-num" data-k="量比">${finite(r.rvol)?decimal(r.rvol,2)+'×':'—'}</span>
<span class="sr-num" data-k="上漲">${r.priced?`${r.up}/${r.priced}`:'—'}</span>
<span class="sr-mob">今日 ${sectorPct(r.r1,2)} · 5日 ${sectorPct(r.r5)} · 20日 ${sectorPct(r.r20)} · 量比 ${finite(r.rvol)?decimal(r.rvol,2)+'×':'—'} · 漲 ${r.priced?`${r.up}/${r.priced}`:'—'}</span>
<span class="sr-lead">${r.lead.map(x=>`<button type="button" class="momentum-stock-link" data-company="${esc(x.co.yahoo)}">${esc(x.co.name)} ${sectorPct(x.q.r1)}</button>`).join('')||'—'}</span>
</div>`).join('');
 const tools=`<div class="sr-tools"><label><input type="checkbox" data-sector-fine ${sectorRankOnlyFine?'checked':''}> 只看細分產業（隱藏官方大分類）</label><label><input type="checkbox" data-sector-min3 ${sectorRankMin3?'checked':''}> 排除不到 3 檔的產業（樣本太少容易失真）</label><span>共 ${rows.length} 個產業</span></div>`;
 const more=rows.length>30?`<button type="button" class="sr-more" data-sector-more>${sectorRankShowAll?'只看前 30 名':`顯示全部 ${rows.length} 個`}</button>`:'';
 return `${tools}<div class="sector-rank" role="table">${head}${body}</div>${more}<p class="sr-note">產業分與產業地圖相同（隨上方「綜合／技術／籌碼」切換）。今日／5日／20日漲跌與量比取成員中位數；上漲比例＝今日上漲家數／有報價家數。點產業名稱可打開該產業。</p>`;
}
function paintSectorRanking(){
 const title=momentumBoard.querySelector('.momentum-title-line h2');if(title)title.textContent='產業排行';
 const sub=momentumBoard.querySelector('.momentum-title-line small');if(sub)sub.textContent='比較各產業強弱，再點進去找個股';
 const wrap=momentumBoard.querySelector('.momentum-table-wrap');if(!wrap)return;
 momentumBoard.querySelectorAll('.rank-pager,.ranking-pager,[data-rank-page],.off-table-sector').forEach(n=>n.hidden=true);
 const html=sectorRankMarkup();if(wrap.dataset.sectorHtml===html&&wrap.querySelector('.sector-rank'))return;
 wrap.dataset.sectorHtml=html;wrap.innerHTML=html;wrap.classList.add('sector-rank-wrap');
}
const sectorRankLayoutBase=applyRankingLayout;
applyRankingLayout=function(...args){
 const bar=momentumBoard.querySelector('.momentum-controls');
 if(bar&&!bar.querySelector('[data-momentum-mode="sector"]')){const b=document.createElement('button');b.dataset.momentumMode='sector';b.textContent='產業排行';const rank=bar.querySelector('[data-momentum-mode="rank"]');rank?rank.after(b):bar.prepend(b)}
 const out=sectorRankLayoutBase(...args);
 const wrap=momentumBoard.querySelector('.momentum-table-wrap');
 if(momentumMode==='sector')paintSectorRanking();else if(wrap?.classList.contains('sector-rank-wrap')){wrap.classList.remove('sector-rank-wrap');delete wrap.dataset.sectorHtml}
 return out;
};
// 產業排行不需要個股列：讓底層排行回傳空清單，省下計算。
const sectorRankSortBase=sortRankingRows;
sortRankingRows=function(rows,scope,defaultSort){if(scope==='momentum-sector'){rows.length=0;return rows}return sectorRankSortBase(rows,scope,defaultSort)};
momentumBoard.addEventListener('click',e=>{
 const s=e.target.closest('[data-sector-sort]');if(s){const k=s.dataset.sectorSort;sectorRankSort=sectorRankSort.key===k?{key:k,dir:sectorRankSort.dir==='desc'?'asc':'desc'}:{key:k,dir:'desc'};saveSectorRankPrefs();paintSectorRanking();return}
 if(e.target.closest('[data-sector-more]')){sectorRankShowAll=!sectorRankShowAll;paintSectorRanking();return}
 const o=e.target.closest('[data-sector-open]');if(o){const id=o.dataset.sectorOpen;chooseChain(id);drawMap();renderPanel({userAction:true});if(typeof setMobileDestination==='function'&&matchMedia('(max-width:600px), (min-width:601px) and (max-width:1100px) and (orientation:portrait) and (pointer:coarse)').matches)setMobileDestination('industry');else document.querySelector('#panel')?.scrollIntoView({behavior:'smooth',block:'start'})}
});
momentumBoard.addEventListener('change',e=>{if(e.target.matches('[data-sector-metric]')&&typeof setSectorMetric==='function'){setSectorMetric(e.target.value);return}if(e.target.matches('[data-sector-fine]')){sectorRankOnlyFine=e.target.checked;saveSectorRankPrefs();paintSectorRanking()}if(e.target.matches('[data-sector-min3]')){sectorRankMin3=e.target.checked;saveSectorRankPrefs();paintSectorRanking()}});
(()=>{const st=document.createElement('style');st.textContent=`
.sector-rank{display:grid;font-variant-numeric:tabular-nums;font-size:13px}
.sector-rank .sr-head,.sector-rank .sr-row{display:grid;grid-template-columns:2.2em minmax(8em,1.4fr) minmax(7em,1fr) minmax(4.6em,.6fr) minmax(8.5em,1.3fr) repeat(5,minmax(4em,.6fr)) minmax(9em,1.4fr);align-items:center;gap:6px;padding:6px 6px;border-bottom:1px solid var(--edge,rgba(120,140,150,.25))}
.sector-rank .sr-head{position:sticky;top:0;z-index:1;background:var(--panel,#edf1f3);font-size:12px;opacity:.85}
.sector-rank .sr-head button{background:none;border:0;padding:2px 0;font:inherit;cursor:pointer;text-align:right;color:inherit}
.sector-rank .sr-head button.on{font-weight:800;color:var(--accent,#166b69)}
.sector-rank .sr-rank{text-align:center;opacity:.7}
.sector-rank .sr-name{background:none;border:0;padding:0;text-align:left;font:inherit;font-weight:700;color:inherit;cursor:pointer;display:flex;flex-wrap:wrap;align-items:baseline;gap:4px}
.sector-rank .sr-name:hover{color:var(--accent,#166b69);text-decoration:underline}
.sector-rank .sr-name small{font-weight:400;opacity:.6;font-size:11px}
.sector-rank .sr-name i{font-style:normal;font-size:10px;font-weight:600;padding:0 4px;border-radius:4px;background:rgba(120,140,150,.18)}
.sector-rank .sr-score{display:grid;grid-template-columns:auto 1fr;align-items:center;gap:6px}
.sector-rank .sr-score b{font-size:15px;min-width:2.6em;text-align:right}
.sector-rank .sr-score em{display:block;height:6px;border-radius:3px;background:linear-gradient(90deg,var(--accent,#166b69) var(--w),rgba(120,140,150,.18) var(--w))}
.sector-rank .sr-score small{grid-column:1/-1;font-size:10px;opacity:.55}

.sector-rank .sr-num{text-align:right}.sector-rank .sr-mob{display:none}
.sector-rank .sr-lead{display:flex;flex-wrap:wrap;gap:2px 8px;font-size:12px}
.sector-rank .sr-lead button{padding:0;background:none;border:0;font:inherit;cursor:pointer;color:inherit}
.sector-rank .sr-row:hover{background:rgba(22,107,105,.05)}
.sr-tools{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px;margin:4px 2px 6px;flex-wrap:wrap}
.sr-tools span{opacity:.6;margin-left:auto}.sr-tools label{display:inline-flex;align-items:center;gap:4px}
.sr-more{margin:8px auto;display:block;padding:5px 14px;border-radius:8px}
.sr-note{font-size:11px;opacity:.6;margin:6px 2px}
.sector-rank .sr-trend-cell{min-width:0;overflow:hidden}
.sector-rank .sr-trend{display:grid;grid-template-columns:56px auto;grid-template-areas:"lb lb" "sp nm";align-items:center;justify-items:start;gap:2px 6px;font-size:12px;max-width:100%}
.sector-rank .sr-trend b{grid-area:lb}.sector-rank .sr-trend svg{grid-area:sp}.sector-rank .sr-trend small{grid-area:nm;white-space:nowrap}
.sector-rank .sr-trend b{white-space:nowrap;font-size:11.5px}
.sector-rank .sr-head button{white-space:nowrap;justify-self:stretch;display:inline-flex;align-items:center;justify-content:flex-end;gap:2px}
.sector-rank .sr-head button[data-sector-sort=score],.sector-rank .sr-head button[data-sector-sort=trend]{justify-content:flex-start}
.sector-rank .srh-a{font-style:normal;font-size:10px;width:1em;text-align:center;visibility:hidden}.sector-rank .srh-a.on{visibility:visible}
.sector-rank .sr-trend b{font-weight:700;padding:1px 5px;border-radius:5px;background:rgba(120,140,150,.15)}
.sector-rank .sr-trend svg{width:56px;height:16px;flex:none}.sector-rank .sr-trend polyline{fill:none;stroke:currentColor;stroke-width:1.4;opacity:.75}
.sector-rank .sr-trend small{opacity:.7;font-size:11px}
.sector-rank [data-trend=strong] b,.sector-rank [data-trend=warm] b{color:#d6455d;background:rgba(214,69,93,.12)}
.sector-rank [data-trend=strong] svg,.sector-rank [data-trend=warm] svg{color:#d6455d}
.sector-rank [data-trend=fade] b,.sector-rank [data-trend=cool] b{color:#269d8e;background:rgba(38,157,142,.12)}
.sector-rank [data-trend=fade] svg,.sector-rank [data-trend=cool] svg{color:#269d8e}
.sector-rank .sr-trend-empty{opacity:.4}
.sector-rank .sr-score b,.sector-rank .sr-wscore b{color:var(--score-tone,inherit)}
.sector-rank .sr-wscore{display:flex;flex-direction:column;align-items:flex-end;line-height:1.1}
.sector-rank .sr-wscore b{font-size:15px}.sector-rank .sr-wscore small{display:none;font-size:10px;opacity:.6}
@media (max-width:760px){.sector-rank .sr-score{display:flex;flex-direction:column;align-items:flex-end;gap:0;line-height:1.1}.sector-rank .sr-score::after{content:'動能';font-size:10px;opacity:.6}.sector-rank .sr-wscore{margin-left:8px}}
.sector-rank .sr-scorehead{display:inline-flex;align-items:center;gap:4px;justify-content:flex-end}
.sector-rank .sr-scorehead select{font:inherit;font-size:12px;padding:2px 3px;border-radius:6px;border:1px solid rgba(22,107,105,.35);background:transparent;color:inherit;max-width:6.5em}
@media (max-width:760px){
 .sector-rank .sr-head{display:flex;flex-wrap:wrap;gap:4px 6px;padding:6px 2px}
 .sector-rank .sr-head>span:not(.sr-scorehead){display:none}
 .sector-rank .sr-head>.sr-scorehead{display:inline-flex;order:-1}
 .sector-rank .sr-scorehead select{font-size:13px;padding:3px 4px;max-width:none}
 .sector-rank .sr-head button{padding:3px 8px;border:1px solid rgba(22,107,105,.35);border-radius:8px;text-align:center}
 .sector-rank .sr-head button.on{background:rgba(22,107,105,.12)}
 .sector-rank .sr-row{grid-template-columns:2em 1fr auto auto;grid-template-areas:"rk nm sc ws" "rk tr tr tr" "rk nums nums nums" "rk ld ld ld";row-gap:3px;padding:8px 4px}
 .sector-rank .sr-rank{grid-area:rk;align-self:start;padding-top:2px}
 .sector-rank .sr-name{grid-area:nm}.sector-rank .sr-score{grid-area:sc}
 .sector-rank .sr-num{display:none}
 .sector-rank .sr-trend-cell{grid-area:tr}
 .sector-rank .sr-wscore{grid-area:ws}
 .sector-rank .sr-score em{display:none}
 .sector-rank .sr-wscore small,.sector-rank .sr-score::after{display:block}
 .sector-rank .sr-row::after{content:none}
 .sector-rank .sr-lead{grid-area:ld;font-size:11.5px;opacity:.9}
 .sector-rank .sr-mob{grid-area:nums;display:block;font-size:12px}
}`;document.head.append(st)})();
