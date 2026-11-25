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
 w.matchMedia=query=>({matches:query.includes('max-width')?width<=Number(query.match(/max-width:\s*(\d+)/)?.[1]):query.includes('min-width')?width>=Number(query.match(/min-width:\s*(\d+)/)?.[1]):false,addEventListener(){},removeEventListener(){}});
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
 const doc=w.document;
 assert.equal(run('new Set(chain.map(g=>g.id)).size'),run('chain.length'),'Map industry identifiers are unique');
 assert.equal(run('edges.every(e=>chain.some(g=>g.id===e[0])&&chain.some(g=>g.id===e[1]))'),true,'Every map connection has valid source and destination');
 assert.equal(run('currentMapGroups().every(g=>document.querySelector(`#cards [data-chain="${g.id}"]`))'),true,'Every visible group has a rendered map card');
 assert.equal(run("dcMapIds.length"),35,'AI map includes detailed packaging and interconnect nodes');
 assert(doc.querySelector('#cards [data-chain="dc-eda"]'),'overseas-only sector survives the Taiwan market filter');
 assert(doc.querySelector('#cards [data-chain="dc-hbm"]').textContent.includes('韓國'),'HBM manufacturers show their correct geography');
 assert(doc.querySelector('#cards [data-chain="dc-gpu-cloud"]').textContent.includes('荷蘭'),'listing market cannot override headquarters');
 assert.equal(run("['NVDA','SNPS','NBIS'].every(s=>uniqCompanies().some(c=>c.yahoo===s&&c.market==='US'))"),true,'Listed US representatives are actionable');assert.equal(run("uniqCompanies().some(c=>c.yahoo==='000660.KS')"),false,'Non-US listings are not mislabeled US');
 assert.equal(run("parseCompanies(chain.find(g=>g.id==='dc-bbu')).length"),2,'BBU representatives retain actionable Taiwan company identities');
 run("openSectorDetail('dc-hbm')");
 assert.equal(doc.querySelectorAll('.dc-company-grid article').length,3,'HBM has three manufacturers with product roles');
 assert(doc.querySelector('.dc-company-grid a[href=\"https://www.micron.com/products/memory/hbm\"]'),'company source is inspectable');
 assert(doc.querySelector('.sector-relation-column').textContent.includes('AI先進封裝'),'HBM links to the packaging layer');
 run('sectorDialog.close()');
 run("chooseChain('dc-eda')");drain();
 assert(doc.querySelector('#panel .dc-industry-panel').textContent.includes('Synopsys'),'single-click overseas sector shows company information');
 assert(!doc.querySelector('#panel .momentum-table'),'overseas-only sector has no empty stock ranking window');
 assert.equal(doc.querySelectorAll('#lanes .lane').length,8,'AI view separates eight supply-chain roles');
 assert.equal(run("currentMapGroups().some(g=>g.id==='semi-cowos')"),true,'CoWoS detail is visible in AI map');
 assert.equal(run("mapStage(chain.find(g=>g.id==='network-optical-dsp'))"),4,'DSP belongs to component inputs, not cloud services');
 assert.equal(run("parseCompanies(chain.find(g=>g.id==='semi-soic')).length>0"),true,'Taiwan packaging detail has a real stock');
 assert.equal(run("chain.find(g=>g.id==='semi-soic').foreignSector"),false,'Taiwan representative is not classified as foreign');
 assert.equal(run("productFlowEvidence('semi-soic','semi-cowos').includes('tsmc.com')"),true,'stacking relationship has manufacturer evidence');
 run("chooseChain('dc-bbu')");drain();
 assert(doc.querySelector('#panel .industry-ranking'),'Taiwan sectors still expose their existing stock ranking');
 run("active=null;selectedCompany=null;drawMap();renderPanel()");drain();
 assert.equal(run("edges.some(e=>e[2]==='分類細分')"),false,'category hierarchy must not become a supply-chain arrow');
 assert.equal(run("edges.some(e=>e[0]==='ref-substrate'&&e[1]==='packaging')"),true);
 run("openSectorDetail('ref-substrate')");
 assert(doc.querySelector('.sector-relation-column'),'product details show real industry-flow columns');
 assert(doc.querySelector('.sector-relation-column a[href=\"https://ase.aseglobal.com/about-ase/\"]'),'flow has inspectable evidence');
 run('sectorDialog.close()');
 run('alignRankingIdentity()');
 assert(doc.querySelector('.rank-identity-layout>.momentum-rank'));
 assert(doc.querySelector('.rank-identity-layout>.momentum-star'));
 run("selectMomentumIndustry({name:'測試未收錄',yahoo:'9999.TW',groupId:'unmapped'})");
 assert.equal(doc.querySelector('.map-coverage-notice').hidden,false);
 assert(doc.querySelector('.map-coverage-notice').textContent.includes('產業地圖還未收錄'));
 const rankingStyles=doc.createElement('style');rankingStyles.textContent=readFileSync('dist/client/atlas-upgrades.css','utf8');doc.head.append(rankingStyles);
 assert.equal(doc.querySelectorAll('#momentumBoard tbody tr').length,20);
 run('beginQuoteRefresh();noteQuoteRefresh(12,9);endQuoteRefresh()');
 assert(doc.querySelector('[data-quote-freshness]').textContent.includes('部分未取得'),'partial fetch failures are visible');
 assert(doc.querySelector('[data-quote-freshness]').textContent.includes('動能排行榜'),'actual data dates are separate from check time');
 run('paintPublishedBoard({userAction:true})');
 assert(doc.querySelector('[data-quote-freshness]').textContent.includes('部分未取得'),'completed ranking redraw must preserve the real refresh result');
 assert(!doc.querySelector('[data-quote-freshness]').textContent.includes('載入中'),'batch publication cannot restore placeholder dates');
 assert.equal(doc.querySelectorAll('.mobile-function-nav [data-mobile-destination]').length,3);
 assert.equal(doc.documentElement.dataset.themeLevel,'4');
 assert(doc.querySelector('#momentumBoard .ranking-two-rows'));
 const stableBody=doc.querySelector('#momentumBoard tbody'),stableProgress=doc.querySelector('.ranking-batch-status');
 assert(stableProgress,'progress space is reserved on initial render');
 run('rankingBatchRunning=true;rankingBatchTotal=1981');
 for(const done of [0,64,960,1024,1981]){
  run(`rankingBatchDone=${done};paintBatchStatus()`);
  assert.equal(doc.querySelector('#momentumBoard tbody'),stableBody,'progress updates cannot replace the table');
  assert.equal(doc.querySelector('.ranking-batch-status'),stableProgress,'progress updates reuse their reserved slot');
  assert.equal(w.getComputedStyle(stableProgress).height,'18px','progress row height stays constant');
  assert.equal(w.getComputedStyle(doc.querySelector('.momentum-updated')).height,'36px','metadata height stays constant');
 }
 run('rankingBatchRunning=false;paintBatchStatus()');
 const stableTable=doc.querySelector('#momentumBoard .momentum-table');
 assert.equal(stableTable.querySelectorAll('colgroup col').length,stableTable.querySelectorAll('thead th').length,'all columns have fixed tracks');
 for(const mode of ['watch','volume','turnover','rank']){
  doc.querySelector(`[data-momentum-mode="${mode}"]`).click();drain();
  assert.equal(run('momentumMode'),mode);
 }
 const first=doc.querySelector('#momentumBoard [data-company]');
 assert(first,'cached ranking needs clickable company links');
 const symbol=first.dataset.company;
 const beforeSelectionTable=doc.querySelector('#momentumBoard tbody');
 first.click();
 assert(doc.querySelector('#panel .selection-pending'),'selection immediately replaces the old panel');
 assert.equal(doc.querySelector('#panel h2').textContent,run('chain.find(g=>g.id===active).name'));
 drain();
 assert.equal(doc.querySelector('#momentumBoard tbody'),beforeSelectionTable,'selecting a stock must not rebuild the leaderboard');
 assert.equal(run('momentumSourceSymbol'),symbol);
 assert.equal(run('selectedCompany'),null,'ranking must open industry first');
 assert(doc.querySelector('.industry-ranking'),'industry table must render');
 assert.equal(doc.querySelector('#panel').inert,false);
 assert(doc.querySelector('.industry-ranking [aria-current="true"]')?.classList.contains('momentum-selected-stock'),'industry selection is visible immediately');
 run('paintPublishedBoard({userAction:true});renderPanel({industryBatchCommit:true})');drain();
 assert.equal(doc.querySelector('.industry-ranking [aria-current="true"]')?.dataset.momentumStock,symbol,'refresh must retain selected stock');
 if(width<=600)assert.equal(doc.body.dataset.mobileDestination,'industry');
 const stock=[...doc.querySelectorAll('.industry-ranking [data-company]')].find(x=>x.dataset.company===symbol);
 assert(stock,'selected stock must appear in its industry');stock.click();drain();
 assert.equal(run('selectedCompany'),symbol);
 assert(doc.querySelector('.stock-terminal'),'stock chart must render');
 assert.equal(run('typeof terminalSplitDrag'),'object','split workspace initialized');
 doc.querySelector('[data-theme-cycle]').click();
 assert.equal(w.localStorage.getItem('atlas-theme-level'),doc.documentElement.dataset.themeLevel);
 doc.querySelector('[data-ranking-layout]').click();
 assert.equal(w.localStorage.getItem('atlas-ranking-two-rows'),'false');
 run('renderMomentumBoard({userAction:true})');drain();
 assert(!doc.querySelector('#momentumBoard .ranking-two-rows'));
 assert.equal(doc.querySelectorAll('[data-industry-family] option').length,15);
 // Verified topics are available without requests, and overlapping membership
 // never multiplies the global universe or changes a stock's stable home.
 assert.equal(run("companyForSymbol('6944.TW').groupId"),'ref-water');
 assert.equal(run("companyForSymbol('3443.TW').groupId"),'ref-asic');
 assert.equal(run("companyForSymbol('3037.TW').groupId"),'ref-substrate');
 assert.equal(run("uniqCompanies().filter(c=>c.market==='TW').length"),run("fullMarketDirectory.length"));
 assert(run("chain.filter(g=>g.referenceTopic).length>=28"));
 assert.equal(run("chain.find(g=>g.id==='ref-analog-power').segmentIds.length"),5);
 assert(run("parseCompanies(chain.find(g=>g.id==='ref-analog-power-segment-3')).some(c=>c.symbol==='6719')"));
 assert(run("chain.filter(g=>g.referenceSegment).every(g=>parseCompanies(g).length>0)"));
 assert(run("parseCompanies(chain.find(g=>g.id==='ref-water')).some(c=>c.symbol==='6944')"));
 run("openSectorDetail('ref-water')");
 assert.equal(doc.querySelectorAll('.reference-segment-grid article').length,8);
 doc.querySelector('[data-sector-detail="ref-water-segment-4"]').click();
 assert(doc.querySelector('.sector-drilldown [data-sector-company="6944.TW"]'));
 doc.querySelector('[data-sector-close]').click();
 run("openSectorDetail('ref-asic')");
 assert.equal(doc.querySelectorAll('.reference-segment-grid article').length,3);
 assert(doc.querySelector('.taxonomy-sources a').href.includes('asic-ip-design'));
 doc.querySelector('[data-sector-close]').click();
 const scoreButton=doc.querySelector('#momentumBoard [data-score-detail][data-score-dimension="technical"]');assert(scoreButton);const beforeSelection=run('selectedCompany');scoreButton.click();drain();assert(doc.querySelector('.score-detail-dialog').open);assert.equal(run('selectedCompany'),beforeSelection,'score click must not navigate');assert(doc.querySelector('.score-detail-dialog').textContent.includes('技術面11項'));assert.equal([...doc.querySelectorAll('.score-detail-dialog .score-component-detail')].find(el=>el.querySelector('summary').textContent.startsWith('技術面')).querySelectorAll('tbody tr').length,11);doc.querySelector('[data-score-detail-close]').click();
 // Verify selected stocks outside the visible industry page retain their rank.
 run(`expandedRankings.add('industry-'+active);rankingPageOffsets.set('industry-'+active,1000);renderIndustry(chain.find(x=>x.id===active))`);drain();
 assert(doc.querySelector('.industry-selected-outside [data-company]'),'selected outside page is surfaced in folding section');
 run('syncMomentumSelection()');
 assert(doc.querySelector('.industry-selected-outside tr').classList.contains('momentum-selected-stock'),'outside-page selection uses the same highlight');
 // Reproduce 6944: clicking fetches an unfinished daily candle. It remains scoreable.
 const zq=JSON.parse(readFileSync('dist/client/market-universe.json','utf8')).quotes['6944.TW'];
 assert(zq?.bars?.length>=65,'real 6944 history fixture');
 run(`quotes['6944.TW']=${JSON.stringify(zq)};const zco=companyForSymbol('6944.TW');intradayVolume[zco.yahoo]={};const complete=technicalDetail(zco);quotes[zco.yahoo]={...quotes[zco.yahoo],partial:true};const ongoing=technicalDetail(zco);if(ongoing.score!==complete.score)throw Error('intraday candle cannot erase score');active=zco.groupId;selectedCompany=null;momentumSourceSymbol=zco.yahoo;rankingBatchPublished=new Map([[zco.yahoo,{detail:ongoing,technical:ongoing.score,chips:70,continuity:80,report:companyReportScores(zco)}]]);renderPanel({userAction:true});`);drain();
 const sectorRow=doc.querySelector('.industry-ranking tr[data-momentum-stock="6944.TW"]');assert(sectorRow,'6944 industry row');
 assert.notEqual(sectorRow.querySelector('.momentum-rank').textContent,'—','clicked stock retains industry rank');
 assert(sectorRow.querySelector('.momentum-sector')?.textContent.includes('#'),'overall rank remains scored');
 const help=doc.querySelector('.industry-data-help');help.open=true;
 const wrap=doc.querySelector('.industry-ranking [data-table-drag]');wrap.scrollLeft=137;
 run('renderPanel()');drain();
 assert.equal(doc.querySelector('.industry-ranking tr[data-momentum-stock="6944.TW"]'),sectorRow,'individual responses must not replace visible rows');
 assert.equal(wrap.scrollLeft,137,'background responses retain horizontal position');assert(help.open,'background responses retain folding state');
 run(`const partial={...quotes['6944.TW'],bars:quotes['6944.TW'].bars.slice(-2),rvol:null};const merged=mergeQuoteObservation('6944.TW',partial);if(merged.bars.length<65||!finite(technicalDetail(companyForSymbol('6944.TW')).score))throw Error('short history cannot erase score');const latest=merged;mergeQuoteObservation('6944.TW',{...partial,date:'2000-01-01'});if(quotes['6944.TW']!==latest)throw Error('stale response cannot overwrite latest');`);
 // Selection and header sorting remain explicit actions, not blocked by the batch guard.
 const industryScope=run('"industry-"+active');
 doc.querySelector(`[data-rank-sort="${industryScope}"][data-sort-key="price"]`).click();drain();
 assert.equal(run(`rankingSortStates.get(${JSON.stringify(industryScope)}).key`),'price');
 // Viewport restoration anchors an industry row, not a financial card below it.
 const anchorRow=doc.querySelector('.industry-ranking tbody tr');
 const panelBox=doc.querySelector('#panel');panelBox.getBoundingClientRect=()=>({top:0,bottom:1000});
 let anchorTop=120;anchorRow.getBoundingClientRect=()=>({top:anchorTop,bottom:anchorTop+60});
 doc.scrollingElement=doc.documentElement;doc.scrollingElement.scrollTop=500;
 run('preserveIndustryViewport(()=>{})');assert.equal(doc.scrollingElement.scrollTop,500);
 w.__shiftIndustryAnchor=()=>{anchorTop+=42};run('preserveIndustryViewport(()=>window.__shiftIndustryAnchor())');
 assert.equal(doc.scrollingElement.scrollTop,542,'batch layout changes retain the visible industry row');
 run('rankingBatchPublished=new Map()');
 run(`quotes['2330.TW']=${JSON.stringify(JSON.parse(readFileSync('dist/client/market-universe.json','utf8')).quotes['2330.TW'])};publishedInstitutionTargets=${readFileSync('dist/client/institution-targets-data.json','utf8')}.targets;selectedCompany='2330.TW';active=uniqCompanies().find(x=>x.yahoo===selectedCompany).groupId;renderPanel()`);drain();
 assert.equal(doc.querySelectorAll('.institution-target-mark').length,4,'network-sourced targets are rendered on price axis');
 const targetToggle=doc.querySelector('[data-target-visible]'),targetLayer=doc.querySelector('.institution-target-labels');
 run('paintInstitutionTargets()');
 assert.equal(doc.querySelector('[data-target-visible]'),targetToggle,'repainting preserves the active control');
 assert.equal(doc.querySelector('.institution-target-labels'),targetLayer,'unchanged targets do not churn the chart DOM');
 const targetSvg=doc.querySelector('.stock-terminal .market-chart'),targetStage=targetSvg.parentElement;
 targetSvg.getScreenCTM=()=>({a:.6,d:.8,e:31,f:55});targetStage.getBoundingClientRect=()=>({left:11,top:15,width:600,height:400});
 run('paintInstitutionTargets()');
 for(const guide of doc.querySelectorAll('.institution-target-guide')){const price=Number(guide.dataset.targetPrice);const expected=run(`(()=>{const s=tradeChartStore.get(document.querySelector('.stock-terminal .trade-chart').dataset.tradeChart),g=s.plotGeometry;return g.y(Math.max(g.min,Math.min(g.max,${price})))})()`);assert.ok(Math.abs(Number(guide.getAttribute('d').split(' ')[2])-expected)<1e-7,'target connector uses the actual price scale after nonuniform resizing');const mark=[...doc.querySelectorAll('.institution-target-mark')].find(m=>Number(m.dataset.targetPrice)===price);assert.ok(Math.abs(Number(mark.dataset.targetAnchorY)-(40+.8*expected))<1e-7,'HTML marker anchor matches transformed SVG price');}
 for(const pointerType of ['mouse','touch']){
  const down=new w.MouseEvent('pointerdown',{bubbles:true,cancelable:true,button:0});Object.defineProperties(down,{pointerId:{value:91},pointerType:{value:pointerType}});targetToggle.dispatchEvent(down);
  assert.equal(down.defaultPrevented,false,'target checkbox must not start chart dragging');
  assert.equal(run('tradePointerOwners.has(91)'),false);
  const up=new w.MouseEvent('pointerup',{bubbles:true,button:0});Object.defineProperty(up,'pointerId',{value:91});targetToggle.dispatchEvent(up);
 }
 // This harness skips nonzero timers; advance the post-gesture quiet period.
 run('mobileQuietUntil=0;rankingLastInteraction=0');
 targetToggle.click();
 assert.equal(doc.querySelectorAll('.institution-target-mark,.institution-target-guide,.institution-target-labels').length,0,'hide removes labels and connectors immediately');
 assert.equal(w.localStorage.getItem('atlas-targets-visible-v1'),'false');
 run('renderTradeChart(document.querySelector(".stock-terminal .trade-chart").dataset.tradeChart)');drain();
 assert.equal(doc.querySelectorAll('.institution-target-mark').length,0,'chart redraw respects hidden preference');
 doc.querySelector('[data-target-visible]').click();
 assert.equal(doc.querySelectorAll('.institution-target-mark').length,4,'show restores selected banks');
 assert.equal(w.localStorage.getItem('atlas-targets-visible-v1'),'true');
 run('if(uniqCompanies()!==uniqCompanies())throw Error("directory should be reused while inputs are unchanged")');
 for(const mark of doc.querySelectorAll('.institution-target-mark')){
  assert.equal(mark.tagName,'BUTTON','price-axis labels remain clickable outside SVG text scaling');
  assert.equal(parseFloat(mark.style.left),826,'target labels sit beyond candle area ending at 824');
  assert(mark.title.includes('報導日期')&&mark.title.includes('https://'),'each target retains date and source');
  assert(mark.querySelector('b').textContent.replace(/[↑↓,]/g,'')===mark.dataset.targetPrice,'display matches sourced target');
 }
 run('paintInstitutionTargets()');
 assert.equal(doc.querySelectorAll('.institution-target-labels').length,1,'repainting does not duplicate targets');
 run(`const targetLayout=layoutInstitutionTargets(validInstitutionTargets('2330.TW'),{min:1000,max:2000,y:p=>180-(p-1000)*.16,top:20,bottom:180,cursorY:165});if(targetLayout.length!==4||targetLayout.some(m=>m.outside!=='↑'||m.anchor!==20))throw Error('out-of-range targets must anchor to edge with direction');for(let i=0;i<targetLayout.length;i++)for(let j=i+1;j<targetLayout.length;j++)if(Math.abs(targetLayout[i].center-targetLayout[j].center)<25)throw Error('target labels overlap');`);
 doc.querySelector('[data-target-edit]').click();
 assert(doc.querySelector('[data-target-bank="高盛"]'),'institution selector exists');
 const gs=doc.querySelector('[data-target-bank="高盛"]');gs.checked=false;gs.dispatchEvent(new w.Event('change',{bubbles:true}));
 assert.equal(doc.querySelectorAll('.institution-target-mark').length,3,'filter removes excluded institution');
 assert(!JSON.parse(w.localStorage.getItem('atlas-target-institutions-v1')).includes('高盛'),'institution choice persists');
 doc.querySelector('[data-target-close]').click();
 const family=doc.querySelector('[data-industry-family]');family.value='health';family.dispatchEvent(new w.Event('change',{bubbles:true}));drain();
 assert(doc.querySelector('#cards [data-chain="official-22"]'),'biotech must be available without sign-in');assert(doc.querySelector('#cards [data-chain="innovative-drugs"]'),'source-verified drug topic');
 family.value='finance';family.dispatchEvent(new w.Event('change',{bubbles:true}));drain();
 assert(doc.querySelector('#cards [data-chain="official-17"]'),'finance must be available without sign-in');assert(doc.querySelector('#cards [data-chain="financial-holdings"]'),'source-verified holding topic');family.value='energy';family.dispatchEvent(new w.Event('change',{bubbles:true}));drain();assert(doc.querySelector('#cards [data-chain="heavy-electric"]'),'electric grid topic');run("openSectorDetail('heavy-electric')");assert(doc.querySelector('.taxonomy-sources a').href.includes('seec.com.tw'));run('sectorDialog.close()');
 run('institutionTargetsEnabled=true;localStorage.setItem("atlas-targets-visible-v1","true")');
 assert.equal(w.localStorage.getItem('atlas-targets-visible-v1'),'true');
 assert.equal(doc.querySelectorAll('.atlas-scorebar [data-score]').length,0);
 const oldCards=[...doc.querySelectorAll('#cards [data-chain]')],oldPositions=oldCards.map(n=>n.style.top+'|'+n.style.left),oldLanes=doc.querySelector('#lanes').innerHTML;
 run('drawMap();drawMap();');drain();assert.deepEqual([...doc.querySelectorAll('#cards [data-chain]')],oldCards,'refresh must preserve cards and model hosts');assert.deepEqual(oldCards.map(n=>n.style.top+'|'+n.style.left),oldPositions,'refresh cannot move cards');assert.equal(doc.querySelector('#lanes').innerHTML,oldLanes,'category lanes persist');assert.ok(oldLanes.includes('lane'));
 assert.equal(doc.querySelector('[data-motion]').parentElement,doc.querySelector('#spatial').parentElement);
 run("momentumMode='rank';rankingSortStates.set('momentum-rank',{key:'tech',dir:'desc'});syncMapSort();const mapValues=currentMapGroups().map(g=>atlasScore(g).score).filter(finite);if(mapValues.some((v,i)=>i&&v>mapValues[i-1]))throw Error('map technical sort mismatch');rankingSortStates.set('momentum-rank',{key:'tech',dir:'asc'});syncMapSort();const ascending=currentMapGroups().map(g=>atlasScore(g).score).filter(finite);if(ascending.some((v,i)=>i&&v<ascending[i-1]))throw Error('map ascending sort mismatch');");

 // Wheel zoom preserves a projected point, including perspective and scroll.
 run(`{
 const map=document.getElementById('map'),oldRect=mapView.getBoundingClientRect;
 Object.defineProperty(map,'offsetWidth',{configurable:true,value:960});
 Object.defineProperty(map,'offsetLeft',{configurable:true,value:8});
 Object.defineProperty(map,'offsetTop',{configurable:true,value:65});
 mapView.getBoundingClientRect=()=>({left:30,top:90});
 mapView.scrollLeft=17;mapView.scrollTop=26;
 for(const perspective of [1300,Infinity]){
  mapZoom=.7;mapPanX=35;mapPanY=-80;
  const baseX=30+8-17+480,baseY=90+65-26,P=[400,250],v=[125,210,24];
  const project=()=>[P[0]+(baseX+mapPanX+v[0]*mapZoom-P[0])/(1-v[2]*mapZoom/perspective),P[1]+(baseY+mapPanY+v[1]*mapZoom-P[1])/(1-v[2]*mapZoom/perspective)];
  const p=project();
  for(const delta of [-120,120,-99999,99999]){
   map.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,clientX:p[0],clientY:p[1],deltaY:delta}));
   const q=project();if(Math.hypot(q[0]-p[0],q[1]-p[1])>1e-6)throw Error('wheel anchor drift');
  }
 }
 for(const key of ['offsetWidth','offsetLeft','offsetTop'])delete map[key];
 mapView.getBoundingClientRect=oldRect;mapView.scrollLeft=0;mapView.scrollTop=0;
 }`);
 // Fullscreen sector selection must preserve the camera and remain in the map.
 for(let cycle=0;cycle<3;cycle++){
  run('toggleMapFocus(true)');drain();
  run('mapZoom=.72;mapPanX=35;mapPanY=-80;applyMapTransform()');
  const card=doc.querySelector('#cards [data-chain]');card.click();drain();
  assert.equal(run('mapFocus'),true,'sector tap cannot exit map fullscreen');
  assert.equal(run('mapZoom'),.72);assert.equal(run('mapPanY'),-80);
  assert.equal(run('mapCompactLayout'),false,'fullscreen cannot mix compact and stable layouts');
  assert.equal(doc.querySelector('.map-focus-selection').hidden,false);
  doc.querySelector('[data-focus-detail]').click();assert.equal(run('sectorDialog.open'),true);run('sectorDialog.close()');
  run('toggleMapFocus(false)');drain();assert.equal(run('mapPointers.size'),0);
 }
 // Supply-chain placement must change actual card rows, not just lane captions.
 family.value='ai';family.dispatchEvent(new w.Event('change',{bubbles:true}));drain();
 const cardTop=id=>parseFloat(doc.querySelector('#cards [data-chain="'+id+'"]').style.top);
 for(const [a,b] of [['dc-eda','dc-gpu'],['dc-gpu','foundry'],['foundry','dc-advanced-packaging'],['dc-hbm','dc-advanced-packaging'],['ref-substrate','dc-advanced-packaging'],['dc-advanced-packaging','server'],['server','dc-server-brands'],['dc-server-brands','dc-hyperscalers']])assert(cardTop(a)<cardTop(b),a+' must precede '+b);
 assert.equal(doc.querySelectorAll('#lanes .lane').length,8);
 const beforeRefresh=cardTop('dc-hyperscalers');run('drawMap();drawLinks()');assert.equal(cardTop('dc-hyperscalers'),beforeRefresh);
 family.value='semi';family.dispatchEvent(new w.Event('change',{bubbles:true}));drain();
 assert(cardTop('design')<cardTop('foundry'));assert(cardTop('foundry')<cardTop('packaging'));
 assert(cardTop('ref-testing')<cardTop('foundry'),'test equipment is a manufacturing input, not downstream testing service');
 run("chooseChain('design');chooseChain('foundry')");
 assert.equal(doc.querySelector('#panel h2').textContent,run("chain.find(g=>g.id==='foundry').name"));
 drain();assert.equal(run('active'),'foundry');assert.equal(doc.querySelector('#panel').dataset.stableIndustry,'foundry');
 for(const id of ['semi-lithography','semi-deposition','semi-etch','semi-inspection'])assert(doc.querySelector('#cards [data-chain="'+id+'"]'));
 family.value='digital-assets';family.dispatchEvent(new w.Event('change',{bubbles:true}));drain();
 assert.equal(doc.querySelectorAll('#cards [data-chain]').length,4);
 assert.equal(run("['CRCL','MSTR','MARA','RIOT','ASML','KLAC'].every(s=>uniqCompanies().some(c=>c.yahoo===s&&c.market==='US'))"),true);
 // Back from a searched/viewed stock must survive all chooseChain wrappers.
 const returning=run("(()=>{const co=uniqCompanies().find(c=>quoteFor(c));active=co.groupId;selectedCompany=co.yahoo;momentumSourceSymbol=null;renderPanel({userAction:true});return co})()");
 drain();
 doc.querySelector('#panel [data-back]').click();drain();
 assert.equal(run('selectedCompany'),null);
 assert.equal(run('momentumSourceSymbol'),returning.yahoo,'Return retains viewed stock at '+width);
 const returnedRow=[...doc.querySelectorAll('#panel .industry-ranking tbody tr')].find(row=>row.querySelector('[data-company]')?.dataset.company===returning.yahoo);
 assert.ok(returnedRow?.classList.contains('momentum-selected-stock'),'Returned stock has a yellow selection row at '+width);
 assert.equal(returnedRow.getAttribute('aria-current'),'true');
 const search=doc.querySelector('#search'),results=doc.querySelector('#results');
 search.value=returning.name;search.focus();
 assert.equal(search.getAttribute('aria-expanded'),'true','Focus reopens results without editing existing query');
 assert.ok(results.querySelector('[data-company]'));
 results.querySelector('[data-company]').click();search.focus();drain();
 assert.equal(search.value,returning.name);
 assert.ok(results.querySelector('[data-company]'),'Old close frame cannot erase reopened results');
 search.setAttribute('aria-expanded','false');results.innerHTML='';search.click();
 assert.equal(search.getAttribute('aria-expanded'),'true','Click while already focused reopens results');
 search.value='';search.setAttribute('aria-expanded','false');results.innerHTML='';search.click();
 assert.equal(search.getAttribute('aria-expanded'),'false','Empty input does not reopen results');
 // Touch scrolling outside the terminal cannot start a financial card drag.
 const touchCard=doc.createElement('section');touchCard.dataset.analysisDrag='finance:grossProfit';doc.body.append(touchCard);
 const touch=new w.Event('pointerdown',{bubbles:true,cancelable:true});Object.assign(touch,{pointerType:'touch',pointerId:88,button:0,clientX:10,clientY:10});touchCard.dispatchEvent(touch);
 assert.equal(run('analysisDrag'),null,'external financial card must not capture touch scrolling');touchCard.remove();
 // Monthly revenue uses actual monthly observations while other cards remain quarterly.
 run(`{
 const co=companyForSymbol('2330.TW');
 monthlyRevenueCache[co.symbol]=[
 {date:'2025-09-30',revenue:1,currency:'TWD'},
 {date:'2026-08-31',revenue:2,currency:'TWD'},
 {date:'2026-09-30',revenue:3,currency:'TWD'}];
 financeCardOpen.set(co.yahoo,'monthlyRevenue');
 fundamentals[co.yahoo]={...(fundamentals[co.yahoo]||{}),quarterly:{...(fundamentals[co.yahoo]?.quarterly||{}),TotalRevenue:[{date:'2026-06-30',value:900000000,currency:'TWD'}]}};
 const html=financialMetricGrid(co),holder=document.createElement('div');holder.innerHTML=html;
 const tile=holder.querySelector('[data-financial-toggle="monthlyRevenue"]');
 if(!tile||!tile.textContent.includes('月營收／季營收')||!tile.querySelector('strong').textContent.replace(/待比較|高|中|低/g,'').includes('3.00億 / 9.00億')||!tile.textContent.includes('50.0%')||!tile.textContent.includes('200.0%'))throw Error('monthly growth comparison');
 if(financeCardData(co,'revenue').basis.indexOf('月')!==0)throw Error('saved revenue module remains quarterly');
 const plot=holder.querySelector('.compact-finance-plot');
 if(!plot||!plot.textContent.includes('2026-09 · 每月公告營收')||plot.textContent.includes('季度財報'))throw Error('monthly chart period label');
 if(!holder.querySelector('[data-financial-toggle="eps"]'))throw Error('preserve financial cards');
 }`);
 assert.deepEqual(errors,[],`page errors at ${width}px`);
 dom.window.close();
 console.log(`Page boot and ranking → industry → stock passed at ${width}px`);
}
