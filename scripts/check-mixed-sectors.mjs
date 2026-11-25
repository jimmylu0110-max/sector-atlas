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
 w.localStorage.setItem('atlas-ranking-mode-v1','watch');
 w.localStorage.setItem('atlas-ranking-sort-v1',JSON.stringify([['momentum-watch',{key:'foreign',dir:'asc'}]]));
 w.localStorage.setItem('atlas-ranking-columns-scroll-v1',JSON.stringify([['momentum-watch',280]]));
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
 assert.equal(run('momentumMode'),'watch');
 assert.equal(run('rankingSortStates.get("momentum-watch").key'),'foreign');
 assert.equal(run('rankingScrollPositions.get("momentum-watch")'),280);
 run('rankingSortStates.set("momentum-watch",{key:"trust",dir:"desc"});rankingSortStates.persist();rankingScrollPositions.set("momentum-watch",410);rankingScrollPositions.persist()');
 assert.equal(JSON.parse(w.localStorage.getItem('atlas-ranking-sort-v1'))[0][1].key,'trust');
 assert.equal(JSON.parse(w.localStorage.getItem('atlas-ranking-columns-scroll-v1'))[0][1],410);
 console.log('PASS: restored mode, sort, column scroll and saved changes');
 console.log(JSON.stringify(run("chain.filter(g=>!g.foreignSector&&parseCompanies(g).some(c=>c.market==='TW')&&parseCompanies(g).some(c=>c.market==='US')).map(g=>({name:g.name,us:parseCompanies(g).filter(c=>c.market==='US').map(c=>c.symbol)}))"),null,2));
 dom.window.close();break;
}
