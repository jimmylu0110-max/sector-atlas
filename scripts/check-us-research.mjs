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
 w.seed=JSON.parse(readFileSync('dist/client/snapshot.json','utf8'));
 run('mergeQuoteObservations(seed.quotes);Object.assign(fundamentals,seed.fundamentals)');
 const coverage=JSON.parse(readFileSync('dist/client/us-data-coverage.json','utf8'));const overseas=JSON.parse(readFileSync('dist/client/overseas-data-coverage.json','utf8'));coverage.symbols.push(...overseas.symbols);Object.assign(coverage.rows,overseas.rows);
 assert.equal(coverage.symbols.length,48);
 for(const symbol of coverage.symbols){
  assert(run(`!!companyForSymbol('${symbol}')`),symbol+' directory');
  assert(coverage.rows[symbol].quoteDate==='2026-10-16',symbol+' latest quote');
  assert(coverage.rows[symbol].bars>100,symbol+' price history');
  assert(run(`financeCardData(companyForSymbol('${symbol}'),'revenue').rows.length>0`),symbol+' financial history');
 }
 run("chooseChain('dc-eda')");drain();
 const btn=doc.querySelector('.company-growth-card [data-company="SNPS"]');assert(btn,'US company button');assert(doc.querySelector('.company-growth-card .financial-summary'),'sector shows full financial cards before click');btn.click();drain();
 assert.equal(run('selectedCompany'),'SNPS');assert(doc.querySelector('.stock-terminal'),'US opens the standard price terminal');
 assert(doc.querySelector('.financial-summary [data-financial-toggle="revenue"]'),'US uses quarterly revenue');
 assert(!doc.querySelector('.financial-summary [data-financial-toggle="monthlyRevenue"]'),'no fabricated monthly US revenue');
 for(const symbol of (width===390?coverage.symbols:['NVDA','000660.KS','6594.T','SU.PA'])){run(`active=companyForSymbol('${symbol}').groupId;selectedCompany='${symbol}';renderPanel()`);drain();assert(doc.querySelector('.financial-summary [data-financial-toggle="eps"]'),symbol+' EPS');assert(doc.querySelector('[data-stock-interval="month"]'),symbol+' monthly K');}
 run("chooseChain('server')");drain();assert(doc.querySelector('.overseas-company-list [data-company="DELL"]'),'Mixed sector exposes US stocks even in Taiwan map mode');
 const inline=doc.createElement('button');inline.dataset.sectorCompany='NVDA';doc.body.append(inline);inline.click();drain();assert.equal(run('selectedCompany'),'NVDA');assert.equal(doc.body.dataset.mobileDestination,'industry');assert(doc.querySelector('.stock-terminal'));inline.remove();
 if(width===390){
  run("companyReportMode='product';active=companyForSymbol('3592.TW').groupId;selectedCompany='3592.TW';renderPanel()");drain();
  assert(doc.querySelector('.company-narrative').textContent.includes('像素'));
  assert(doc.querySelector('.company-external-lookup a'));
  assert(run("revenuePlainMeaning('顯示器驅動IC').includes('亮度')"));
  assert(run("revenuePlainMeaning('TCON').includes('更新')||revenuePlainMeaning('TCON').includes('畫面')"));
  const lookup=doc.querySelector('.company-external-lookup a');assert.equal(new URL(lookup.href).hostname,'www.google.com');assert(new URL(lookup.href).searchParams.get('q').includes('3592'));assert.equal(lookup.target,'_blank');
  assert(!doc.querySelector('[data-answer-form],[data-answer-refresh],[data-answer-history]'));
  assert(!doc.querySelector('.company-development-report').textContent.includes('尚未啟用'));

 }
 assert.equal(run("companyForSymbol('000660.KS').market"),'KR');assert.equal(run("companyForSymbol('6594.T').market"),'JP');assert.equal(run("companyForSymbol('SU.PA').market"),'FR');
 assert.equal(errors.length,0,errors.join('\n'));console.log('US map/terminal/financial interactions at',width,'passed; all 48 datasets checked');dom.window.close();
}
