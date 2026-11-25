/* Fixed score bands shared by the ranking and the industry map. */
function scoreTier(value){return typeof value!=='number'||!Number.isFinite(value)?'unknown':value>=70?'high':value>=40?'medium':'low'}
const scoreTierLabels={high:'高',medium:'中',low:'低',unknown:'—'};
function tierScoreMarkup(html){return html.replace(/<button\b([^>]*class="[^"]*score-value-button[^"]*"[^>]*)>([\s\S]*?)<\/button>/g,(match,attrs,body)=>{const value=Number.parseFloat(body.trim()),tier=scoreTier(value);return `<button${attrs} data-score-tier="${tier}">${body}</button>`})}
const tierRankingCells=rankingCells;
rankingCells=function(...args){return tierScoreMarkup(tierRankingCells(...args))};
function paintMapScoreTiers(){
 const scored=['tech','chips','combined','continuity','weightedTotal'].includes(mapSortState().key);
 for(const card of document.querySelectorAll('#cards [data-chain]')){
  const group=chain.find(g=>g.id===card.dataset.chain);let badge=card.querySelector('.score-tier-label');
  if(!scored||!group||group.foreignSector){delete card.dataset.scoreTier;badge?.remove();continue}
  const tier=scoreTier(atlasScore(group).score);card.dataset.scoreTier=tier;
  if(!badge){badge=document.createElement('span');badge.className='score-tier-label';card.querySelector('.node-score')?.append(badge)}
  badge.textContent=scoreTierLabels[tier];badge.title=tier==='unknown'?'無法計分':'固定門檻：高 ≥70；中 ≥40 且 <70；低 <40';
 }
}
const tierPatchMap=patchMapValues;patchMapValues=function(...args){const result=tierPatchMap(...args);paintMapScoreTiers();return result};
for(const button of document.querySelectorAll('.score-value-button'))button.dataset.scoreTier=scoreTier(Number.parseFloat(button.textContent.trim()));
paintMapScoreTiers();
const tierLegend=document.createElement('p');tierLegend.className='score-tier-legend';tierLegend.textContent='評分：高 ≥70　／　中 40–69　／　低 <40　／　灰色 — 無法計分';document.querySelector('.atlas-scorebar .section-heading')?.append(tierLegend);
