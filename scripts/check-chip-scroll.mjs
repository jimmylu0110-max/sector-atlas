import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
let offset=30;const anchor={dataset:{analysisModule:'chips:foreign'},getBoundingClientRect:()=>({top:100+offset,bottom:200+offset})};
const pane={scrollTop:250,scrollLeft:7,scrollHeight:900,clientHeight:300,getBoundingClientRect:()=>({top:100}),querySelectorAll:()=>[anchor]};
const terminal={isConnected:true,dataset:{brokerSymbol:'2330.TW'},querySelector:s=>s==='.broker-chip-pane'?pane:null};
const context=vm.createContext({document:{querySelector:()=>terminal}});
const source=fs.readFileSync('dist/client/mobile-stability.js','utf8');vm.runInContext(source.slice(source.indexOf('function captureChipScroll()')),context);
const restore=context.captureChipScroll();pane.scrollTop=0;offset=45;restore();assert.equal(pane.scrollTop,265);assert.equal(pane.scrollLeft,7);
const stale=context.captureChipScroll();terminal.dataset.brokerSymbol='6805.TW';pane.scrollTop=0;stale();assert.equal(pane.scrollTop,0);
console.log('Chip refresh preserves scroll and visible module offset; symbol change discards stale restoration.');
