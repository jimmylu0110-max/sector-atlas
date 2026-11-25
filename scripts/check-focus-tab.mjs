import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {JSDOM,VirtualConsole} from 'jsdom';

// Execute the actual page's classic scripts in order. Function-only tests missed
// a removed hero heading that aborted atlas.js and every dependent workspace.
const html=readFileSync('dist/client/index.html','utf8');

const TIERS={status:'ok',asOf:'2026-11-25',rows:{'2330.TW':{tr:3,ts:88,cr:40,cs:70,t:{tier:0,rank:3,move:'jump',days:1,base:4,gap:false,from:2},c:{tier:2,rank:40,move:'up',days:2,base:6,gap:true,from:3},cont:{score:81,parts:{frequency:30,trend:35,pullback:22,overheat:0},drawdownATR:0.6,broken:false},stage:'新起'},'2454.TW':{tr:30,ts:70,cr:null,cs:null,t:{tier:2,rank:30,move:null,days:12,base:20},c:{tier:null,rank:null,move:null,days:0},cont:{score:58,parts:{},drawdownATR:1.2,broken:false},stage:'成熟'}},focus:[{symbol:'2330.TW',kind:'double',cont:81}]};
for(const width of [1440]){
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
 w.fetch=url=>String(url).startsWith('/api/daily-tiers')?Promise.resolve({ok:true,json:async()=>TIERS}):new Promise(()=>{});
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
 const doc=w.document;run('loadDailyTiers()');await new Promise(r=>setImmediate(r));drain();
 const tab=doc.querySelector('#momentumBoard [data-momentum-mode="focus"]');assert.ok(tab,'焦點 tab exists');
 const order=[...doc.querySelectorAll('#momentumBoard .momentum-controls button')].filter(b=>!b.hidden).map(b=>[b.textContent,Number(b.style.order)]).sort((a,b)=>a[1]-b[1]).map(x=>x[0]);console.log('tabs',order.join(' | '));
 assert.ok(order.indexOf('焦點')===order.indexOf('自選股')+1,'焦點 sits right after 自選股');
 tab.click();drain();
 assert.equal(doc.querySelector('#momentumBoard h2').textContent,'今日焦點');
 const rows=doc.querySelectorAll('#momentumBoard .focus-table tbody tr');assert.equal(rows.length,1);console.log('focus row:',rows[0].textContent.replace(/\s+/g,' '));
 doc.querySelector('#momentumBoard [data-momentum-mode="rank"]').click();drain();
 assert.notEqual(doc.querySelector('#momentumBoard h2').textContent,'今日焦點','other tabs unchanged');
 const cell=doc.querySelector('#momentumBoard tr[data-momentum-stock="2330.TW"] .entry-days-cell');console.log('entry cell:',cell?cell.textContent.replace(/\s+/g,' '):'(2330 not on first page)');
 const css=readFileSync('dist/client/focus-tier.css','utf8');assert.ok(css.includes('#dataStatus,.momentum-updated{display:none!important}'));
 console.log('Focus tab UI passed.');
}
