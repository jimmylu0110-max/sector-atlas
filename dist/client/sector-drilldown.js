/* Product-flow drilldown. Product exposure is not a verified purchase contract. */
const sectorRoleLabels={
 '3653':'均熱片／散熱蓋 → 晶片封裝散熱介面','3324':'冷板／分歧管／CDU → 液冷迴路','3017':'風扇／散熱模組／液冷機構 → 整機散熱','2421':'風扇 → 氣流與機櫃散熱','3338':'熱管／散熱模組 → 電子設備散熱',VICR:'電源轉換模組 → 處理器近端供电',
 NVDA:'GPU／運算平台 → 加速運算',AMD:'CPU／GPU → 運算晶片','2454':'SoC／客製晶片 → 晶片設計','3443':'ASIC設計服務 → 晶片實作','3661':'ASIC設計服務 → 晶片實作','3035':'ASIC／IP → 晶片設計',
 '3037':'PCB／ABF載板 → 系統與封裝互連','8046':'ABF／BT載板 → 晶片封裝互連','3189':'IC載板 → 晶片封裝互連','2368':'伺服器PCB → 主機板互連',
 '2330':'晶圓代工／先進封裝 → 邏輯晶片製造','2303':'晶圓代工 → 邏輯晶片製造','3711':'封裝／測試 → 晶片交付','2449':'晶圓／成品測試 → 電性驗證','6257':'封裝／測試 → 電性驗證',
 MU:'DRAM／HBM／NAND → 記憶體與儲存','2408':'DRAM → 工作記憶體','2344':'利基DRAM／NOR → 記憶體','2337':'NOR／NAND → 非揮發儲存','8299':'控制器／SSD → 儲存系統',
 '2382':'伺服器ODM → 系統整合','6669':'資料中心伺服器 → 系統整合','3231':'伺服器製造 → 系統整合','2317':'EMS／伺服器 → 系統製造',DELL:'伺服器／儲存 → 企業IT系統',HPE:'伺服器／網路 → 企業IT系統',
 '2308':'電源／UPS／散熱 → 機房電力與冷卻',VRT:'UPS／液冷／機房設備 → 基礎設施',ETN:'配電／UPS → 機房電力',
 '2345':'交換器 → 資料中心網路',ANET:'交換器／網路軟體 → 系統互聯',CRDO:'AEC／連接晶片 → 高速電連接',ALAB:'高速互連晶片 → 系統連接',AAOI:'光收發器 → 高速光鏈路',LITE:'雷射／光通訊元件 → 光鏈路',COHR:'光電材料／元件 → 光鏈路',
 '3081':'磊晶片 → 光電元件','2455':'化合物半導體磊晶 → 光電／射頻元件','3105':'化合物半導體代工 → 射頻／光電元件'
};
function sectorCompanyRole(c,co){return sectorRoleLabels[co.symbol]||companyPosition(c,co)||`產品曝光：${c.products}（未細分公司占比）`}
function sectorRelationGroups(id,direction){return edges.filter(e=>direction==='up'?e[1]===id:e[0]===id).map(e=>({group:chain.find(c=>c.id===e[direction==='up'?0:1]),flow:e[2]})).filter(x=>x.group)}
const enterpriseRelations=[
 {from:'2330',to:'NVDA',role:'Blackwell晶片製造',date:'2025-04-14',source:'https://blogs.nvidia.com/blog/nvidia-manufacture-american-made-ai-supercomputers-us/'},
 {from:'AMKR',to:'NVDA',role:'亞利桑那封裝與測試合作',date:'2025-04-14',source:'https://blogs.nvidia.com/blog/nvidia-manufacture-american-made-ai-supercomputers-us/'},
 {from:'2317',to:'NVDA',role:'AI超級電腦製造合作',date:'2025-04-14',source:'https://blogs.nvidia.com/blog/nvidia-manufacture-american-made-ai-supercomputers-us/'},
 {from:'3231',to:'NVDA',role:'AI超級電腦製造合作',date:'2025-04-14',source:'https://blogs.nvidia.com/blog/nvidia-manufacture-american-made-ai-supercomputers-us/'},
 {from:'3017',to:'NVDA',role:'Grace Blackwell硬體冷卻方案',date:'2024-06-02',source:'https://nvidianews.nvidia.com/news/computer-industry-ai-factories-data-centers/'},
 {from:'2308',to:'NVDA',role:'Blackwell電力與冷卻方案',date:'2024-06-02',source:'https://nvidianews.nvidia.com/news/computer-industry-ai-factories-data-centers/'},
 {from:'NVDA',to:'DELL',role:'GPU／網路平台 → AI伺服器',date:'2024-06-02',source:'https://nvidianews.nvidia.com/news/computer-industry-ai-factories-data-centers/'},
 {from:'NVDA',to:'HPE',role:'GPU／網路平台 → AI伺服器',date:'2024-06-02',source:'https://nvidianews.nvidia.com/news/computer-industry-ai-factories-data-centers/'}
];
function verifiedSectorRelations(c){const members=new Set(parseCompanies(c).map(co=>co.symbol)),companies=uniqCompanies();return enterpriseRelations.filter(r=>members.has(r.from)||members.has(r.to)).map(r=>({...r,fromCompany:companies.find(co=>co.symbol===r.from),toCompany:companies.find(co=>co.symbol===r.to)})).filter(r=>r.fromCompany&&r.toCompany)}
function verifiedSectorRelationsHtml(c){const rows=verifiedSectorRelations(c);if(!rows.length)return '';return `<section class="verified-enterprise-relations"><h3>官方已公布的企業合作關係</h3>${rows.map(r=>`<div><button data-sector-company="${esc(r.fromCompany.yahoo)}">${esc(r.fromCompany.name)}</button><span>→ ${esc(r.role)} →</span><button data-sector-company="${esc(r.toCompany.yahoo)}">${esc(r.toCompany.name)}</button><a href="${esc(r.source)}" target="_blank" rel="noopener">官方來源 · ${r.date} ↗</a></div>`).join('')}<small>日期為公告日；歷史合作不代表目前訂單、金額或營收占比。</small></section>`}
const sectorDialog=document.createElement('dialog');sectorDialog.className='sector-drilldown';sectorDialog.setAttribute('aria-label','板塊企業上下游細部關係');document.body.append(sectorDialog);
function sectorCompanyLinks(c){return visibleCompanies(c).map(co=>`<button data-sector-company="${esc(co.yahoo)}" title="查看K線與財務">${esc(co.name)} <small>${esc(co.symbol)}</small></button>`).join('')||'<span>此市場尚未收錄企業</span>'}
function sectorRelationColumn(c,direction){const groups=sectorRelationGroups(c.id,direction);return `<section class="sector-relation-column"><h3>${direction==='up'?'上游投入':'下游需求'}</h3>${groups.map(({group,flow})=>`<article><button class="sector-detail-link" data-sector-detail="${esc(group.id)}">${esc(group.name)} ↗</button><p class="sector-flow-label">${direction==='up'?'投入':'交付'}：${esc(flow)}</p><div class="sector-company-links">${sectorCompanyLinks(group)}</div></article>`).join('')||'<p class="data-note">目前圖譜未收錄此方向關係。</p>'}</section>`}
function openSectorDetail(id){const c=chain.find(x=>x.id===id);if(!c)return;sectorDialog.innerHTML=`<div class="sector-detail-header"><div><small>板塊 → 產品環節 → 企業</small><h2>${esc(c.name)}</h2></div><button data-sector-close aria-label="關閉細部關係">×</button></div><p class="data-note">以下箭頭表示產品流向；列出公司代表該環節產品曝光，不表示任意兩家公司已有採購合約。點企業查看K線，點上下游板塊繼續深入。</p><div class="sector-relation-grid">${sectorRelationColumn(c,'up')}<section class="sector-relation-center"><h3>本板塊企業與產品位置</h3><p>${esc(c.role)}</p>${visibleCompanies(c).map(co=>`<article><button data-sector-company="${esc(co.yahoo)}"><b>${esc(co.name)}</b> <small>${esc(co.symbol)}</small></button><p>${esc(sectorCompanyRole(c,co))}</p>${thermalOperations(co)?.source?`<a href="${esc(thermalOperations(co).source)}" target="_blank" rel="noopener">官方產品說明 ↗</a>`:''}</article>`).join('')}</section>${sectorRelationColumn(c,'down')}</div>${verifiedSectorRelationsHtml(c)}<p class="sector-demand"><b>需求如何回傳：</b>${esc(c.demand)}</p>`;if(!sectorDialog.open)sectorDialog.showModal();sectorDialog.scrollTop=0}
sectorDialog.addEventListener('click',e=>{const close=e.target.closest('[data-sector-close]');if(close){sectorDialog.close();return}const next=e.target.closest('[data-sector-detail]');if(next){openSectorDetail(next.dataset.sectorDetail);return}const stock=e.target.closest('[data-sector-company]');if(stock){const co=uniqCompanies().find(c=>c.yahoo===stock.dataset.sectorCompany);if(!co)return;sectorDialog.close();active=co.groupId;selectedCompany=co.yahoo;momentumSourceSymbol=co.yahoo;renderAll()}});
/* Track the original node before selection redraws its DOM. Touch capture retargets pointerup. */
let sectorTap=null,sectorDown=null;
function mapNodeAction(node, detail) {
 if (node.valueChain) mapView.dispatchEvent(new CustomEvent(detail?'value-chain-detail':'value-chain-select',{detail:node.id}));
 else if (detail) openSectorDetail(node.id);
}
function mapNodeAt(target) {
 const card=target.closest('[data-chain],[data-vc-node]');
 return card && {id:card.dataset.vcNode||card.dataset.chain,valueChain:card.hasAttribute('data-vc-node')};
}
mapView.addEventListener('pointerdown',e=>{
 const node=mapNodeAt(e.target);
 sectorDown=node?{...node,x:e.clientX,y:e.clientY,pointer:e.pointerId,multi:e.pointerType==='touch'&&mapPointers.size>0}:null;
},true);
mapView.addEventListener('pointerup',e=>{
 const down=sectorDown;sectorDown=null;
 if(!down||down.pointer!==e.pointerId||down.multi||Date.now()<suppressMapClickUntil||Math.hypot(e.clientX-down.x,e.clientY-down.y)>8){sectorTap=null;return}
 const now=Date.now();
 if(sectorTap?.id===down.id&&sectorTap.valueChain===down.valueChain&&now-sectorTap.time<450){
  sectorTap=null;mapNodeAction(down,true);
 }else{
  sectorTap={...down,time:now};
  if(down.valueChain&&e.pointerType==='touch')mapNodeAction(down,false);
 }
},true);
mapView.addEventListener('pointercancel',()=>{sectorTap=null;sectorDown=null});
mapView.addEventListener('keydown',e=>{const node=mapNodeAt(e.target);if(node&&e.key==='Enter'&&e.shiftKey){e.preventDefault();mapNodeAction(node,true)}});
document.addEventListener('click',e=>{const page=e.target.closest('[data-ranking-page]');if(page){const scope=page.dataset.rankingPage;rankingPageOffsets.set(scope,Math.max(0,Number(page.dataset.pageOffset)||0));if(scope.startsWith('momentum-'))renderMomentumBoard({userAction:true});else if(active&&!selectedCompany)renderPanel({userAction:true});return}const expand=e.target.closest('[data-ranking-expand]');if(expand){const scope=expand.dataset.rankingExpand;rankingPageOffsets.set(scope,0);expandedRankings.has(scope)?expandedRankings.delete(scope):expandedRankings.add(scope);if(mainRankingScopes.includes(scope))setMainRankingExpansion(expandedRankings.has(scope));else saveRankingExpansion();preserveRankingViewport(scope.startsWith('momentum-')?momentumBoard:document.querySelector('#panel'),()=>{if(scope.startsWith('momentum-'))renderMomentumBoard({userAction:true});else if(active&&!selectedCompany)renderPanel({userAction:true})})}});
const detailHint=document.querySelector('.mapnote span');if(detailHint)detailHint.textContent+=' 雙擊／雙點板塊查看企業上下游；鍵盤 Shift＋Enter。';

const sectorDetailLabel=document.createElement('p');sectorDetailLabel.className='sector-detail-hint';sectorDetailLabel.textContent='雙擊看細節';document.querySelector('.mapviewport')?.before(sectorDetailLabel);
