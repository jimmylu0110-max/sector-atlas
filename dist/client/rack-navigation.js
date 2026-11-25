/* Persistent main-workspace model: chart refreshes retain camera and GPU resources. */
const rackParts=[['design','GPU／ASIC','運算晶片'],['memory','HBM／DRAM','工作記憶體'],['pcb','主機板／載板','訊號連接'],['network','交換器／光模組','高速互聯'],['thermal','冷板／CDU','液冷散熱'],['power','電源／備援','供電系統']];
let rackModel=null;
function rackSelection(id){const c=chain.find(x=>x.id===id),target=typeof rackTargets!=='undefined'?(rackTargets[id]||[id,c?.name||id]):[id,c?.name||id];return{c,target}}
function syncRackSelection(){const {c,target}=rackSelection(active),badge=document.querySelector('.rack-current-selection');if(!c){if(badge){badge.textContent='';badge.hidden=true}return}rackModel?.setHighlight?.(target[0]);document.querySelectorAll('[data-rack-part]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.rackPart===target[0]));if(badge){badge.textContent=`地圖選取：${c.name}　·　機櫃高亮：${target[1]}`;badge.hidden=false}const info=document.querySelector('.research-rack .part-info');if(info)info.textContent=`${c.name}｜已高亮${target[1]}。${c.role}`}
function chooseRackPart(id){
  active=id;selectedCompany=null;if(typeof momentumSourceSymbol!=='undefined')momentumSourceSymbol=null;
  renderAll();
  syncRackSelection();
}
function rackCallout(id,name,detail,index){const c=chain.find(x=>x.id===id),companies=c?parseCompanies(c).filter(co=>market==='all'||co.market===market).slice(0,2).map(x=>x.name).join('、'):'';return `<button class="rack-callout" data-rack-part="${id}" aria-pressed="${(rackTargets[active]||[active])[0]===id}" style="--callout-order:${index}"><b>${name}</b><small>${detail}</small>${companies?`<em>${companies}</em>`:''}</button>`}
function mountResearchRack(){
  const c=chain.find(x=>x.id===active)||chain[0];
  const slot=document.querySelector('#research .rack-slot');
  if(!slot){syncRackSelection();return}
  const section=document.createElement('section');section.className='research-chart research-rack';
  section.innerHTML=`<div class="section-heading"><h2>01 · AI 機櫃 · 從零件直接進板塊</h2><button data-model-reset>視角復位</button></div><p class="rack-current-selection"></p><p class="data-note">點選機櫃上的引線標籤可切換板塊；拖曳旋轉、雙指縮放或轉角。</p><div class="rack-annotated"><svg class="rack-wire-layer" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"><path d="M255 165 L365 165 L430 205 M255 500 L365 500 L430 500 M255 835 L365 835 L430 795 M745 335 L635 335 L570 345 M745 665 L635 665 L570 630 M745 835 L635 835 L570 795"/><circle cx="430" cy="205" r="8"/><circle cx="430" cy="500" r="8"/><circle cx="430" cy="795" r="8"/><circle cx="570" cy="345" r="8"/><circle cx="570" cy="630" r="8"/><circle cx="570" cy="795" r="8"/></svg><div class="rack-label-column rack-label-left">${rackCallout('design','GPU／ASIC','運算晶片',0)}${rackCallout('pcb','主機板／IC載板','訊號與供電連接',1)}${rackCallout('thermal','液冷／CDU','冷板與機櫃散熱',2)}</div><div class="research-rack-host" aria-label="互動伺服器機櫃"></div><div class="rack-label-column rack-label-right">${rackCallout('memory','HBM／記憶體','高頻寬工作記憶體',0)}${rackCallout('network','網路／光模組','交換器與高速互聯',1)}${rackCallout('power','電源／BBU','供電與備援',2)}</div></div><p class="part-info">${c.role}</p>`;
  slot.replaceWith(section);
  const host=section.querySelector('.research-rack-host');
  const target=(rackTargets[active]||[active])[0];import('./models.js').then(({mountModel})=>{if(host.isConnected)rackModel=mountModel(host,'atlas-rack',{highlightLink:target,onSelect:chooseRackPart});syncRackSelection()}).catch(()=>{host.textContent='立體模型暫時無法載入，請使用機櫃引線標籤選擇板塊。'});
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-rack-part]');if(b)chooseRackPart(b.dataset.rackPart)});
mountResearchRack();
