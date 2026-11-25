import fs from 'node:fs';
import vm from 'node:vm';
import {JSDOM,VirtualConsole} from 'jsdom';
const html=fs.readFileSync('dist/client/index.html','utf8'),dom=new JSDOM(html,{url:'https://atlas.test',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:new VirtualConsole()}),w=dom.window,c=dom.getInternalVMContext();
w.fetch=()=>new Promise(()=>{});w.setTimeout=w.setInterval=w.requestAnimationFrame=w.requestIdleCallback=()=>1;
w.matchMedia=()=>({matches:false,addEventListener(){}});w.ResizeObserver=w.IntersectionObserver=class{observe(){}disconnect(){}};
w.scrollTo=()=>{};w.HTMLCanvasElement.prototype.getContext=()=>null;w.CSS={escape:String};w.structuredClone=structuredClone;
for(const script of w.document.scripts){if(script.type==='application/json'||script.type==='module')continue;const src=script.getAttribute('src');if(src?.startsWith('map-score-seed.js'))continue;vm.runInContext(src?fs.readFileSync('dist/client/'+src.split('?')[0],'utf8'):script.textContent,c,{timeout:60000})}
const read=name=>JSON.parse(fs.readFileSync('dist/client/'+name+'.json','utf8'));
w.seedQuotes=read('market-universe').quotes;w.seedFlows=read('institutional-history').days;w.seedContinuity=read('continuity-backtest');
vm.runInContext('mergeQuoteObservations(seedQuotes);Object.assign(flowDays,seedFlows);rankingContinuity=seedContinuity;mapScoreCache.clear();mapSavedScores={};for(const group of chain)if(!group.external&&!group.foreignSector)atlasScore(group)',c,{timeout:120000});
const rows=JSON.parse(vm.runInContext('JSON.stringify(mapSavedScores)',c));
// A build snapshot remains explicitly dated until live observations replace it.
for(const row of Object.values(rows))row.checkedAt=w.seedContinuity.asOf+'T00:00:00Z';
fs.writeFileSync('dist/client/map-score-seed.js','const mapInitialScores='+JSON.stringify(rows)+';\n');
console.log('Prepared '+Object.keys(rows).length+' sector scores; source date '+w.seedContinuity.asOf);dom.window.close();
