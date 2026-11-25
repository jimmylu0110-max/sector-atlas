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

 const ids=()=>[...doc.querySelectorAll('#cards [data-chain]')].map(el=>el.dataset.chain);
 assert(ids().length>0,'map exists before network responds');
 const first=doc.querySelector('#cards [data-chain]');
 run('drawMap();drawMap()');drain();assert.equal(doc.querySelector('#cards [data-chain]'),first,'quote refresh preserves card nodes');
 Object.defineProperty(doc.getElementById('map'),'clientWidth',{configurable:true,value:960});
 run('drawLinks()');const link=doc.querySelector('#links').firstElementChild;assert(link);
 run('drawLinks();drawLinks()');assert.equal(doc.querySelector('#links').firstElementChild,link,'unchanged links reuse SVG');
 run("industryFamily='memory';active=null;drawMap();drawLinks()");drain();
 assert.deepEqual(ids().sort(),Array.from(run('currentMapGroups().map(g=>g.id)')).sort(),'family has exact membership');
 for(const edge of doc.querySelectorAll('[data-map-edge]'))for(const id of edge.dataset.mapEdge.split(':'))assert(ids().includes(id),'links must never target hidden sectors');
 const cards=[...doc.querySelectorAll('#cards [data-chain]')];
 cards.forEach((el,i)=>{for(const [name,value]of Object.entries({offsetLeft:(i%4)*240+8,offsetTop:Math.floor(i/4)*196+40,offsetWidth:224,offsetHeight:150}))Object.defineProperty(el,name,{configurable:true,value})});
 run('drawLinks()');assert.equal(doc.getElementById('map').style.height,Math.max(420,...cards.map(el=>el.offsetTop+el.offsetHeight+28))+'px','height follows visible card bounds');
 run("market='US';drawMap()");drain();assert.equal(run("atlasScore(chain.find(g=>g.id==='memory')).n"),run("visibleCompanies(chain.find(g=>g.id==='memory')).length"),'market cache must use only the current market members');
 run("market='all';industryFamily='ai';drawMap()");drain();assert(ids().length>0);
 assert(!errors.filter(e=>!e.includes('Not implemented')).length,errors.join('\n'));
 console.log(width+': map nodes stable, links reused, family and market switching passed');dom.window.close();
}
