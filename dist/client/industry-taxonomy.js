/* Topic navigation complements exchange classifications; membership may overlap. */
const industryFamilies=[
 ['ai','AI資料中心',['design','foundry','packaging','memory','thermal','server','network','power']],
 ['semi','半導體製造',['materials','equipment','design','foundry','packaging','pcb']],
 ['memory','記憶體與儲存',['memory','memory-modules','official-24']],
 ['network','高速網路',['optmat','optics','network','official-27']],
 ['energy','能源電力',['power','official-06','official-23','official-35']],
 ['auto','汽車與機器人',['official-12','official-05','official-11']],
 ['health','生技醫療',['official-22']],
 ['software','軟體雲端',['official-30','official-36','official-27']],
 ['electronics','電子零組件與裝置',['boardmat','pcb','official-25','official-26','official-28','official-31']],
 ['industrial','工業、國防與運輸',['official-05','official-10','official-15','official-21','official-03','official-09']],
 ['consumer','消費與數位平台',['official-02','official-04','official-16','official-18','official-32','official-33','official-34','official-37','official-38']],
 ['finance','金融與資產服務',['official-17','official-14','official-01']],
 ['special','特殊晶片與功率半導體',['design','foundry','official-24']],
 ['packaging','封裝、電路板與通路',['boardmat','pcb','packaging','official-29']]
];
const finerIndustryGroups=[
 {id:'server-csp-racks',name:'雲端業者客製機櫃',parent:'server',families:['ai'],symbols:['6669'],role:'緯穎為大型雲端服務商設計伺服器與整櫃系統，將運算、網路、供電及散熱整合後交付。它在這裡是設備供應商，雲端服務商是下游客戶。',source:'https://www.wiwynn.com/solutions'},
 {id:'asic-ip',name:'客製ASIC／矽智財',parent:'design',symbols:['3443','3661','3035'],role:'以客製晶片設計服務、矽智財授權及量產服務取得收入；授權、設計服務與量產收入應分開比較。'},
 {id:'soc',name:'SoC／通訊晶片',parent:'design',symbols:['2454'],role:'系統單晶片整合運算與連線功能；出貨量、產品組合及研發費用決定獲利。'},
 {id:'dram',name:'DRAM／利基記憶體',parent:'memory',symbols:['2408','2344'],role:'產品包括DRAM或利基型記憶體；不得把一般DRAM廠直接當作HBM供應商。'},
 {id:'memory-modules',name:'記憶體模組／控制晶片',parent:'memory',symbols:['8299','3260','4967'],role:'比較控制晶片、模組與儲存方案的產品組合、庫存及報價週期。'},
 {id:'liquid-cooling',name:'液冷／冷板／CDU',parent:'thermal',symbols:['3324','3017'],role:'冷板將晶片熱量傳入冷卻液，CDU進行循環及換熱；追蹤液冷營收、良率及單櫃供貨內容。'},
 {id:'thermal-components',name:'散熱蓋／均熱與零組件',parent:'thermal',symbols:['3653'],role:'高功耗晶片需要散熱蓋與熱傳零組件；規格、單價及認證週期影響產品價值。'},
 {id:'heavy-electric',name:'變壓器／配電設備',parent:'official-05',families:['energy'],symbols:['1503'],role:'變壓器與配電開關把電網電力轉為可用電壓；收入受設備交期、電網投資與產品組合影響。',source:'https://www.seec.com.tw/Content/Messagess/PicList.aspx?MmmID=655355404315571636&SiteID=10'},
 {id:'broadband-cpe',name:'寬頻接取／用戶端設備',parent:'official-27',families:['network'],symbols:['5388'],role:'電信營運商採購光纖、Cable與無線接取設備供終端用戶使用；設備升級與客戶資本支出驅動出貨。',source:'https://www.sercomm.com/tw/investor/faq/1'},
 {id:'enterprise-si',name:'企業系統整合／委外',parent:'official-30',families:['software'],symbols:['2453'],role:'整合企業軟硬體、網路與應用平台，透過專案及維運服務取得收入；應區分一次性建置與持續性服務。',source:'https://www.syscom.com.tw/SYS_Intro.aspx'},
 {id:'innovative-drugs',name:'新藥研發／商業化',parent:'official-22',families:['health'],symbols:['6446','4743'],role:'研發、臨床試驗與藥證先決定產品能否上市，再由病患滲透與給付形成銷售；研發里程碑不等同當期獲利。',sources:[['藥華藥','https://www.pharmaessentia.com/about/our-company'],['合一','https://onenessbio.com/pipeline/development-progress/']]},
 {id:'online-retail',name:'電商零售／物流',parent:'official-34',families:['consumer'],symbols:['8454'],role:'線上零售串聯流量、商品與倉配；比較營收成長時也要核對履約成本、毛利及促銷投入。',source:'https://corp.momo.com.tw/about/aboutmomo'},
 {id:'steel-flat',name:'鋼鐵／板材與鋼捲',parent:'official-10',families:['industrial'],symbols:['2002','2014'],role:'鋼材製造連結原料、煉鋼及下游加工；鋼價與原料成本的價差、產能利用率影響獲利。',sources:[['中鋼','https://www.csc.com.tw/csc/pd/pd.html'],['中鴻','https://www.chsteel.com.tw/ab/about.html']]},
 {id:'financial-holdings',name:'金控／銀行與證券',parent:'official-17',families:['finance'],symbols:['2890'],role:'金融控股整合銀行、證券等子公司；應分開核對利差、手續費、信用成本與資本適足，不能直接套用製造業三率。',source:'https://www.sinopac.com/about.html'}

];
for(const g of finerIndustryGroups){const parent=chain.find(x=>x.id===g.parent);if(!parent)continue;const companies=g.symbols.map(s=>officialStockIdentity.get(s)).filter(Boolean).map(c=>`${c.symbol} ${c.name}`).join('|');if(!companies)continue;chain.push({...parent,...g,companies,external:false,taxonomyDetail:true,products:g.name,demand:'',risk:'',col:0,row:0});for(const family of industryFamilies)if((family[2].includes(g.parent)||g.families?.includes(family[0]))&&!family[2].includes(g.id))family[2].push(g.id);edges.push([g.parent,g.id,'分類細分']);}

// Topic cards stay compact; the product segments are available on double-click.
const referenceFamilyLinks={'analog-power':['semi','special'],asic:['ai','semi'], 'hpc-ic':['semi'], 'silicon-wafer':['semi'],substrate:['semi','packaging'],testing:['semi'],interconnect:['ai','network'], 'optical-transceivers':['ai','network'],'silicon-photonics':['network'],'network-equipment':['ai','network'],ecommerce:['consumer','finance'],satellite:['network','industrial']};
const referenceParentLinks={'analog-power':'design',asic:'design','hpc-ic':'design','silicon-wafer':'materials',substrate:'pcb',testing:'equipment',interconnect:'network','optical-transceivers':'optics','silicon-photonics':'optics','network-equipment':'network',satellite:'network',...(window.referenceParentExtra||{})};
const referenceInitialHomes=new Map(uniqCompanies().map(c=>[c.symbol,c.groupId]));
const referenceSkippedSymbols=new Set();
for(const [key,name,family,source,segments] of referenceIndustryTopics){
 if(key==='banking'){
  const segment=segments.find(([label])=>label==='證券／資產管理');
  if(segment)segment[1]=[...new Set([...segment[1].split(' '),'6015','6016'])].join(' ');
 }
 const children=segments.map(([name,symbols],i)=>({id:`ref-${key}-segment-${i+1}`,name,symbols:symbols.split(' ').filter(symbol=>{if(officialStockIdentity.has(symbol))return true;referenceSkippedSymbols.add(symbol);return false})})).filter(g=>g.symbols.length);
 const symbols=[...new Set(children.flatMap(g=>g.symbols))];if(!symbols.length)continue;
 const parent=chain.find(g=>g.id===referenceParentLinks[key])||chain.find(g=>g.id.startsWith('official-'));
 const id=`ref-${key}`,companyText=syms=>syms.map(symbol=>`${symbol} ${officialStockIdentity.get(symbol).name}`).join('|');
 chain.push({...parent,id,name,companies:companyText(symbols),external:false,taxonomyDetail:true,referenceTopic:true,source,referenceKey:key,segmentIds:children.map(g=>g.id),products:children.slice(0,3).map(g=>g.name).join(' · '),role:referenceTopicLogic[key],demand:'',moat:'',metrics:'',risk:'',col:0,row:0});
 for(const g of children)chain.push({...parent,...g,parent:id,companies:companyText(g.symbols),external:false,taxonomyDetail:true,referenceSegment:true,referenceKey:key,source,products:g.name,role:referenceTopicLogic[key],demand:'',moat:'',metrics:'',risk:'',col:0,row:0});
 for(const f of industryFamilies)if((referenceFamilyLinks[key]||[family]).includes(f[0]))f[2].push(id);
 for(const symbol of symbols)if(referenceInitialHomes.get(symbol)?.startsWith('official-')&&!primaryIndustryForSymbol.has(symbol))primaryIndustryForSymbol.set(symbol,id);
}
// Explicit verified home sectors take precedence over broad legacy categories.
for(const [symbol,key] of Object.entries({'3491':'satellite','6944':'water','6894':'water','6624':'water','8473':'water','3443':'asic','3661':'asic','3035':'asic','6462':'asic','6533':'asic','6643':'asic','3037':'substrate','8046':'substrate','3189':'substrate','6223':'testing','6217':'testing','6515':'testing'})){
 const g=chain.find(g=>g.id===`ref-${key}`);if(g&&parseCompanies(g).some(c=>c.symbol===symbol))primaryIndustryForSymbol.set(symbol,g.id);
}

/* Classification is a hierarchy, never a supplier arrow. Product-flow links
 * describe industry functions, not contracts between the companies listed. */
const productFlowSources={
 semiconductor:'https://www.tsmc.com/english/aboutTSMC/dc_infographics_supplychain',
 packaging:'https://ase.aseglobal.com/about-ase/',
 laminate:'https://www.tuc.com.tw/en-us/technology',
 board:'https://www.uniflex.com.tw/esg/en/product01.html',
 cowos:'https://3dfabric.tsmc.com/english/dedicatedFoundry/technology/cowos.htm'
};
const preciseProductGroups=[
 {id:'ccl',name:'銅箔基板／CCL',parent:'boardmat',row:0,symbols:['2383','6213','6274'],families:['electronics','packaging','ai'],role:'銅箔基板與半固化片是PCB製造投入；低損耗材料用於高速運算與網路電路板。CCL不是封裝載板，也不能把CCL材料與ABF膜視為相同產品。',source:productFlowSources.laminate},
 {id:'pcb-board',name:'PCB／HDI電路板',parent:'pcb',row:1,symbols:['3037','2368','2313','4958'],families:['electronics','packaging','ai'],role:'PCB與HDI承載系統元件與訊號連接；IC載板連接封裝晶片與PCB。兼營公司可同時列入兩個產品環節，不能由此推定其營收占比。',source:productFlowSources.board}
];
for(const g of preciseProductGroups){const parent=chain.find(c=>c.id===g.parent);const companies=g.symbols.map(s=>officialStockIdentity.get(s)).filter(Boolean).map(c=>`${c.symbol} ${c.name}`).join('|');if(!parent||!companies)continue;chain.push({...parent,...g,companies,external:false,taxonomyDetail:true,products:g.name,demand:'',risk:'',col:0});for(const f of industryFamilies)if(g.families.includes(f[0]))f[2].push(g.id)}
const broadBoard=chain.find(g=>g.id==='pcb');if(broadBoard)broadBoard.name='電路板與載板總覽';
const broadMaterials=chain.find(g=>g.id==='boardmat');if(broadMaterials){broadMaterials.name='玻纖／銅箔／樹脂材料';broadMaterials.companies=['1802','4989','8358'].map(s=>officialStockIdentity.get(s)).filter(Boolean).map(c=>`${c.symbol} ${c.name}`).join('|')}
for(const symbol of ['2383','6213','6274'])if(officialStockIdentity.has(symbol))primaryIndustryForSymbol.set(symbol,'ccl');
const thermalGroup=chain.find(g=>g.id==='thermal');if(thermalGroup){thermalGroup.name='散熱與熱管理';thermalGroup.products='散熱蓋 · 均熱板 · 冷板 · CDU'}
const memoryPackaging=edges.find(e=>e[0]==='memory'&&e[1]==='packaging');if(memoryPackaging)memoryPackaging[2]='適用HBM／記憶體封裝；非全體DRAM';
for(let i=edges.length-1;i>=0;i--)if(edges[i][2]==='分類細分')edges.splice(i,1);
const preciseProductFlows=[
 ['boardmat','ccl','基材投入：玻纖／銅箔／樹脂','laminate'],
 ['ccl','pcb-board','材料投入：CCL／半固化片','laminate'],
 ['pcb-board','server','系統投入：PCB／HDI電路板','board'],
 ['ref-silicon-wafer','foundry','製程投入：矽晶圓','semiconductor'],
 ['ref-silicon-wafer','memory','製程投入：記憶體晶圓基材','semiconductor'],
 ['ref-asic','foundry','設計委託：ASIC製造','semiconductor'],
 ['ref-hpc-ic','foundry','設計委託：邏輯／網通IC製造','semiconductor'],
 ['ref-analog-power','foundry','製造需求：特殊／類比製程','semiconductor'],
 ['ref-substrate','packaging','封裝投入：IC載板','packaging'],
 ['ref-testing','foundry','測試投入：晶圓測試設備／介面','packaging'],
 ['ref-testing','packaging','測試投入：封裝後測試設備／介面','packaging'],
 ['ref-interconnect','server','系統投入：Socket／連接器／線纜','board'],
 ['optmat','ref-optical-transceivers','元件投入：磊晶／光源材料',null],
 ['ref-optical-transceivers','ref-network-equipment','系統投入：光收發模組',null],
 ['ref-network-equipment','cloud','應用需求：資料中心網路',null],
 ['ref-silicon-photonics','ref-network-equipment','整合路徑：CPO光引擎／交換系統','cowos'],
 ['liquid-cooling','server','系統投入：冷板／CDU',null],
 ['thermal-components','server','系統投入：散熱蓋／熱傳元件',null],
 ['memory-modules','server','系統投入：模組／儲存方案',null],
 ['dram','memory-modules','產品投入：DRAM；依實際產品組合',null]
];
for(const [a,b,label,sourceKey] of preciseProductFlows){if(!chain.some(g=>g.id===a)||!chain.some(g=>g.id===b))continue;if(!edges.some(e=>e[0]===a&&e[1]===b))edges.push([a,b,label]);}
function productFlowEvidence(a,b){const link=preciseProductFlows.find(e=>e[0]===a&&e[1]===b);return link?.[3]?productFlowSources[link[3]]:null}
sectorRelationColumn=function(c,direction){const groups=sectorRelationGroups(c.id,direction);if(!groups.length)return '';return `<section class="sector-relation-column"><h3>${direction==='up'?'上游投入／製造支援':'下游用途／需求'}</h3>${groups.map(({group,flow})=>{const a=direction==='up'?group.id:c.id,b=direction==='up'?c.id:group.id,source=productFlowEvidence(a,b);return `<article><button class="sector-detail-link" data-sector-detail="${esc(group.id)}">${esc(group.name)}</button><p class="sector-flow-label">${esc(flow)}</p><div class="sector-company-links">${sectorCompanyLinks(group)}</div>${source?`<a href="${esc(source)}" target="_blank" rel="noopener">產品流向依據</a>`:'<small>產業環節關聯；個別供貨待核對</small>'}</article>`}).join('')}</section>`};

let industryFamily='ai';try{const saved=localStorage.getItem('atlas-industry-family-v1');if(industryFamilies.some(f=>f[0]===saved))industryFamily=saved}catch{}
function currentMapGroups(){const ids=industryFamilies.find(f=>f[0]===industryFamily)?.[2]||[];return ids.map(id=>chain.find(g=>g.id===id)).filter(g=>g&&parseCompanies(g).length&&!g.referenceSegment).sort((a,b)=>Number(a.id.startsWith('official-'))-Number(b.id.startsWith('official-')))}
const referenceReplaces={'asic-ip':'ref-asic','enterprise-si':'ref-it-si','online-retail':'ref-ecommerce','broadband-cpe':'ref-network-equipment'};
const currentMapGroupsBase=currentMapGroups;currentMapGroups=function(){const groups=currentMapGroupsBase(),ids=new Set(groups.map(g=>g.id));return groups.filter(g=>((!ids.has(referenceReplaces[g.id])||g.id===active)&&(g.id!=='pcb'||!ids.has('pcb-board')||g.id===active)))};
function prepareIndustryLayout(){currentMapGroups().forEach((g,i)=>{g.col=i%4;g.row=Math.floor(i/4)})}
const taxonomyBaseDraw=drawMap;
function referenceCompanyLinks(g){const ranks=overallMomentumRanks();return parseCompanies(g).map(co=>`<button data-sector-company="${esc(co.yahoo)}"><b>${esc(co.name)}</b> <small>${co.symbol}${ranks.has(co.yahoo)?` · 總榜 #${ranks.get(co.yahoo)}`:''}</small></button>`).join('')}
function openReferenceSectorDetail(g){
 const topic=g.referenceTopic?g:chain.find(t=>t.id===g.parent),segments=topic.segmentIds.map(id=>chain.find(x=>x.id===id)).filter(Boolean);
 sectorDialog.innerHTML=`<div class="sector-detail-header"><div><small>${g.referenceSegment?`${esc(topic.name)} → 產品環節`:'產業主題 → 產品環節 → 公司'}</small><h2>${esc(g.name)}</h2></div><button data-sector-close aria-label="關閉細部關係">×</button></div><p>${esc(topic.role)}</p>${g.referenceSegment?`<button data-sector-detail="${esc(topic.id)}">← ${esc(topic.name)}</button><div class="sector-company-links">${referenceCompanyLinks(g)}</div>`:`<div class="reference-segment-grid">${segments.map(s=>`<article><button class="sector-detail-link" data-sector-detail="${esc(s.id)}">${esc(s.name)} <small>${parseCompanies(s).length} 家 ↗</small></button><div class="sector-company-links">${referenceCompanyLinks(s)}</div></article>`).join('')}</div>`}<details class="taxonomy-sources"><summary>分類來源</summary>${topic.source?`<a href="${esc(topic.source)}" target="_blank" rel="noopener">公開產業分類 ↗</a>`:((window.referenceTopicSourceNote||{})[topic.referenceKey]||'使用者提供的分類表')} · 核對日 ${(window.referenceTopicChecked||{})[topic.referenceKey]||'2026-10-07'}。公司可跨產品環節；此分類不代表營收占比或採購合約。${topic.referenceKey==='banking'&&(!g.referenceSegment||g.name==='證券／資產管理')?'<p>公司資料補核（2026-12-01）：<a href="https://www.honsec.com.tw/about/index.aspx?id=4&amp;l=2" target="_blank" rel="noopener">宏遠證 6015</a>、<a href="https://www.concords.com.tw/WebSiteUpload/Group/download/csrReport/2024%E6%B0%B8%E7%BA%8C%E5%A0%B1%E5%91%8A%E6%9B%B81140825.pdf#page=6" target="_blank" rel="noopener">康和證 6016</a> 均經營證券經紀、自營與承銷。</p>':''}</details>`;
 const flowGroup=g.referenceSegment?topic:g;
 sectorDialog.querySelector('.taxonomy-sources')?.insertAdjacentHTML('beforebegin',`<div class="sector-relation-grid">${sectorRelationColumn(flowGroup,'up')}${sectorRelationColumn(flowGroup,'down')}</div>`);
 if(!sectorDialog.open)sectorDialog.showModal();sectorDialog.scrollTop=0;
}
drawMap=function(){if(active&&!currentMapGroups().some(g=>g.id===active)){const family=industryFamilies.find(f=>f[2].includes(active));if(family){industryFamily=family[0];const select=document.querySelector('[data-industry-family]');if(select)select.value=industryFamily}}prepareIndustryLayout();taxonomyBaseDraw();const ids=new Set(currentMapGroups().map(g=>g.id));for(const card of document.querySelectorAll('#cards [data-chain]'))if(!ids.has(card.dataset.chain))card.remove();const rows=Math.max(1,Math.ceil(ids.size/4));$('#lanes').innerHTML='';$('#map').style.height=Math.max(420,rows*196+65)+'px';};
const taxonomyBaseLinks=drawLinks;
drawLinks=function(){const saved=edges.slice(),ids=new Set(currentMapGroups().map(g=>g.id));try{edges.splice(0,edges.length,...saved.filter(([a,b])=>ids.has(a)&&ids.has(b)));taxonomyBaseLinks()}finally{edges.splice(0,edges.length,...saved)}};
const taxonomyDetailBase=openSectorDetail;openSectorDetail=function(id){const reference=chain.find(g=>g.id===id);if(reference?.referenceTopic||reference?.referenceSegment){openReferenceSectorDetail(reference);return}taxonomyDetailBase(id);const g=chain.find(c=>c.id===id),sources=g?.sources||(g?.source?[['官方產品／公司說明',g.source]]:[]);if(g?.taxonomyDetail&&sources.length)sectorDialog.insertAdjacentHTML('beforeend',`<p class="taxonomy-sources">分類核對：${sources.map(([name,url])=>`<a href="${esc(url)}" target="_blank" rel="noopener">${esc(name)}</a>`).join(' · ')} · 核對日2026-10-09</p>`);const children=chain.filter(x=>x.parent===id&&!x.referenceSegment);if(children.length)sectorDialog.querySelector('.sector-detail-header')?.insertAdjacentHTML('afterend',`<details class="taxonomy-children" open><summary>產品細分（分類關係）</summary><div class="sector-company-links">${children.map(x=>`<button data-sector-detail="${esc(x.id)}">${esc(x.name)}</button>`).join('')}</div></details>`)};
const taxonomyBar=document.createElement('div');taxonomyBar.className='industry-family-controls';taxonomyBar.innerHTML=`<label>產業領域 <select data-industry-family>${industryFamilies.map(([id,name])=>`<option value="${id}" ${id===industryFamily?'selected':''}>${name}</option>`).join('')}</select></label><small>雙擊板塊看細節 · 可跨題材歸屬</small><details><summary>分類依據</summary>領域導覽參考 AI智慧產業地圖公開架構；已核對產品分類用於細分主題；其餘公司保留交易所大類。主題雙擊後可看產品環節；公司可跨題材，總榜歸屬固定。連線表示產業環節，不代表已證實採購合約。<a href="https://aistockmap.com/" target="_blank" rel="noopener">參考網站</a></details>`;$('#viewport').before(taxonomyBar);
const taxonomyBasis=taxonomyBar.querySelector('details');taxonomyBasis.className='industry-classification-basis';$('#viewport').after(taxonomyBasis);
taxonomyBar.addEventListener('change',e=>{if(!e.target.matches('[data-industry-family]'))return;industryFamily=e.target.value;active=null;selectedCompany=null;try{localStorage.setItem('atlas-industry-family-v1',industryFamily)}catch{}drawMap();renderPanel();fitIndustryMap()});
drawMap();
modelBlock=function(c){if(!['ai','semi','memory','network','electronics','packaging'].includes(industryFamily))return '';return `<details class="rack-illustration"><summary>機櫃零件與產業環節</summary><div class="rack-sketch"><img src="product-assets/ai-server-rack.png" alt="手繪AI伺服器機櫃結構示意；非特定品牌產品">${[['design','GPU／ASIC',16],['memory','記憶體／儲存',30],['pcb','主機板／載板',44],['network','網路互聯',58],['thermal','液冷／散熱',73],['power','電源／供電',88]].map(([id,label,top])=>`<button type="button" data-rack-sector="${id}" style="top:${top}%" aria-pressed="${c?.id===id}">${label}</button>`).join('')}</div></details>`};
document.addEventListener('click',e=>{const b=e.target.closest('[data-rack-sector]');if(!b)return;e.preventDefault();const scroll=window.scrollY;active=b.dataset.rackSector;selectedCompany=null;drawMap();renderPanel();window.scrollTo({top:scroll,behavior:'instant'})});
