import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {JSDOM,VirtualConsole} from 'jsdom';

// Execute the actual page's classic scripts in order. Function-only tests missed
// a removed hero heading that aborted atlas.js and every dependent workspace.
const html=readFileSync('dist/client/index.html','utf8');
for(const width of [390,1440]){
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

 w.seed=JSON.parse(readFileSync('dist/client/snapshot.json','utf8'));run('Object.assign(fundamentals,seed.fundamentals)');
 assert.equal(run("financeSeries(companyForSymbol('2408.TW'),'revenue').at(-1).date"),'2026-09-30');
 assert.equal(run("financeSeries(companyForSymbol('2408.TW'),'eps').at(-1).value"),25.4);
 assert(run("usesBasicFinancialEPS(companyForSymbol('2408.TW'))"));
 assert.equal(run("financeSeries(companyForSymbol('2330.TW'),'grossMargin').at(-1).value"),66.4);
 assert.equal(run("financeSeries(companyForSymbol('MU'),'revenue').at(-1).date"),'2026-09-03');
 run("const testCo=companyForSymbol('2408.TW');active=testCo.groupId;selectedCompany=testCo.yahoo;renderPanel({userAction:true})");drain();
 const summary=doc.querySelector('[data-financial-symbol="2408.TW"]');assert(summary,'selected financial summary');assert(summary.textContent.includes('基本EPS'));assert(summary.textContent.includes('25.40'));assert(summary.textContent.includes('2026-09-30'));
 const before=doc.getElementById('panel').firstElementChild;run("refreshFinancialSummaryCards(companyForSymbol('2408.TW'))");assert.equal(doc.getElementById('panel').firstElementChild,before,'financial updates preserve panel and chart container');
 
 run("const ec=companyForSymbol('2330.TW');active=ec.groupId;selectedCompany=ec.yahoo;renderPanel({userAction:true})");drain();
 const card=doc.querySelector('[data-financial-symbol="2330.TW"]');
 assert(card.querySelector('.financial-update-line').textContent.includes('2026-10-15'));
 assert(!card.querySelector('.financial-update-line').textContent.includes('價格'));
 assert.equal(doc.querySelectorAll('.external-finance-modules').length,0);
 assert(card.querySelector('.company-earnings-note').textContent.includes('AI 財報'));
 assert.equal(card.querySelector('iframe'),null,'Transcript only loads when expanded');
 const details=card.querySelector('[data-earnings-note]');details.open=true;details.dispatchEvent(new w.Event('toggle'));
 assert(run("earningsNotesExpanded.has('2330:2026-09-30')"));
 const transcript=card.querySelector('.earnings-transcript');transcript.open=true;transcript.dispatchEvent(new w.Event('toggle'));
 assert(card.querySelector('iframe').src.includes('Transcript.pdf'));
 assert(run("financialUpdateMarkup(companyForSymbol('2317.TW'))").includes('2026-11-12'));
 assert(!card.textContent.includes('上次抓取成功'));
 assert(card.querySelector('[data-financial-toggle="grossMargin"] > small:last-child').hidden);
 console.log(width+': finance layout, consolidated verified dates, deferred transcript, disclosure memory, retained finance detail passed');dom.window.close();
}
