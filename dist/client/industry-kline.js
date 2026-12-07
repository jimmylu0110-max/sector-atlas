/* 產業走勢 K 線：把產業成員每天的漲跌（含權息調整）等權平均，串成一條「產業指數」（起點＝100），
   用和個股完全相同的 K 線元件畫出（日／週／月、均線、十字線、縮放拖曳都一樣）。可收合，狀態會記住。 */
(()=>{
 const OPEN_KEY='atlas-industry-kline-open-v1',MA_KEY='atlas-industry-kline-ma-v1',cache=new Map(),views=new Map();
 const RANGES=[['1m','1月',22],['3m','3月',66],['6m','6月',132],['1y','1年',250],['all','全部',Infinity]];
 const MA_COLORS={5:'#c47a18',20:'#3a6fb0',60:'#8a4fb5'};
 let open=true,maOn={5:true,20:true,60:false};
 try{open=localStorage.getItem(OPEN_KEY)!=='0';const m=JSON.parse(localStorage.getItem(MA_KEY)||'null');if(m)maOn={...maOn,...m}}catch{}
 const signed=v=>v===null||!Number.isFinite(v)?'—':`${v>=0?'+':''}${v.toFixed(2)}%`;
 window.__ikSeries=g=>series(g);
 // 長期歷史：成員的兩年日 K（data/long/代號.json，官方收盤），打開產業時才下載，併進行情後重算指數
 let longVer=0;const longDone=new Set(),longPending=new Set();
 function ensureLong(group){const cos=(typeof visibleCompanies==='function'?visibleCompanies(group):parseCompanies(group)).filter(c=>/\.(TW|TWO)$/.test(c.yahoo)&&!longDone.has(c.yahoo)&&!longPending.has(c.yahoo));if(!cos.length)return;
  let left=cos.length,i=0;const next=async()=>{while(i<cos.length){const co=cos[i++];longPending.add(co.yahoo);try{const r=await fetch('/data/long/'+co.symbol+'.json');if(r.ok){const d=await r.json(),bars=(d.bars||[]).map(b=>({date:b[0],o:b[1],h:b[2],l:b[3],c:b[4],v:b[5],referencePrice:b[6]})).filter(b=>b.c>0);if(bars.length)mergeQuoteObservation(co.yahoo,{symbol:co.yahoo,currency:'TWD',date:bars.at(-1).date,asOf:0,price:bars.at(-1).c,bars})}}catch{}finally{longPending.delete(co.yahoo);longDone.add(co.yahoo);if(--left===0){longVer++;cache.clear();try{if(typeof active!=='undefined'&&active&&typeof renderPanel==='function')renderPanel()}catch{}}}}};
  for(let k=0;k<6;k++)next()}
 function series(group){
  ensureLong(group);
  const sig=group.id+'|'+longVer+'|'+Math.floor(Date.now()/60000)+'|'+(typeof rankingBatchPublished!=='undefined'?String(rankingBatchPublished):'');
  const hit=cache.get(group.id);if(hit&&hit.sig===sig)return hit.data;
  const members=(typeof visibleCompanies==='function'?visibleCompanies(group):parseCompanies(group)).map(co=>quoteFor(co)?.bars).filter(b=>b&&b.length>25);
  let data=null;
  if(members.length>=2){
   const maps=members.map(b=>{const m=new Map();for(let i=1;i<b.length;i++){const p=b[i-1],x=b[i];if((Date.parse(x.date)-Date.parse(p.date))/864e5>12)continue;const pc=x.referencePrice>0&&!(x.adj>0)?x.referencePrice:(p.adj??p.c),f=x.c?((x.adj??x.c)/x.c):1;if(!(pc>0)||!(x.c>0))continue;m.set(x.date,{o:(x.o*f)/pc-1,h:(x.h*f)/pc-1,l:(x.l*f)/pc-1,c:(x.c*f)/pc-1,v:(x.v||0)*x.c})}return m});
   const dates=[...new Set(members.flatMap(b=>b.map(x=>x.date)))].sort();
   let level=100;const out=[];
   for(const d of dates){const rs=maps.map(m=>m.get(d)).filter(Boolean);if(rs.length<Math.max(2,members.length*.5))continue;
    const avg=k=>rs.reduce((s,r)=>s+r[k],0)/rs.length,o=level*(1+avg('o')),c=level*(1+avg('c')),h=Math.max(o,c,level*(1+avg('h'))),l=Math.min(o,c,level*(1+avg('l')));
    out.push({date:d,o,h,l,c,v:rs.reduce((s,r)=>s+r.v,0),n:rs.length,prev:level});level=c}
   for(const n of [5,20,60]){let sum=0;out.forEach((b,i)=>{sum+=b.c;if(i>=n)sum-=out[i-n].c;b['ma'+n]=i+1<n?null:sum/n})}
   if(out.length>10)data={bars:out,members:members.length};
  }
  cache.set(group.id,{sig,data});return data;
 }
 // 圖表直接用個股 K 線同一套元件（同樣的 K 棒樣式、均線、十字線、縮放、拖曳與週期切換）
 let newsOpen=true;try{newsOpen=localStorage.getItem('atlas-industry-news-open-v1')!=='0'}catch{}
 document.addEventListener('toggle',e=>{const d=e.target;if(d instanceof HTMLDetailsElement&&d.matches('[data-industry-news-block]')){newsOpen=d.open;try{localStorage.setItem('atlas-industry-news-open-v1',newsOpen?'1':'0')}catch{}}},true);
 let ikInterval='day';try{const v=localStorage.getItem('atlas-industry-kline-interval-v1');if(['day','week','month'].includes(v))ikInterval=v}catch{}
 window.industryKlineMarkup=function(group){
  if(!group||group.foreignSector||typeof priceChart!=='function')return '';const data=series(group);if(!data)return '';
  const bars=data.bars.map(b=>({date:b.date,o:b.o,h:b.h,l:b.l,c:b.c,v:b.v,referencePrice:b.prev})),L=bars.length-1,last=bars[L],chg=(last.c/last.referencePrice-1)*100;
  return `<details class="industry-kline" data-industry-kline="${esc(group.id)}"${open?' open':''}><summary class="ik-sum"><span class="ik-sum-t">產業走勢 K 線與附圖</span><span class="ik-sum-q"><strong>${last.c.toFixed(2)}</strong><b class="${chg>=0?'positive':'negative'}">${chg>=0?'+':''}${chg.toFixed(2)}%</b><small>${last.date.slice(5)}</small></span><small class="ik-sum-n" title="成員等權指數（起點 100，含權息調整）；量＝成交金額">等權指數 · ${data.members} 檔 · 量＝成交金額</small></summary>

   <div class="ik-frame"><div class="broker-price-pane ik-pane">${priceChart(bars,group.name+' 等權指數',false,'industry-'+group.id,ikInterval)}</div>${typeof industryModulesMarkup==='function'?industryModulesMarkup(group):typeof industrySubchartsMarkup==='function'?industrySubchartsMarkup(group):''}</div></details>${typeof industryFinanceMarkup==='function'?industryFinanceMarkup(group):''}${typeof industryNewsMarkup==='function'?`<details class="industry-news-block" data-industry-news-block${newsOpen?' open':''}><summary>板塊重要新聞</summary>${industryNewsMarkup(group)}</details>`:''}`;
 };
 // 產業指數的「量」是成交金額：把個股圖的「成交量 … 股」改成「成交金額 … 億」
 if(typeof tradeChartInner==='function'){const baseInner=tradeChartInner,yi=n=>(Number(String(n).replace(/,/g,''))/1e8).toFixed(1)+' 億';tradeChartInner=function(state){let h=baseInner(state);if(!String(state?.viewportKey||'').startsWith('industry-'))return h;const first=state.all[state.start],last=state.all[Math.min(state.all.length-1,state.start+state.count-1)],rv=state.count>1&&first?.c>0&&last?.c>0?(last.c/first.c-1)*100:null;if(rv!==null)h=h.replace(/(<span class="(?:positive|negative|neutral)">漲跌[^<]*<\/span>)/,`$1<span class="stock-range-return ${rv>=0?'positive':'negative'}" title="${first.date}～${last.date}：畫面第一根收盤到最後一根收盤">區間 ${rv>=0?'+':''}${rv.toFixed(2)}%</span>`);return true?h.replace('<div class="trade-chart-actions">',`<div class="trade-chart-actions"><span class="stock-k-periods ik-periods">${[['day','日'],['week','週'],['month','月']].map(([k,t])=>`<button type="button" data-ik-interval="${k}" aria-pressed="${ikInterval===k}" class="${ikInterval===k?'active':''}">${t}K</button>`).join('')}</span>`).replace(/成交量 ([\d,.]+) 股/g,(m,n)=>'成交金額 '+yi(n)).replace(/(量MA(?:5|10)) ([\d,.]+)/g,(m,k,n)=>k+' '+yi(n)):h}}
 // 看單日（滑鼠移過／手機長按）時：量改標成交金額、保留區間漲跌
 if(typeof updateInspection==='function'){const baseInspect=updateInspection;updateInspection=function(g){baseInspect(g);try{const el=tradeChartElement(g.id);if(!el?.closest('.industry-kline'))return;const head=el.querySelector('.volume-head b');if(head&&/股$/.test(head.textContent))head.textContent=head.textContent.replace(/成交量 ([\d,.]+) 股/,(m,n)=>'成交金額 '+(Number(n.replace(/,/g,''))/1e8).toFixed(1)+' 億');const s=tradeChartStore.get(g.id),sum=el.querySelector('.chart-summary');if(s&&sum&&!sum.querySelector('.stock-range-return')){const f=s.all[s.start],l=s.all[s.start+s.count-1];if(f?.c>0&&l?.c>0){const v=(l.c/f.c-1)*100;sum.insertAdjacentHTML('beforeend',`<span class="stock-range-return ${v>=0?'positive':'negative'}">區間 ${v>=0?'+':''}${v.toFixed(2)}%</span>`)}}}catch{}}}
 // 均線數值列（和個股一樣：5MA 10MA 20MA… 跟著游標那天的數值）
 function paintIkRails(){if(typeof maAxisRows!=='function')return;for(const chart of document.querySelectorAll('.industry-kline .trade-chart')){const state=tradeChartStore.get(chart.dataset.tradeChart),head=chart.querySelector('.trade-chart-head');if(!state||!head)continue;let rail=head.querySelector('.ma-axis-rail');if(!rail){rail=document.createElement('aside');rail.className='ma-axis-rail';head.append(rail)}
  rail.innerHTML=maAxisRows(state).map(r=>`<button type="button" data-ma-axis="${r.n}" class="${r.shown?'':'ma-hidden'}" style="--ma-color:${r.color}"><span>${r.n}MA${r.shown?'':' · 隱藏'}</span><b>${finite(r.value)?decimal(r.value,2):'—'}</b></button>`).join('')}}
 {const r0=renderTradeChart;renderTradeChart=function(id){r0(id);if(tradeChartElement(id)?.closest('.industry-kline'))paintIkRails()};const u0=updateInspection;updateInspection=function(g){u0(g);if(tradeChartElement(g.id)?.closest('.industry-kline'))paintIkRails()};const p0=renderPanel;renderPanel=function(...a){p0(...a);paintIkRails()}}
 document.addEventListener('click',e=>{const b=e.target.closest?.('[data-ik-interval]');if(!b)return;ikInterval=b.dataset.ikInterval;try{localStorage.setItem('atlas-industry-kline-interval-v1',ikInterval)}catch{}if(typeof renderPanel==='function')renderPanel()});
 document.addEventListener('toggle',e=>{const d=e.target;if(!(d instanceof HTMLDetailsElement)||!d.matches('[data-industry-kline]'))return;open=d.open;try{localStorage.setItem(OPEN_KEY,open?'1':'0')}catch{}},true);
 const st=document.createElement('style');st.textContent=`
.industry-kline{margin:6px 0 10px;border:1px solid var(--edge,rgba(120,140,150,.3));border-radius:10px;padding:6px 10px;background:var(--card,rgba(255,255,255,.4))}
.industry-kline summary{cursor:pointer;font-weight:800;font-size:14px;color:var(--text,inherit);display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 8px;list-style:revert}
.industry-kline summary small{font-weight:400;font-size:11px;color:var(--muted,#6b7a85)}
.industry-news-block{margin:0 0 10px;border:1px solid var(--edge,rgba(120,140,150,.3));border-radius:10px;padding:6px 10px;background:var(--card,rgba(255,255,255,.4))}
.industry-news-block>summary{cursor:pointer;font-weight:800;font-size:14px;color:var(--text,inherit)}
.industry-news-block .ik-news{border-top:0;margin-top:4px}.industry-news-block .ik-news h4{display:none}
.industry-kline .ik-strip{margin:6px 0 2px;padding:4px 8px}.industry-kline .ik-strip strong{font-size:20px}
.industry-kline .trade-chart-actions{gap:4px;flex-wrap:wrap}
.industry-kline .trade-chart-actions button{font-size:12px;padding:3px 9px;min-height:0;min-width:0;line-height:1.3;border-radius:7px}
.industry-kline .ik-periods{display:inline-flex;gap:3px;margin-right:auto}
@media (max-width:480px){.industry-kline .trade-chart-actions{gap:3px;flex-wrap:nowrap}.industry-kline .trade-chart-actions button{font-size:11px;padding:2px 6px}.industry-kline .ik-periods{gap:2px}}
.industry-kline .ik-periods button.active,.industry-kline .ik-periods button[aria-pressed=true]{background:var(--accent,#166b69);border-color:var(--accent,#166b69);color:#fff}`;document.head.append(st);

 // 看單日的十字線、收盤價橫線、價格標籤等樣式：把個股 K 線（.stock-terminal）的圖表樣式複製一份給產業 K 線，外觀與操作一致
 function cloneChartCss(){try{const want=/trade-chart|crosshair|inspection|market-chart|volume-|chart-summary|ma-axis|stock-k-periods|trade-chart-actions|plot-label|svg-label|cursor-price|sync-cross|terminal-data-module|terminal-module|terminal-chip|synced-chip|chip-chart|finance-mini|pe-river|chip-summary|terminal-left-data|data-settings|broker-chip-pane|paired-chip|analysis-chart|chart-grid/,out=[];
  const walk=(rules,wrap)=>{for(const r of rules){if(r.cssRules&&r.media){walk(r.cssRules,`@media ${r.media.mediaText}`);continue}if(!r.selectorText||!r.selectorText.includes('.stock-terminal'))continue;const parts=r.selectorText.split(',').map(x=>x.trim()).filter(x=>x.includes('.stock-terminal')&&want.test(x)&&!/\.stock-terminal[.\[]/.test(x));if(!parts.length)continue;const sel=parts.map(x=>x.replace(/\.stock-terminal/g,'.industry-kline')).join(',');const css=`${sel}{${r.style.cssText}}`;out.push(wrap?`${wrap}{${css}}`:css)}};
  for(const sh of document.styleSheets){let rules;try{rules=sh.cssRules}catch{continue}if(rules)walk(rules,'')}
  const tag=document.getElementById('ik-cloned-css')||Object.assign(document.createElement('style'),{id:'ik-cloned-css'});tag.textContent=out.join('\n');document.head.append(tag)}catch{}}
 setTimeout(cloneChartCss,1200);
})();