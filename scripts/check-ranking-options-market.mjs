import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {JSDOM,VirtualConsole} from 'jsdom';

// Execute the actual page's classic scripts in order. Function-only tests missed
// a removed hero heading that aborted atlas.js and every dependent workspace.
const html=readFileSync('dist/client/index.html','utf8');
for(const width of [390,820,1440]){
 const errors=[],tasks=[],virtualConsole=new VirtualConsole();
 virtualConsole.on('jsdomError',error=>errors.push(error.message));
 const dom=new JSDOM(html,{url:'https://atlas.test',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole});
 const w=dom.window,context=dom.getInternalVMContext();
 w.innerWidth=width;
 w.localStorage.setItem('atlas-theme-level','4');
 w.localStorage.setItem('atlas-ranking-two-rows','true');
 w.localStorage.setItem('atlas-ranking-mode-v1','watch');
 w.localStorage.setItem('atlas-ranking-sort-v1',JSON.stringify([['momentum-watch',{key:'foreign',dir:'asc'}]]));
 w.localStorage.setItem('atlas-ranking-columns-scroll-v1',JSON.stringify([['momentum-watch',280]]));
 w.matchMedia=query=>({matches:query.includes('(max-width:600px),')?width<=1100:query.includes('max-width')?width<=Number(query.match(/max-width:\s*(\d+)/)?.[1]):query.includes('min-width')?width>=Number(query.match(/min-width:\s*(\d+)/)?.[1]):false,addEventListener(){},removeEventListener(){}});
 w.ResizeObserver=w.IntersectionObserver=class{observe(){}unobserve(){}disconnect(){}};
 w.requestAnimationFrame=callback=>{tasks.push(callback);return tasks.length};
 w.cancelAnimationFrame=()=>{};
 w.setTimeout=(callback,delay)=>{if(!delay)tasks.push(callback);return tasks.length};
 w.setInterval=()=>1;w.requestIdleCallback=callback=>{tasks.push(callback);return tasks.length};
 // Keep network requests pending: cached rankings must work before any response.
 w.fetch=()=>new Promise(()=>{});
 w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=function(){};
 w.HTMLElement.prototype.scrollTo=function(){};
 w.HTMLCanvasElement.prototype.getContext=()=>null;
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
 w.CSS={escape:value=>String(value)};w.structuredClone=structuredClone;
 const run=code=>vm.runInContext(code,context,{timeout:20000});
 const drain=()=>{for(let i=0;tasks.length&&i<100;i++)tasks.shift()(i);assert.equal(tasks.length,0,'interaction queue must settle')};
 for(const script of [...w.document.scripts]){
  if(script.type==='application/json'||script.type==='module')continue;
  const src=script.getAttribute('src');
  vm.runInContext(src?readFileSync('dist/client/'+src.split('?')[0].replace(/^\//,''),'utf8'):script.textContent,context,{filename:src||'inline',timeout:20000});
 }
 drain();
 assert.equal(run("JSON.stringify([null,NaN,0,39.9,40,69.9,70,100].map(scoreTier))"),JSON.stringify(['unknown','unknown','low','low','medium','medium','high','high']));
 assert.ok(run("tierScoreMarkup('<button class=\"score-value-button\">70.0</button>').includes('data-score-tier=\"high\"')"));
 assert.equal(run("mapView.dataset.view"),'flat','map must use stable flat surface');
 assert.ok(w.document.querySelectorAll('#cards [data-chain]').length>0,'map cards exist before live responses');
 assert.equal(w.document.body.hasAttribute('data-desktop-navigation'),width===1440);
 if(width===1440){
  const panel=w.document.querySelector('#panel');
  w.document.querySelector('button[data-desktop-destination="map"]').click();drain();
  assert.equal(w.document.body.dataset.desktopDestination,'map');
  assert.equal(w.document.querySelector('button[data-desktop-destination="map"]').getAttribute('aria-pressed'),'true');
  assert.equal(w.document.querySelector('#panel'),panel);
  w.document.querySelector('button[data-desktop-destination="ranking"]').click();drain();
  assert.equal(w.document.body.dataset.desktopDestination,'ranking');
 }
 assert.equal(w.document.documentElement.classList.contains('atlas-starting'),false);
 run('setMainRankingExpansion(true)');
 assert.equal(w.localStorage.getItem('atlas-ranking-expand-all-v1'),'true');
 for(const scope of ['momentum-rank','momentum-watch','momentum-volume','momentum-turnover'])assert.equal(run(`rankingPage(Array(150).fill(0),'${scope}').length`),100);
 run('setMainRankingExpansion(false)');
 // Multi-code input must filter before pagination and highlight every matching sector.
 run("momentumMode='rank';market='TW';stockSearchInput.value='2330.3037';showStockSearch(false)");drain();
 assert.equal(run('multiStockState.symbols.size'),2);
 assert.ok(run('multiStockState.groups.size')>=2);
 assert.ok(w.document.querySelectorAll('#cards .multi-stock-hit').length>=2);
 assert.deepEqual(Array.from(run("sortRankingRows([{co:{name:'台積電',symbol:'2330',yahoo:'2330.TW'}},{co:{name:'欣興',symbol:'3037',yahoo:'3037.TW'}},{co:{name:'其他',symbol:'9999',yahoo:'9999.TW'}}],'test',()=>0).map(r=>r.co.symbol)")),['2330','3037']);
 assert.deepEqual(Array.from(run("multiStockTokens('2330.TW,3037.TW')")),['2330.TW','3037.TW']);
 assert.deepEqual(Array.from(run("multiStockTokens('BRK.B')")),['BRK.B']);
 run("stockSearchInput.value='';showStockSearch(false)");drain();
 assert.equal(w.document.querySelectorAll('#cards .multi-stock-hit').length,0);
 run("rankingBatchPublished=new Map([...rankingBatchPublished]);unifiedMapCache.clear()");
 const same=run(`(()=>{const group=chain.find(g=>g.id==='foundry'),prior=rankingBatchPaint;rankingBatchPaint=true;const values=visibleCompanies(group).map(c=>rankingSortValue(c,mapSortState().key,rankingScores(c))).filter(finite);rankingBatchPaint=prior;const actual=atlasScore(group);return [actual.score,values.length?mean(values):null]})()`);
 assert.equal(same[0],same[1],'Map average must equal displayed stock scoring values');
 assert.equal(run('rankContextMove(0,[]).label'),'持平');
 assert.equal(run('rankContextMove(9,Array(20).fill(4)).label'),'大增');
 assert.equal(run('rankContextMove(1,Array(20).fill(4)).label'),'小增');
 assert.equal(run('rankContextMove(-9,Array(20).fill(4)).label'),'大減');
 assert.equal(run('rankContextMove(-1,Array(20).fill(4)).label'),'小減');
 assert.equal(run('rankContextMove(2,[])'),null,'Missing baseline is not a neutral rating');
 assert.equal(run('rankContextLevel(90,Array.from({length:20},(_,i)=>i+30)).label'),'極高');
 assert.equal(run('rankContextLevel(1,Array(20).fill(50)).label'),'極低');
 assert.equal(run('rankContextLevel(50,Array(20).fill(50)).label'),'中等');
 w.document.querySelector('[data-price-alert-manager]').click();
 assert.ok(w.document.querySelector('.price-alert-dialog[open] .price-alert-picker'),'toolbar opens reminder manager');
 const alertChoice=run('uniqCompanies()[0]');
 w.document.querySelector('.price-alert-picker input').value=alertChoice.yahoo;
 w.document.querySelector('.price-alert-picker').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
 assert.equal(w.document.querySelector('.price-alert-dialog').dataset.symbol,alertChoice.yahoo);
 assert.equal(w.document.querySelector('.price-alert-dialog select[name="direction"]'),null,'all reminders use touch without direction settings');
 w.document.querySelector('[data-price-alert-close]').click();
 // Exercise real settings events, numeric units, missing values and persisted conditions.
 run("renderRankOptions();rankOptionsDialog.showModal()");
 assert.equal(w.document.querySelectorAll('[data-rank-move]').length,0,'replace arrow buttons');
 const firstHandle=w.document.querySelector('[data-rank-drag]'),firstKey=firstHandle.dataset.rankDrag;
 firstHandle.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
 assert.equal(JSON.parse(w.localStorage.getItem('atlas-ranking-fields-v1')).order[1],firstKey,'keyboard reorder saved');
 const optionList=w.document.querySelector('.rank-options-list'),dialog=w.document.querySelector('.ranking-options-dialog');
 for(const row of optionList.children)row.getBoundingClientRect=()=>{const i=[...optionList.children].indexOf(row);return {top:i*50,height:50,bottom:(i+1)*50}};
 dialog.getBoundingClientRect=()=>({top:0,bottom:400});
 const pointer=(target,type,y)=>{const e=new w.MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientY:y});Object.defineProperty(e,'pointerId',{value:7});Object.defineProperty(e,'pointerType',{value:'touch'});target.dispatchEvent(e)};
 const reorderAnimations=[];for(const row of optionList.children)row.animate=(frames,options)=>{reorderAnimations.push({frames,options});return {cancel(){}}};
 const dragHandle=optionList.firstElementChild.querySelector('[data-rank-drag]'),dragKey=dragHandle.dataset.rankDrag;
 pointer(dragHandle,'pointerdown',25);pointer(dialog,'pointermove',140);
 assert.match(dragHandle.closest('[data-option-row]').style.transform,/translate3d/,'dragged row follows pointer');
 assert.ok(reorderAnimations.some(a=>a.options.duration===180&&a.frames[0].transform!==a.frames[1].transform),'displaced rows animate into position');
 pointer(dialog,'pointerup',140);drain();
 assert.equal(dragHandle.closest('[data-option-row]').style.transform,'','release clears drag transform');
 assert.equal(JSON.parse(w.localStorage.getItem('atlas-ranking-fields-v1')).order[2],dragKey,'touch drag saves destination');
 const savedOrder=run('JSON.stringify(rankOptions.order)'),cancelHandle=optionList.firstElementChild.querySelector('[data-rank-drag]');
 pointer(cancelHandle,'pointerdown',25);pointer(dialog,'pointermove',240);pointer(dialog,'pointercancel',240);drain();
 assert.equal(JSON.stringify([...optionList.children].map(n=>n.dataset.optionRow)),savedOrder,'cancel restores original order');
 run('renderRankOptions()');
 assert.equal(JSON.stringify([...w.document.querySelectorAll('[data-option-row]')].map(n=>n.dataset.optionRow)),savedOrder,'reopening preserves order');

 w.document.querySelector('[data-filter-add]').click();
 let field=w.document.querySelector('[data-filter-field]');field.value='name';field.dispatchEvent(new w.Event('change',{bubbles:true}));
 w.document.querySelector('[data-filter-value]').value='THIS_STOCK_DOES_NOT_EXIST_243';
 w.document.querySelector('[data-filter-apply]').click();drain();
 assert.equal(JSON.parse(w.localStorage.getItem('atlas-ranking-filters-v1'))[0].value,'THIS_STOCK_DOES_NOT_EXIST_243');
 assert.equal(run("sortRankingRows([{co:{name:'測試',symbol:'2330',yahoo:'2330.TW'}}],'test',()=>0).length"),0);

 w.document.querySelector('[data-filter-clear]').click();drain();
 assert.equal(w.localStorage.getItem('atlas-ranking-filters-v1'),'[]');
 assert.equal(run("sortRankingRows([{co:{name:'測試',symbol:'2330',yahoo:'2330.TW'}}],'test',()=>0).length"),1);
 run('rankOptionsDialog.close()');
 if(width===820){
  assert.equal(run("matchMedia('(max-width:600px), (min-width:601px) and (max-width:1100px) and (orientation:portrait) and (pointer:coarse)').matches"),true);
  w.document.querySelector('[data-mobile-destination="map"]').click();drain();
  assert.equal(w.document.body.dataset.mobileDestination,'map');
  w.document.querySelector('[data-mobile-destination="ranking"]').click();drain();
 }

 run("momentumMode='rank';renderMomentumBoard();applyRankingLayout()");drain();
 assert.ok(w.document.querySelector('[data-rank-options]'));
 const co=run('uniqCompanies().find(c=>c.market==="TW")');
 assert.match(run(`rankingCells(${JSON.stringify(co)})`),/rank-score-parts.*技術分／籌碼分/);
 run(`ownership.rows['${co.symbol}']={date:'2026-10-16',over400:55,over1000:40};ownership.series={'${co.symbol}':[{date:'2026-10-08',over400:54,over1000:40.5}]}`);
 assert.equal(run(`rankingHolder(${JSON.stringify(co)},'holder400').value`),1);
 assert.equal(run(`rankingHolder(${JSON.stringify(co)},'holder1000').value`),-.5);
 run(`ownership.series['${co.symbol}'][0].date='2026-09-25'`);
 assert.equal(run(`rankingHolder(${JSON.stringify(co)},'holder400').value`),null);
 // Real table construction and quote writes retain canonical indices after visual reorder.
 const board=w.document.querySelector('#momentumBoard');
 board.innerHTML=run(`'<div class="momentum-controls"></div><table class="momentum-table"><thead><tr>'+sortableHeader('momentum-rank','rank','個股')+rankingHeaders('momentum-rank')+'</tr></thead><tbody><tr data-momentum-stock="${co.yahoo}"><td>公司</td>'+rankingCells(${JSON.stringify(co)})+'</tr></tbody></table>'`);
 run("rankOptions.order=['holder400',...rankDefaultOrder.filter(k=>k!=='holder400')];rankOptions.hidden=['foreign'];rankingTwoRows=false;saveRankOptions()");
 let row=board.querySelector('tbody tr');assert.equal(row.children[1].dataset.rankField,'price');assert.equal(row.children[14].dataset.rankField,'holder400');assert.equal(row.children[14].style.gridColumn,'2');assert.ok(row.children[6].classList.contains('rank-field-hidden'));
 assert.equal(JSON.parse(w.localStorage.getItem('atlas-ranking-fields-v1')).order[0],'holder400');
 assert.equal(run("accountPending.get('rankingOrder')[0]"),'holder400');
 assert.equal(run("accountPending.get('rankingHidden')[0]"),'foreign');
 run("accountSyncApplying=true;applyAccountRankPreferences({rankingOrder:['trust'],rankingHidden:['price']});accountSyncApplying=false");
 assert.equal(run('rankOptions.order[0]'),'trust');assert.equal(JSON.parse(w.localStorage.getItem('atlas-ranking-fields-v1')).hidden[0],'price');
 run("rankOptions.order=['holder400',...rankDefaultOrder.filter(k=>k!=='holder400')];rankOptions.hidden=['foreign'];saveRankOptions()");
 run("mergeRankingOwnership({rows:{'9999':{date:'2026-11-05',over400:70,over1000:50}}});mergeRankingOwnership({rows:{'9999':{date:'2026-10-01',over400:60,over1000:40}}})");
 assert.equal(run("ownership.rows['9999'].date"),'2026-11-05');
 run('rankingTwoRows=true;applyRankingLayout()');assert.equal(row.children[14].style.gridColumn,'2');assert.equal(row.children[14].style.gridRow,'1');assert.equal(row.children[1].style.gridRow,'2');
 // Live updates still target price, change and volume after user reordered tracks.
 run(`officialLimitQuotes['${co.yahoo}']={price:123,changePct:2,sessionDate:'2026-12-31',status:'closed',source:'TWSE MIS',asOf:1798704000};refreshLimitQuoteCells()`);
 assert.match(row.children[1].textContent,/123/);assert.ok(!row.children[14].textContent.includes('123'));
 board.querySelector('[data-rank-options]').click();assert.ok(w.document.querySelector('.ranking-options-dialog').open);w.document.querySelector('[data-rank-close]').click();
 assert.equal(w.document.querySelector('.topbar').firstElementChild.dataset.marketOpen,'');
 run("marketOverview.TWSE.bars=Array.from({length:30},(_,i)=>({date:'2026-09-'+String(i+1).padStart(2,'0'),o:100+i,h:102+i,l:99+i,c:101+i,v:1000}));marketOverview.TWSE.days=[{date:'2026-09-29',foreign:200000000,trust:100000000,margin:510000000,marginChange:-10000000},{date:'2026-09-30',foreign:100000000,trust:-200000000,margin:500000000,marginChange:10000000}];marketDialog.showModal();marketPaintChart()");
 assert.ok(w.document.querySelector('.market-dialog .market-chart'));assert.equal(w.document.querySelectorAll('.market-chip-panel').length,5);assert.match(w.document.querySelector('.market-chip-panel').textContent,/1.00億/);
 assert.equal(w.document.querySelectorAll('.market-cumulative-line').length,2);
 const marginPanel=w.document.querySelector('[data-market-chip-panel="margin"]');
 assert.equal(marginPanel.querySelectorAll('.market-margin-change-bar').length,2,'daily margin changes must be columns');
 assert.ok(marginPanel.querySelector('.market-margin-balance-line'),'margin balance line remains visible');
 assert.equal(Number(marginPanel.querySelector('.market-margin-change-bar').getAttribute('height')),56,'daily changes receive a larger independent plotting range');
 assert.match(marginPanel.querySelector('[data-chip-date]').textContent,/2026-09-30.*增減 \+0.10億/);
 assert.equal(marginPanel.querySelector('[data-date="2026-09-29"]').getAttribute('fill'),'var(--fall,#25806d)');
 assert.ok(run("marketRefreshDates('TWSE').some(date=>date>'2026-09-30')"),'recent margin reports must be requested even when the index history is stale');
 assert.ok(run("(()=>{const a=[{date:'2026-09-30',c:100}];return marketMergeRows(a,[{...a[0]}])===a&&marketMergeRows(a,[{date:'2026-09-30',c:101}])!==a})()"),'identical polls retain references; corrections invalidate them');
 assert.ok(run("(()=>{const a=marketOverview.TWSE.bars;return marketAggregateBars(a,'day')===marketAggregateBars(a,'day')})()"),'unchanged aggregation is reused');
 assert.equal(marginPanel.querySelector('svg').textContent.includes('餘額（億）'),false,'duplicate plot headings removed');
 const normalFetch=w.fetch;
 w.fetch=async url=>({ok:true,json:async()=>({row:{date:'2026-10-21',margin:620000000,marginChange:-8000000}})});
 await run("refreshMarketDays('TWSE',['2026-10-21'])");w.fetch=normalFetch;
 assert.equal(run("marketOverview.TWSE.days.find(row=>row.date==='2026-10-21').marginChange"),-8000000);
 assert.ok(w.document.querySelector('.market-pinned .market-chart'));
 assert.ok(w.document.querySelector('.market-chip-scroll .market-chip-host'));
 assert.equal(run('JSON.stringify(marketCumulativePoints([{value:100},{value:null},{value:-30}]).map(p=>[p.value,p.total,p.missing]))'),'[[100,100,0],[null,100,1],[70,70,1]]');
 run('tradeChartStore.get(overviewChartId).cursor=0;marketInspectChips(tradeChartStore.get(overviewChartId))');
 assert.match(w.document.querySelector('[data-chip-date]').textContent,/2026-09-01/);
 assert.equal(w.document.querySelector('[data-chip-value]').textContent,'—');
 assert.ok(run("(()=>{const s=tradeChartStore.get(overviewChartId),a=marketChipPoints(s,'foreign');s.cursor=1;return a===marketChipPoints(s,'foreign')&&marketCumulativePoints(a)===marketCumulativePoints(a)})()"),'cursor inspection reuses historical calculation');
 assert.ok(run("(()=>{const s=tradeChartStore.get(overviewChartId),a=marketChipPoints(s,'foreign');marketOverview.TWSE.days=marketOverview.TWSE.days.map(r=>({...r,foreign:r.foreign+1}));return a!==marketChipPoints(s,'foreign')})()"),'new chip data invalidates memo');
 const chipNode=w.document.querySelector('[data-market-chip-panel]');run('marketPaintChips();marketPaintChips()');
 const stableChipNode=w.document.querySelector('[data-market-chip-panel]');run('marketPaintChips()');assert.equal(w.document.querySelector('[data-market-chip-panel]'),stableChipNode,'unchanged panels must retain DOM');

 run("marketApplyBars('TWSE',[{date:'2026-10-01',o:130,h:135,l:128,c:134}])");drain();assert.equal(run("marketOverview.TWSE.bars.at(-1).date"),'2026-10-01');if(width<1101)assert.equal(run("tradeChartStore.get(overviewChartId).all.at(-1).date"),'2026-10-01');


 if(width===1440){
  run("marketOverview.TPEX.bars=marketOverview.TWSE.bars.map(b=>({...b,c:b.c+100}));marketOverview.TPEX.days=marketOverview.TWSE.days.map(d=>({...d,foreign:300000000}));paintCompare()");
  drain();
  assert.equal(w.document.querySelectorAll('.market-compare .market-chip-panel').length,10);
  assert.equal(w.document.querySelectorAll('.market-compare .market-cumulative-line').length,4);
  const left=w.document.querySelector('[data-compare-market="TWSE"] [data-chip-value]').textContent;
  run("tradeChartStore.get(compareCharts.get('TPEX')).cursor=0;marketInspectChips(tradeChartStore.get(compareCharts.get('TPEX')))");
  assert.equal(w.document.querySelector('[data-compare-market="TWSE"] [data-chip-value]').textContent,left,'right cursor must not alter left chips');
  const ids=run("JSON.stringify([...compareCharts])");
  w.document.querySelector('.compare-chip-scroll').scrollTop=80;
  run("paintCompare()");drain();
  assert.equal(run("JSON.stringify([...compareCharts])"),ids);
  assert.equal(w.document.querySelector('.compare-chip-scroll').scrollTop,80);
  run("benchmarkCache.set('DJI',{status:'ok',data:{bars:marketOverview.TWSE.bars,price:134,previous:130}});paintBenchmark('DJI')");
  assert.equal(run("tradeChartStore.get(overseasHost.querySelector('[data-trade-chart]').dataset.tradeChart).isComposite"),false);
 }

 // Visible return changes with the selected window, independently of today's quote.
 assert.ok(Math.abs(run("visibleMarketReturn({all:[{date:'a',c:100},{date:'b',c:110},{date:'c',c:121}],start:0,count:3}).value")-21)<1e-9);
 assert.ok(Math.abs(run("visibleMarketReturn({all:[{date:'a',c:100},{date:'b',c:110},{date:'c',c:121}],start:1,count:2}).value")-10)<1e-9);
 // Country hierarchy and both market indicator rows share the candle viewport.
 run("benchmarkCache.set('DJI',{status:'ok',loadedAt:Date.now(),data:{bars:marketOverview.TWSE.bars,price:134,previous:130}})");
 w.document.querySelector('[data-market-country="US"]').click();drain();
 assert.equal(w.document.querySelectorAll('.market-index-row button').length,4);
 assert.equal(w.document.querySelectorAll('.global-indicators [data-market-indicator]').length,2);
 assert.match(w.document.querySelector('.global-indicators').textContent,/MACD.*KD/s);
 const stableChart=w.document.querySelector('.global-market-detail [data-trade-chart]');
 run("paintBenchmark('DJI')");drain();
 assert.equal(w.document.querySelector('.global-market-detail [data-trade-chart]'),stableChart,'live refresh must preserve overseas chart DOM');
 run("tradeChartStore.get(overseasHost.querySelector('[data-trade-chart]').dataset.tradeChart).pointers.set(1,{x:10,y:10});benchmarkCache.get('DJI').data={...benchmarkCache.get('DJI').data,bars:benchmarkCache.get('DJI').data.bars.map((b,i,a)=>i===a.length-1?{...b,c:999}:b)};paintBenchmark('DJI')");
 run("tradeChartStore.get(overseasHost.querySelector('[data-trade-chart]').dataset.tradeChart).pointers.clear();flushMarketGesture()");drain();
 assert.equal(run("tradeChartStore.get(overseasHost.querySelector('[data-trade-chart]').dataset.tradeChart).all.at(-1).c"),999,'latest received candle applied after gesture');

 w.document.querySelector('[data-market-country="TW"]').click();drain();
 assert.ok(w.document.querySelector('.market-chip-host [data-market-indicator="macd"]')||w.document.querySelector('.compare-chip-host [data-market-indicator="macd"]'));
 const flat=run("calculateTechnicalHistory(Array.from({length:80},(_,i)=>({date:String(i),h:100,l:100,c:100})),false)");
 assert.equal(flat.macd.at(-1).value,0);assert.equal(flat.kd.at(-1).value,50);
 run(`for(const k of Object.keys(flowDays))delete flowDays[k];flowDays['20261020']={markets:{TWSE:'ok',TPEX:'ok'},details:{'${co.symbol}':{market:'${co.yahoo.endsWith('.TWO')?'TPEX':'TWSE'}',foreign:100}}};flowDays['20261016']={markets:{TWSE:'ok',TPEX:'ok'},details:{'${co.symbol}':{market:'${co.yahoo.endsWith('.TWO')?'TPEX':'TWSE'}',foreign:100}}};quotes['${co.yahoo}']={bars:[{date:'2026-10-16'},{date:'2026-10-19'},{date:'2026-10-20'}]}`);
 assert.equal(run(`signedFlowDays(${JSON.stringify(co)},'foreign').value`),1,'must stop at missing traded day');
 assert.equal(run(`signedFlowDays(${JSON.stringify(co)},'foreign').censored`),true);
 const market=co.yahoo.endsWith('.TWO')?'TPEX':'TWSE';
 run(`flowDays['20261021']={markets:{${market}:'unavailable'},details:{}}`);
 assert.equal(run(`signedFlowDays(${JSON.stringify(co)},'foreign').date`),'20261020','a failed newer report must not hide the last official day');
 assert.match(run(`rankDayCell(${JSON.stringify(co)},'foreign')`),/待更新/);
 run(`flowDays['20261021']={markets:{${market}:'ok'},details:{'${co.symbol}':{market:'${market}',foreign:0,trust:200}}}`);
 assert.equal(run(`signedFlowDays(${JSON.stringify(co)},'foreign').value`),0,'official zero must end the buying streak');
 assert.equal(run(`signedFlowDays(${JSON.stringify(co)},'trust').value`),1,'trust streak is independent of foreign flow');
 assert.equal(run(`buyerStreak(${JSON.stringify(co)},'trust').n`),1,'screening uses the same verified trading days');

 const overseas=run("uniqCompanies().find(c=>c.market==='US')");assert.ok(overseas);
 for(const id of ['over400','over1000','trust','foreign','margin','main','change400','change1000'])assert.equal(run(`terminalModuleCard(${JSON.stringify(overseas)},'chips:${id}','left')`),'','overseas must omit '+id);
 assert.equal(run(`terminalModuleSupported(${JSON.stringify(overseas)},'chips:macd')`),true);
 assert.equal(run(`terminalModuleSupported(${JSON.stringify(co)},'chips:over400')`),true);

 // Overseas industry terminals show two actual technical plots even with legacy Taiwan-only preferences.
 run(`quotes['${overseas.yahoo}']={bars:Array.from({length:80},(_,i)=>({date:new Date(Date.UTC(2026,6,i+1)).toISOString().slice(0,10),o:100+i,h:103+i,l:99+i,c:101+i,v:10000})),price:180};active='${overseas.groupId}';selectedCompany='${overseas.yahoo}';terminalExpanded=false;renderPanel()`);drain();
 assert.deepEqual([...w.document.querySelectorAll('.terminal-left-data [data-analysis-module]')].map(n=>n.dataset.analysisModule),['chips:macd','chips:kd']);
 assert.equal(w.document.querySelectorAll('.terminal-left-data .technical-indicator-svg').length,2);
 assert.match(w.document.querySelector('[data-analysis-module="chips:macd"]').textContent,/DIF .*DEA/);
 assert.match(w.document.querySelector('[data-analysis-module="chips:kd"]').textContent,/K .*D /);
 // An empty minute chart keeps the same reserved slot as a populated chart.
 run(`delete intradayVolume['${co.yahoo}']`);
 assert.match(run(`intradayPriceCell(${JSON.stringify(co)})`),/intraday-spark intraday-placeholder/);
 assert.equal(run(`industryAnchorKey(Object.assign(document.createElement('p'),{textContent:'營收 2026 年 10 月'}))`),run(`industryAnchorKey(Object.assign(document.createElement('p'),{textContent:'營收 2026 年 11 月'}))`));
 // The table chart renders a real minute path once the focused fetch returns one.
 run(`intradayVolume['${co.yahoo}']={sessionDate:'2026-10-20',asOf:1792490400,price:101,previousClose:100,status:'closed',series:[{minute:0,price:100},{minute:1,price:101}]}`);
 board.innerHTML=`<table><tbody><tr data-momentum-stock="${co.yahoo}"><td>公司</td><td class="rank-price-cell"><b>101</b><small class="intraday-empty">資料待取得</small></td></tr></tbody></table>`;
 run(`refreshMinutePriceCells(new Set(['${co.yahoo}']))`);
 assert.ok(board.querySelector('.intraday-spark path'),'minute chart must replace the placeholder');
 // Each stock is compared with its own peers, with a minimum aligned history.
 const sector=run("uniqCompanies().find(c=>!c.groupId.startsWith('official-')&&uniqCompanies().filter(p=>p.groupId===c.groupId&&p.market===c.market).length>=3)");
 assert.ok(sector);
 run(`uniqCompanies().filter(c=>c.groupId===${JSON.stringify(sector.groupId)}&&c.market===${JSON.stringify(sector.market)}).forEach((c,i)=>{quotes[c.yahoo]={bars:Array.from({length:21},(_,d)=>({date:'2026-10-'+String(d+1).padStart(2,'0'),c:100+d*2+Math.sin(d)*3+i*.1}))}})`);
 const linkage=run(`coMoveMetric(${JSON.stringify(sector)})`);
 assert.ok(linkage.value!==null&&linkage.days>=12&&linkage.n>=2,JSON.stringify(linkage));
 assert.match(linkage.detail,/共同.*日/);
 assert.equal(errors.length,0,errors.join('\n'));console.log('PASS width '+width+': holder gaps, persistent fields, canonical live writes, two-row order, market candles/chips');
 dom.window.close();
}
