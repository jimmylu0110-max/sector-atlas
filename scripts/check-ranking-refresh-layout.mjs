import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
const dom=new JSDOM('<main><div id="momentumBoard"></div><div id="panel"></div></main>',{url:'https://atlas.test',runScripts:'outside-only'});
const w=dom.window,d=w.document;
const run=code=>vm.runInContext(code,dom.getInternalVMContext());
w.localStorage.setItem('atlas-ranking-two-rows','true');
run('function renderMomentumBoard(){};function renderPanel(){};const rankingSortStates=new Map();');
run(fs.readFileSync('dist/client/ranking-layout.js','utf8'));
const flush=async()=>{await Promise.resolve();await Promise.resolve()};
const tableMarkup=()=>'<table class="momentum-table ranking-two-rows"><thead><tr>'+Array.from({length:14},(_,i)=>`<th><button data-rank-sort="watch" data-sort-key="${i}">指標${i}</button></th>`).join('')+'</tr></thead><tbody><tr data-momentum-stock="6640.TWO">'+Array.from({length:14},(_,i)=>`<td>${i}</td>`).join('')+'</tr></tbody></table>';
const check=table=>{
 const cells=[...table.querySelector('tbody tr').children];
 const positions=new Set();
 for(const cell of cells.slice(1)){
  assert(Number(cell.style.gridColumn)>=2,'metric must not stack in identity column');
  assert(['1','2'].includes(cell.style.gridRow));
  const position=cell.style.gridColumn+':'+cell.style.gridRow;
  assert(!positions.has(position),'metrics must not overlap');positions.add(position);
  assert.equal(cell.querySelectorAll('.rank-metric-label').length,1);
 }
};
// A late asynchronous render must acquire positions and labels without another user action.
d.querySelector('#momentumBoard').innerHTML=tableMarkup();await flush();
let table=d.querySelector('table');check(table);
const row=table.querySelector('tbody tr');
row.innerHTML=Array.from({length:14},(_,i)=>`<td>更新${i}</td>`).join('');
assert.equal(row.dataset.twoRowsReady,'true');await flush();check(table);
run('applyRankingLayout();applyRankingLayout()');check(table);
// Even before headers arrive, cell placement does not depend on header availability.
table.querySelector('thead').remove();await flush();run('applyRankingLayout()');
assert.equal(row.children[13].style.gridColumn,'8');
// Toggling back to a regular table clears all grid styles and labels.
run('rankingTwoRows=false;applyRankingLayout()');
assert(!table.classList.contains('ranking-two-rows'));
for(const cell of row.children){assert.equal(cell.style.gridColumn,'');assert(!cell.querySelector('.rank-metric-label'))}
// Industry ranking and preference toggles share the same repair path.
d.querySelector('#panel').innerHTML='<section class="industry-ranking">'+tableMarkup()+'</section>';
run('rankingTwoRows=true;applyRankingLayout()');await flush();check(d.querySelector('#panel table'));
const style=d.createElement('style');style.textContent=fs.readFileSync('dist/client/ranking-layout.css','utf8');d.head.append(style);
assert.equal(w.getComputedStyle(row).gridAutoFlow,'column','CSS must prevent vertical stacking while new cells await layout');
dom.window.close();console.log('PASS: async refresh, retained row marker, missing headers, repeated layout, mode toggles, industry and CSS fallback');
