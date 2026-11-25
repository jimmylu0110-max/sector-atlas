/* One sorting control for rankings and map; map values aggregate stock metrics. */
function mapSortState(){const s=rankingSortStates.get('momentum-'+momentumMode);return s&&s.key!=='rank'?s:{key:momentumMode==='volume'?'currentVolume':momentumMode==='turnover'?'currentTurnover':'combined',dir:'desc'}}
function mapSortLabel(){const {key}=mapSortState();return rankingColumns.find(x=>x[0]===key)?.[1]||({currentVolume:'成交量',currentTurnover:'成交額',name:'名稱'}[key])||'綜合評分'}
const originalMapScore=atlasScore;
let mapScoreFrame=null,mapScoreEpoch=0,mapScoreMarket=null;const mapScoreCache=new Map();
atlasScore=function(group){
 if(mapScoreMarket!==market||mapScoreFrame!==rankingBatchPublished||Date.now()-mapScoreEpoch>30000){mapScoreMarket=market;mapScoreCache.clear();mapScoreFrame=rankingBatchPublished;mapScoreEpoch=Date.now()}
 const key=mapSortState().key,cacheKey=group.id+':'+key;if(mapScoreCache.has(cacheKey))return mapScoreCache.get(cacheKey);
 const base=originalMapScore(group),rows=visibleCompanies(group);
 const values=rows.map(co=>{const batch=rankingBatchPublished.get(co.yahoo);if(key==='tech'&&batch)return batch.technical;if(key==='chips'&&batch)return batch.chips;if(key==='weightedTotal'&&batch)return batch.report.total;if(key==='combined'&&batch)return finite(batch.technical)&&finite(batch.chips)&&finite(batch.continuity)?batch.technical*.5+batch.chips*.3+batch.continuity*.2:null;const activity=rankingTradingActivity(co);return rankingSortValue(co,key,{currentVolume:activity.volume,currentTurnover:activity.turnover})}).filter(finite);
 const dimensionAverage=field=>{const v=rows.map(co=>{const batch=rankingBatchPublished.get(co.yahoo);return batch?batch[field]:rankingScores(co)[field==='technical'?'tech':'chips']}).filter(finite);return v.length?mean(v):null};
 const result={...base,n:rows.length,tech:dimensionAverage('technical'),chips:dimensionAverage('chips'),score:values.length?mean(values):null,coverage:values.length,complete:rows.length>0&&values.length===rows.length};mapScoreCache.set(cacheKey,result);return result;
};
function compareMapGroups(a,b){const av=atlasScore(a),bv=atlasScore(b),dir=mapSortState().dir==='asc'?1:-1;if(mapSortState().key==='name')return a.name.localeCompare(b.name,'zh-Hant')*dir;const am=!finite(av.score),bm=!finite(bv.score);return am!==bm?am?1:-1:am?a.id.localeCompare(b.id):(av.score-bv.score)*dir||a.id.localeCompare(b.id)}
const unsortedMapGroups=currentMapGroups;currentMapGroups=function(){return unsortedMapGroups().sort(compareMapGroups)};
scoreRanking=function(){
 const key=mapSortState().key,scored=['tech','chips','combined','weightedTotal','continuity','correlation'].includes(key);
 const rows=currentMapGroups().filter(g=>!g.external&&!g.foreignSector).map(c=>({c,...atlasScore(c)})).filter(s=>s.complete&&s.n>=2&&finite(s.score));
 if(scored)rows.sort((a,b)=>b.score-a.score||a.c.id.localeCompare(b.c.id));
 let prior=null,rank=0;return rows.map((row,i)=>{if(row.score!==prior)rank=i+1;prior=row.score;return {...row,rank}});
};
function mapRankBadge(entry){if(!entry)return '';const label=mapSortState().key==='tech'?'技術':mapSortLabel();return `${entry.rank===1?'🏆 ':entry.rank===2?'🥈 ':''}${label}第 ${entry.rank} 名`}

scoreBar.querySelector('.segmented')?.remove();
const mapExplanation=scoreBar.querySelector('details');mapExplanation.querySelector('summary').textContent='排名與說明 · 跟排行榜一樣';
mapExplanation.querySelector('p').textContent='跟隨主排行榜目前選擇的欄位及升降序。板塊以成分股該指標等權平均排序；評分採用排行榜同一批資料。缺值不補零，名次只比較目前分類內至少兩檔且資料完整的板塊；技術等評分名次固定高分在前，不受卡片升降序影響，同分並列。雙擊板塊可查看更細的產業分類。';
mapExplanation.append(document.getElementById('scoreNote'));document.querySelector('.legend').remove();
document.querySelector('.view-actions')?.prepend(scoreBar.querySelector('[data-motion]'));
updateScoreNote=function(){document.getElementById('scoreNote').textContent='目前：'+mapSortLabel()+' · '+(mapSortState().dir==='asc'?'由低到高':'由高到低')};
const rankingMapDraw=drawMap;drawMap=function(){rankingMapDraw();const label=mapSortLabel();for(const card of document.querySelectorAll('#cards [data-chain]')){const small=card.querySelector('.node-score small');if(small)small.textContent=label}updateScoreNote()};
let mapSortSignature='';function syncMapSort(){const signature=JSON.stringify([momentumMode,mapSortState()]);if(signature===mapSortSignature)return;mapSortSignature=signature;drawMap();drawLinks()}
const sortBoardRender=renderMomentumBoard;renderMomentumBoard=function(...args){const result=sortBoardRender(...args);syncMapSort();return result};
// Direct selection leaves the map models intact, and cancels an earlier queued selection.
chooseChain=function(id){if(!chain.some(g=>g.id===id))return;const epoch=++industrySelectionEpoch;active=id;selectedCompany=null;momentumSourceSymbol=null;syncMomentumSelection();const panel=beginIndustrySelection(id);requestAnimationFrame(()=>{if(epoch!==industrySelectionEpoch)return;try{renderPanel({userAction:true});drawLinks();syncMomentumSelection()}finally{if(panel){panel.inert=false;panel.setAttribute('aria-busy','false')}}});};
syncMapSort();
let paintedMapFrame=rankingBatchPublished;setInterval(()=>{if(!document.hidden&&!batchInteractionBusy()&&paintedMapFrame!==rankingBatchPublished){paintedMapFrame=rankingBatchPublished;drawMap();drawLinks()}},1000);

/* Keep model canvases and supply-chain lanes stable during quote refreshes. */
const fixedMapStages={materials:0,equipment:0,boardmat:0,optmat:0,design:1,foundry:1,pcb:1,optics:1,memory:2,packaging:2,thermal:2,network:2,server:3,power:3,cloud:4,applications:4};
// Each row is a real supply-chain role, not a score bucket. Parallel inputs share a row.
const supplyLaneGroups={
 ai:[['ref-silicon-wafer','boardmat','ccl','dc-eda'],['dc-gpu','ref-asic'],['foundry','dc-hbm','dc-korea-memory','ref-substrate'],['dc-advanced-packaging'],['pcb-board','thermal-components','liquid-cooling','memory-modules','ref-interconnect','ref-optical-transceivers','dc-air-cooling','dc-japan-liquid','dc-psu','dc-bbu','dc-chassis'],['server','ref-network-equipment','dc-ups','dc-facility-cooling','dc-construction'],['dc-server-brands'],['dc-hyperscalers','dc-gpu-cloud','dc-korea-cloud']],
 semi:[['materials','equipment','boardmat','ref-silicon-wafer','dc-eda','semi-lithography','semi-deposition','semi-etch','semi-inspection','ref-testing'],['design','dc-gpu'],['foundry','memory','dc-hbm','dc-korea-memory','pcb','ref-substrate'],['packaging','dc-advanced-packaging']],
 packaging:[['boardmat','ref-testing'],['ccl'],['pcb','pcb-board','ref-substrate'],['packaging','dc-advanced-packaging'],[],['official-29']],
 network:[['optmat'],['optics','ref-silicon-photonics'],['ref-optical-transceivers','ref-interconnect'],['network','ref-network-equipment','broadband-cpe'],['official-27']],
 memory:[['design'],['memory','dram','dc-hbm','dc-korea-memory'],['memory-modules'],[],['official-24']]
};
supplyLaneGroups.ai[4].push('network-optical-dsp','network-retimer');
function mapStage(group,seen=new Set()){
 if(seen.has(group.id))return (familyLaneNames[industryFamily]||mapStageNames).length-1;
 seen.add(group.id);
 const lanes=supplyLaneGroups[industryFamily],explicit=lanes?.findIndex(ids=>ids.includes(group.id));
 if(explicit>=0)return explicit;
 const parent=group.parent||referenceParentLinks[group.referenceKey];
 if(parent){const g=chain.find(c=>c.id===parent);if(g)return mapStage(g,seen)}
 if(lanes)return (familyLaneNames[industryFamily]||mapStageNames).length-1;
 return fixedMapStages[group.id]??group.dcStage??4;
}
const mapStageNames=['材料與製造設備','晶片設計、製造與電路板','封測、記憶體與互連模組','系統整合與機房基建','產業別與終端服務'];
const dcMapStageNames=['上游材料與設計工具','GPU／ASIC晶片設計','晶圓、記憶體與封裝基板（並行投入）','先進封裝整合','板卡、互連、電源與散熱零組件','伺服器整合與機房配套（並行）','品牌方案與企業交付','雲端與算力營運'];
const familyLaneNames={
 ai:dcMapStageNames,
 semi:['上游材料、設備與設計工具','IC設計與矽智財','晶圓製造、記憶體與基板（並行投入）','封裝整合與封測服務','專業測試服務','其他半導體相關業務'],
 memory:['記憶體設計','記憶體晶片與原廠製造','記憶體模組與儲存整合','儲存系統','其他半導體業務'],
 network:['光電與通訊材料','光電元件','高速互連與網路設備','通訊系統','接取設備與通訊服務'],
 energy:['電力材料與設備','電源轉換與備援模組','配電與機房設備','電力系統與機房基建','能源、配電與公用事業'],
 packaging:['基板原材料與測試設備配套','銅箔基板／CCL','PCB與IC載板（不同用途）','封裝整合與封測服務','其他封測環節','電子通路（配套角色）'],
 special:['製程材料與設備','特殊晶片設計與製造','封裝與模組','系統應用','半導體相關業務'],
 electronics:['電子基板材料','電路板與元件','電子模組','裝置整合','電子零組件與終端裝置'],
 software:['基礎資源','運算設備','網路與基礎設施','雲端營運','軟體、通訊與系統服務'],
 auto:['材料與設備','汽車與機器人零組件','驅動與控制模組','整機整合','汽車、機械與橡膠'],
 health:['研發投入','製造與開發','醫療產品','醫療服務','生技醫療與新藥研發'],
 industrial:['工業原料與設備','製造與加工','工業零組件','工程與整合','工業製造與運輸'],
 consumer:['原物料','商品製造','物流與通路','消費應用','消費產業與數位平台'],
 finance:['算力生產與穩定幣發行','金融基礎服務','數位資產交易與託管','企業比特幣財庫','金融、建材與資產相關業務'],
 'digital-assets':['算力生產與穩定幣發行','數位資產基礎服務','交易、託管與流通','企業比特幣財庫','其他資產應用']
};
function mapLaneTitle(stage){return (familyLaneNames[industryFamily]||mapStageNames)[stage]}
let stableMapKey='',stableMapLanes=[],stableMapHeight=420;
function arrangeStableMap(groups){let row=0;stableMapLanes=[];for(let stage=0;stage<(familyLaneNames[industryFamily]||mapStageNames).length;stage++){const members=groups.filter(g=>mapStage(g)===stage);if(!members.length)continue;stableMapLanes.push({stage,top:row*196+12});members.forEach((g,i)=>{g.col=i%4;g.row=row+Math.floor(i/4)});row+=Math.ceil(members.length/4)}stableMapHeight=Math.max(420,row*196+65)}
function applyStableMapPositions(){
 const map=document.getElementById('map');map.style.height=stableMapHeight+'px';map.style.removeProperty('width');map.style.minWidth='960px';
 const lanes=document.getElementById('lanes');lanes.style.display='';const signature=JSON.stringify([industryFamily,stableMapLanes]);if(lanes.dataset.stableLanes!==signature){lanes.dataset.stableLanes=signature;lanes.innerHTML=stableMapLanes.map((l,i)=>`<div class="lane" style="top:${l.top}px"><span>${String(i+1).padStart(2,'0')} ${esc(mapLaneTitle(l.stage))}</span></div>`).join('')}
 for(const el of document.querySelectorAll('#cards [data-chain]')){const g=chain.find(c=>c.id===el.dataset.chain);if(!g)continue;el.style.left=`calc(${g.col*25}% + 8px)`;el.style.top=(g.row*196+40)+'px';el.style.removeProperty('height');el.style.removeProperty('width')}
}
function patchMapValues(){
 const ranked=scoreRanking(),rel=related(active);for(const el of document.querySelectorAll('#cards [data-chain]')){const g=chain.find(c=>c.id===el.dataset.chain),s=atlasScore(g),entry=ranked.find(r=>r.c.id===g.id),rank=entry?entry.rank-1:-1;const set=(selector,text)=>{const node=el.querySelector(selector);if(node&&node.textContent!==text)node.textContent=text};
 set('.node-score strong',g.foreignSector?dcCountryLabel(g):decimal(s.score,1));set('.node-score small',g.foreignSector?'代表企業':mapSortLabel());set('.podium-badge',mapRankBadge(entry));const badge=el.querySelector('.podium-badge');if(badge)badge.title=entry?`目前分類內共${ranked.length}個完整板塊；${mapSortLabel()} ${decimal(s.score,2)}，同分並列`:'資料不足或成分少於2檔，不列排名';
 const meta=el.querySelector('.node-meta');if(meta){const text=g.foreignSector?g.products:`技 ${decimal(s.tech,1)} · 籌 ${decimal(s.chips,1)} · ${s.coverage}/${s.n} 檔${s.complete?'':' · 部分'}`;if(meta.textContent!==text)meta.textContent=text}
 if(g.reps){const reps=el.querySelector('.node-reps'),signature=JSON.stringify(g.reps.map(r=>[r.name,r.country]));if(reps&&reps.dataset.representatives!==signature){reps.dataset.representatives=signature;reps.innerHTML='<small>代表</small>'+g.reps.slice(0,3).map(r=>`<span>${esc(r.name)}<small class="dc-country">${dcCountryNames[r.country]}</small></span>`).join('<i> · </i>')}el.classList.toggle('dc-foreign-card',!!g.foreignSector);const model=el.querySelector('[data-mini]');if(model&&g.model)model.dataset.mini=g.model}
 el.classList.toggle('podium',rank===0||rank===1);el.classList.toggle('rank-first',rank===0);el.classList.toggle('rank-second',rank===1);el.classList.toggle('selected',g.id===active);el.classList.toggle('dim',!!active&&!rel.has(g.id)||!!query&&![g.name,g.products,g.companies,...(g.reps||[]).flatMap(r=>[r.name,r.symbol,dcCountryNames[r.country]])].join(' ').toLowerCase().includes(query));el.setAttribute('aria-pressed',String(g.id===active));el.setAttribute('aria-label',g.foreignSector?`${g.name}，${dcCountryLabel(g)}代表公司：${g.reps.map(r=>r.name).join('、')}，點擊展開`:`${g.name}，${mapSortLabel()} ${decimal(s.score,0)}，點擊展開`);
 }updateScoreNote();
}
drawMap=function(){
 if(active&&!currentMapGroups().some(g=>g.id===active)){const family=industryFamilies.find(f=>f[2].includes(active));if(family){industryFamily=family[0];const select=document.querySelector('[data-industry-family]');if(select)select.value=industryFamily}}
 const groups=currentMapGroups(),key=JSON.stringify([market,industryFamily,mapSortState(),groups.map(g=>g.id).sort()]);
 if(key!==stableMapKey||document.querySelectorAll('#cards [data-chain]').length!==groups.length){stableMapKey=key;rankingMapDraw();arrangeStableMap(groups);applyStableMapPositions();drawLinks()}
 patchMapValues();
};
const stableBaseLayout=applyMapLayout;applyMapLayout=function(){mapCompactLayout=false;document.getElementById('map').style.zoom='1';applyStableMapPositions();drawLinks();applyMapTransform()};
const stableBaseLinks=drawLinks;let mapLinkSignature='';
drawLinks=function(){
 const map=document.getElementById('map'),svg=document.getElementById('links'),width=map.clientWidth;if(!width)return;
 const groups=currentMapGroups(),signature=JSON.stringify([width,stableMapHeight,active,groups.map(g=>[g.id,g.col,g.row]),edges]);
 if(signature===mapLinkSignature&&svg.childElementCount)return;
 const focus=mapFocus;try{mapFocus=false;stableBaseLinks()}finally{mapFocus=focus}
 svg.setAttribute('viewBox',`0 0 ${width} ${stableMapHeight}`);svg.style.height=stableMapHeight+'px';mapLinkSignature=signature;
};
mapExplanation.querySelector('p').textContent+=' 製造鏈由上游向下游排列，同排含並行投入與配套，實際關係以連線為準；金融與數位資產按功能分組，不代表製造先後。類別內依排行排序；行情刷新只更新數值，不搬動卡片。';
drawMap();drawLinks();
