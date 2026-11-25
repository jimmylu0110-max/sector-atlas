import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
const code=fs.readFileSync('dist/client/stock-search.js','utf8');
// Use one VM context so global lexical state behaves like classic script tags.
function init(saved){const d=new JSDOM('<div class="topbar"><input id="search"></div><div id="results"></div>',{url:'https://atlas.test',runScripts:'outside-only'}),w=d.window;const run=s=>vm.runInContext(s,d.getInternalVMContext());if(saved)w.localStorage.setItem('atlas-search-history-v1',saved);run(`const $=s=>document.querySelector(s),chain=[{id:'ic',name:'晶片設計'}];const uniqCompanies=()=>[{name:'台積電',symbol:'2330',yahoo:'2330.TW',groupId:'ic'}];const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');function drawMap(){};let query='';`);run(fs.readFileSync('dist/client/search-pronunciation.js','utf8'));run(code);return {d,w,run}}
const a=init();a.run('showStockSearch()');assert.equal(a.w.document.querySelector('#results').childElementCount,0);a.w.document.querySelector('input').focus();assert.match(a.w.document.querySelector('#results').textContent,/尚無搜尋紀錄/);
a.run(`rememberStockSearch({dataset:{company:'2330.TW'}});rememberStockSearch({dataset:{chain:'ic'}});rememberStockSearch({dataset:{company:'2330.TW'}});showStockSearch()`);
assert.equal(a.w.document.querySelectorAll('[role=option]').length,2);assert.equal(a.w.document.querySelector('[role=option]').dataset.company,'2330.TW');
const b=init(a.w.localStorage.getItem('atlas-search-history-v1'));b.w.document.querySelector('input').focus();assert.equal(b.w.document.querySelectorAll('[role=option]').length,2);
b.w.document.querySelector('input').dispatchEvent(new b.w.KeyboardEvent('keydown',{key:'ArrowDown'}));assert.equal(b.w.document.querySelector('[aria-selected=true]').dataset.company,'2330.TW');
b.w.document.querySelector('input').dispatchEvent(new b.w.KeyboardEvent('keydown',{key:'Escape'}));assert.equal(b.w.document.querySelector('#results').childElementCount,0);
b.w.document.querySelector('input').click();assert.equal(b.w.document.querySelectorAll('[role=option]').length,2);
b.w.document.body.dispatchEvent(new b.w.Event('pointerdown',{bubbles:true}));assert.equal(b.w.document.querySelector('#results').childElementCount,0);
b.w.document.querySelector('input').blur();b.run('showStockSearch()');assert.equal(b.w.document.querySelector('#results').childElementCount,0);
assert.equal(a.run("stockSearchMatches('檯雞店')[0].co.symbol"),'2330');
assert.equal(a.run("stockHomophoneMatch('難牙顆','南亞科')"),true);
assert.equal(a.run("stockHomophoneMatch('台雞','台積電')"),true);
assert.equal(a.run("stockHomophoneMatch('蘋果','台積電')"),false);
assert.equal(a.run("stockSearchMatches('2330')[0].approximate"),false);
a.w.close();b.w.close();console.log('PASS: empty search, recent-first deduplication, reload, keyboard and escape');
