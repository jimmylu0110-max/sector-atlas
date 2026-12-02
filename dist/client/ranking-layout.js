/* Compact identity column and optional two-row metrics; keep the original sorting actions. */
let rankingTwoRows=false;
try{rankingTwoRows=localStorage.getItem('atlas-ranking-two-rows')==='true'}catch{}
function applyRankingLayout(){
 const board=document.querySelector('#momentumBoard');
 for(const button of document.querySelectorAll('[data-ranking-layout]')){button.setAttribute('aria-pressed',String(rankingTwoRows));button.classList.toggle('active',rankingTwoRows)}
 const controls=board?.querySelector('.momentum-controls');
 if(controls&&!controls.querySelector('[data-ranking-layout]')){
  const button=document.createElement('button');button.type='button';button.dataset.rankingLayout='';
  button.textContent='雙排顯示';button.setAttribute('aria-pressed',String(rankingTwoRows));button.classList.toggle('active',rankingTwoRows);controls.append(button);
 }
 for(const heading of document.querySelectorAll('.industry-ranking .section-heading'))if(!heading.querySelector('[data-ranking-layout]')){const button=document.createElement('button');button.type='button';button.dataset.rankingLayout='';button.textContent='雙排顯示';button.setAttribute('aria-pressed',String(rankingTwoRows));button.classList.toggle('active',rankingTwoRows);heading.append(button)}
 for(const table of document.querySelectorAll('#momentumBoard .momentum-table,.industry-ranking .momentum-table')){
  // Explicit tracks prevent quote digits from changing auto-table column widths.
  const columnCount=table.querySelectorAll('thead th').length||table.querySelector('tbody tr')?.children.length||0;
  {const v=String(Math.max(0,columnCount-2));if(table.style.getPropertyValue('--rank-columns')!==v)table.style.setProperty('--rank-columns',v)}
  let tracks=table.querySelector('colgroup');
  if(!tracks){tracks=document.createElement('colgroup');table.prepend(tracks)}
  if(tracks.children.length!==columnCount){tracks.replaceChildren(...Array.from({length:columnCount},()=>document.createElement('col')))}
  if(table.closest('.industry-ranking')){table.classList.add('momentum-table');for(const row of table.querySelectorAll('tbody tr')){const co=row.querySelector('[data-company]');if(co)row.dataset.momentumStock=co.dataset.company}}
  const populated=!!table.querySelector('tbody tr[data-momentum-stock]');table.classList.toggle('ranking-two-rows',rankingTwoRows&&populated);if(!rankingTwoRows||!populated){for(const row of table.querySelectorAll('tbody tr')){delete row.dataset.twoRowsReady;for(const cell of row.children){cell.style.gridColumn='';cell.style.gridRow='';cell.querySelector('.rank-metric-label')?.remove()}}continue;}
  const headers=Array.from(table.querySelectorAll('thead th'));
  for(const row of table.querySelectorAll('tbody tr[data-momentum-stock]')){
   // Rows may retain their marker while a quote refresh replaces their cells.
   if(row.dataset.twoRowsReady!=='true')row.dataset.twoRowsReady='true';
   const cells=Array.from(row.children),order=[1,2,3,4,6,7,5,...Array.from({length:Math.max(0,cells.length-8)},(_,i)=>i+8)];
   let position=0;
   for(const index of order){const cell=cells[index],header=headers[index];if(!cell)continue;
    if(!table.classList.contains('ranking-configured')){const gc=String(2+Math.floor(position/2)),gr=String(1+position%2);if(cell.style.gridColumn!==gc)cell.style.gridColumn=gc;if(cell.style.gridRow!==gr)cell.style.gridRow=gr}position++;/* 已由欄位設定排版時不再覆寫，避免兩邊來回改造成畫面跳動 */
    const source=header?.querySelector('button'),existing=cell.querySelector('.rank-metric-label');
    if(source&&(!existing||existing.dataset.sortKey!==source.dataset.sortKey||existing.dataset.rankSort!==source.dataset.rankSort||existing.textContent!==source.textContent)){existing?.remove();const label=source.cloneNode(true);label.classList.add('rank-metric-label');cell.prepend(label)}
   }
  }
 }
}
const layoutMomentumRender=renderMomentumBoard;
renderMomentumBoard=function(...args){layoutMomentumRender(...args);applyRankingLayout()};
document.addEventListener('click',e=>{if(!e.target.closest('[data-ranking-layout]'))return;e.preventDefault();rankingTwoRows=!rankingTwoRows;try{localStorage.setItem('atlas-ranking-two-rows',String(rankingTwoRows))}catch{}applyRankingLayout()});
document.addEventListener('click',e=>{const b=e.target.closest('.rank-metric-label');if(!b)return;e.preventDefault();e.stopImmediatePropagation();const scope=b.dataset.rankSort,key=b.dataset.sortKey,current=rankingSortStates.get(scope);rankingSortStates.set(scope,{key,dir:current?.key===key&&current.dir==='desc'?'asc':'desc'});if(scope.startsWith('industry-'))renderPanel({userAction:true});else renderMomentumBoard({userAction:true})},true);
applyRankingLayout();

const rankingLayoutPanel=renderPanel;renderPanel=function(...args){rankingLayoutPanel(...args);applyRankingLayout()};

function restoreRankingLayoutPreference(){try{rankingTwoRows=localStorage.getItem('atlas-ranking-two-rows')==='true'}catch{return}applyRankingLayout()}
window.addEventListener('pageshow',restoreRankingLayoutPreference);
window.addEventListener('storage',e=>{if(e.key===null||e.key==='atlas-ranking-two-rows')restoreRankingLayoutPreference()});

// Async renderers can replace a table after the synchronous render wrapper returns.
// Observe structural changes only; our labels and colgroup edits do not retrigger work.
const rankingStructureSelector='.momentum-table,thead,tbody,tr,th,td';
const rankingLayoutObserver=new MutationObserver(records=>{
 const changed=records.some(record=>[...record.addedNodes,...record.removedNodes].some(node=>node.nodeType===1&&(node.matches(rankingStructureSelector)||node.querySelector(rankingStructureSelector))));
 if(changed)applyRankingLayout();
});
for(const root of [document.querySelector('#momentumBoard'),document.querySelector('#panel')])if(root)rankingLayoutObserver.observe(root,{childList:true,subtree:true});
