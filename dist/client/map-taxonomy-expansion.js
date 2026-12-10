/* Public topic structure plus manufacturer evidence. These are functional
 * relationships, not claims that every representative trades with each other. */
const expandedMapTopics=[
 {id:'semi-lithography',name:'微影／曝光設備',family:'semi',stage:0,model:'equipment',products:'EUV · DUV · 圖形轉印',role:'微影把光罩圖形投影到光阻，決定可製作的線寬與圖形精度。曝光與後續蝕刻是不同製程；設備需求來自晶圓廠擴產與技術升級。',reps:[dcForeign('ASML','ASML','NL','EUV／DUV曝光系統','https://www.asml.com/en/products')]},
 {id:'semi-deposition',name:'薄膜沉積設備',family:'semi',stage:0,model:'equipment',products:'CVD · ALD · 薄膜形成',role:'沉積在晶圓上形成金屬或介電薄膜，ALD可精細控制厚度與覆蓋。製程層數、結構複雜度與晶圓投片共同影響設備需求。',reps:[dcForeign('Lam Research','LRCX','US','CVD／ALD沉積設備','https://www.lamresearch.com/products/our-products/')]},
 {id:'semi-etch',name:'蝕刻／清洗設備',family:'semi',stage:0,model:'equipment',products:'電漿蝕刻 · 選擇性蝕刻 · 清洗',role:'蝕刻移除指定材料形成結構，清洗去除殘留與污染；兩者配合微影、沉積反覆進行。先進節點與高深寬比結構提高製程控制要求。',reps:[dcForeign('Lam Research','LRCX','US','蝕刻、光阻移除與清洗','https://www.lamresearch.com/products/our-processes/')]},
 {id:'semi-inspection',name:'製程量測／缺陷檢測',family:'semi',stage:0,model:'equipment',products:'量測 · 缺陷檢測 · 良率控制',role:'檢測與量測在多道製程中找出缺陷並提供調整依據，並非只在成品階段執行。它與電性測試分開，重點是製程穩定度和良率。',reps:[dcForeign('KLA','KLAC','US','半導體檢測、量測與資料分析','https://ir.kla.com/sec-filings/quarterly-reports/xbrl_doc_only/1421')]},
 {id:'asset-mining',name:'比特幣挖礦／算力生產',family:'digital-assets',stage:0,model:'server',products:'電力 · ASIC礦機 · 區塊獎勵',role:'以電力與礦機算力參與比特幣網路，收入受幣價、全網難度與獎勵影響。礦場可評估AI用途，但AI需要不同網路、可靠度與冷卻條件，不能直接視為已轉型營收。',reps:[dcForeign('MARA','MARA','US','比特幣挖礦與能源基礎設施','https://www.mara.com/'),dcForeign('Riot Platforms','RIOT','US','比特幣挖礦及資料中心基礎設施','https://www.riotplatforms.com/bitcoin-mining/')]},
 {id:'asset-stablecoin',name:'穩定幣發行／儲備',family:'digital-assets',stage:0,model:'cloud',products:'USDC · 法幣儲備 · 贖回',role:'穩定幣以法幣儲備支援發行與贖回，與價格浮動的比特幣不同。發行規模、儲備收益及分潤安排影響商業模式；不是一般銀行存款。',reps:[dcForeign('Circle','CRCL','US','USDC發行與儲備透明度','https://www.circle.com/transparency')]},
 {id:'asset-exchange',name:'加密交易／機構託管',family:'digital-assets',stage:2,model:'cloud',products:'交易執行 · 託管 · 融資',role:'平台提供交易、託管與機構服務，收入組合與幣價持有損益不同。比較交易活躍度時，也要核對託管資產、費率與服務收入。',reps:[dcForeign('Coinbase','COIN','US','Prime交易、託管及機構融資','https://www.coinbase.com/institutional/')]},
 {id:'asset-treasury',name:'企業比特幣財庫',family:'digital-assets',stage:3,model:'cloud',products:'持幣 · 融資 · 每股資產',role:'企業透過資本市場籌資並持有比特幣，股價也受負債、稀釋與資產溢折價影響。此類公司不是礦商，持幣市值也不等同營業收入。',reps:[dcForeign('Strategy','MSTR','US','比特幣財庫與資本市場融資','https://www.strategy.com/investor-relations?id=4529')]}
];
const packagingSource='https://3dfabric.tsmc.com/english/dedicatedFoundry/technology/3DFabric.htm';
expandedMapTopics.push(
 {id:'semi-soic',name:'SoIC／3D晶片堆疊',family:'semi',families:['ai','packaging'],parent:'dc-advanced-packaging',stage:3,model:'packaging',products:'晶片堆疊 · 高密度垂直互連',role:'SoIC以高密度垂直互連堆疊晶片，完成後可再搭配CoWoS等封裝。它是晶片堆疊技術，不等同HBM記憶體原廠；觀察重點是設計採用、良率與產能。',reps:[dcTaiwan('2330','SoIC三維晶片整合','https://3dfabric.tsmc.com/english/dedicatedFoundry/technology/SoIC.htm')]},
 {id:'semi-cowos',name:'CoWoS／2.5D異質整合',family:'semi',families:['ai','packaging'],parent:'dc-advanced-packaging',stage:3,model:'packaging',products:'邏輯晶片 · HBM · 封裝整合',role:'CoWoS透過中介層或重布線等結構整合邏輯晶片與記憶體；不同方案互連結構不同。HBM、載板與封裝能力是平行投入，並非同一產品。需求應核對加速器出貨及封裝產能。',reps:[dcTaiwan('2330','CoWoS先進封裝',packagingSource)]},
 {id:'semi-info',name:'InFO／整合扇出封裝',family:'semi',families:['packaging'],parent:'dc-advanced-packaging',stage:3,model:'packaging',products:'Fan-Out · 重布線 · 薄型封裝',role:'InFO以扇出重布線整合晶片，產品設計與CoWoS路徑不同。不能把所有扇出封裝營收當成AI封裝營收；需核對實際終端產品及採用方案。',reps:[dcTaiwan('2330','InFO整合扇出封裝',packagingSource)]},
 {id:'network-optical-dsp',name:'光通訊DSP／光模組訊號處理',family:'network',families:['ai'],parent:'optics',stage:1,model:'network',products:'PAM4 DSP · 光模組PHY',role:'光通訊DSP處理高速訊號補償與轉換，與雷射、光偵測器分工。LPO等線性光學架構可省去模組端DSP，因此光模組成長不代表每種架構的DSP用量同步增加。',reps:[dcForeign('Broadcom','AVGO','US','光通訊PHY與DSP','https://www.broadcom.com/products/ethernet-connectivity/phy-and-poe/optical')]},
 {id:'network-retimer',name:'電性Retimer／主動電纜',family:'network',families:['ai'],parent:'ref-interconnect',stage:2,model:'network',products:'Retimer · AEC · 電性互連',role:'Retimer重新整理高速電性訊號，AEC把主動晶片加入銅纜以改善連接距離與訊號品質。這是電性互連，與光模組及CPO分開觀察；價值量取決於速率、距離和架構選擇。',reps:[dcForeign('Broadcom','AVGO','US','乙太網路重定時器與AEC方案','https://www.broadcom.com/company/news/product-releases/63021')]}
);
industryFamilies.push(['digital-assets','數位資產／比特幣生態',[]]);
for(const def of expandedMapTopics){const reps=def.reps.filter(Boolean),taiwan=reps.filter(r=>r.country==='TW');chain.push({...def,reps,dcStage:def.stage,dcSector:true,foreignSector:!taiwan.length,taxonomyDetail:true,companies:reps.filter(r=>isListedSymbol(r.symbol)).map(r=>r.symbol+' '+r.name).join('|'),external:false,row:0,col:0,demand:'',risk:'',metrics:'',moat:'',detailCategory:def.family==='semi'?'半導體製程':def.family==='network'?'高速互連':'數位資產生態'});for(const family of new Set([def.family,...(def.families||[]),...(def.family==='digital-assets'?['finance']:[])]))industryFamilies.find(f=>f[0]===family)[2].push(def.id);if(def.families?.includes('ai'))dcMapIds.push(def.id)}
const advancedOverview=chain.find(g=>g.id==='dc-advanced-packaging');if(advancedOverview)advancedOverview.name='AI先進封裝／整合方案';
const digitalOption=document.createElement('option');digitalOption.value='digital-assets';digitalOption.textContent='數位資產／比特幣生態';document.querySelector('[data-industry-family]').append(digitalOption);
try{if(localStorage.getItem('atlas-industry-family-v1')==='digital-assets'){industryFamily='digital-assets';document.querySelector('[data-industry-family]').value=industryFamily}}catch{}
const expandedProductFlows=[
 ['foundry','semi-soic','晶粒製造後堆疊',packagingSource],
 ['foundry','semi-cowos','邏輯晶粒整合',packagingSource],
 ['foundry','semi-info','晶粒扇出封裝',packagingSource],
 ['semi-soic','semi-cowos','可搭配CoWoS整合','https://3dfabric.tsmc.com/english/dedicatedFoundry/technology/SoIC.htm'],
 ['dc-hbm','semi-cowos','高頻寬記憶體整合',packagingSource],
 ['network-optical-dsp','ref-optical-transceivers','含DSP的光模組架構','https://www.broadcom.com/products/ethernet-connectivity/phy-and-poe/optical'],
 ['network-retimer','ref-network-equipment','高速電性連接','https://www.broadcom.com/company/news/product-releases/63021'],
 ['semi-lithography','foundry','曝光圖形轉印','https://www.asml.com/en/technology/lithography-principles'],
 ['semi-deposition','foundry','形成製程薄膜','https://www.lamresearch.com/products/our-processes/'],
 ['semi-etch','foundry','圖形蝕刻與清洗','https://www.lamresearch.com/products/our-processes/'],
 ['semi-inspection','foundry','製程控制／良率回饋','https://ir.kla.com/sec-filings/quarterly-reports/xbrl_doc_only/1421'],
 ['asset-mining','asset-exchange','數位資產交易／融資服務','https://www.riotplatforms.com/riot-platforms-announces-100-million-credit-facility-with-coinbase/'],
 ['asset-stablecoin','asset-exchange','穩定幣交易與流通','https://www.circle.com/legal/usdc-terms'],
 ['asset-exchange','asset-treasury','企業交易／託管服務類別','https://www.coinbase.com/institutional/clients']
];
for(const e of expandedProductFlows)edges.push(e.slice(0,3));
const expandedEvidenceBase=productFlowEvidence;productFlowEvidence=function(a,b){return expandedProductFlows.find(e=>e[0]===a&&e[1]===b)?.[3]||expandedEvidenceBase(a,b)};
const expandedDetailBase=openSectorDetail;openSectorDetail=function(id){expandedDetailBase(id);const g=chain.find(g=>g.id===id);if(g?.detailCategory){const label=sectorDialog.querySelector('.sector-detail-header small');if(label)label.textContent=g.detailCategory+' · 產品環節'}};

const nanyaProductSource='https://www.npc.com.tw/j2npc/zhtw/prodcate/all';
const nanyaElectronicsSource='https://cclqc.npc.com.tw/ccl/zh_TW/Index.do';
const nanyaMapRoles=[
 {id:'nanya-chemicals',name:'化工原料',stage:0,products:'乙二醇等化工產品',source:nanyaProductSource},
 {id:'nanya-electronic-materials',name:'銅箔／玻纖布／環氧樹脂',stage:0,products:'銅箔、玻纖布與環氧樹脂',source:nanyaElectronicsSource},
 {id:'nanya-plastics',name:'塑膠加工',stage:1,products:'PVC膠布、工程塑膠與塑膠加工品',source:nanyaProductSource},
 {id:'nanya-polyester',name:'聚酯纖維與加工',stage:1,products:'聚酯纖維、絲與布',source:nanyaProductSource},
 {id:'ccl',name:'銅箔基板／CCL',products:'銅箔基板與半固化片',source:nanyaElectronicsSource}
];
const nanyaIdentity=officialStockIdentity.get('1303');
if(nanyaIdentity){
 const previousGroup=companyForSymbol(nanyaIdentity.yahoo||'1303.TW')?.groupId;
 if(previousGroup&&!primaryIndustryForSymbol.has('1303'))primaryIndustryForSymbol.set('1303',previousGroup);
 for(const role of nanyaMapRoles){
  let group=chain.find(g=>g.id===role.id);
  if(!group){
   group={id:role.id,name:role.name,dcStage:role.stage,dcSector:true,taxonomyDetail:true,
    row:0,col:0,products:role.products,role:role.products,source:role.source,
    demand:'',risk:'',metrics:'',moat:'',companies:''};
   chain.push(group);
  }
  if(!parseCompanies(group).some(co=>co.symbol==='1303')){
   group.companies=[group.companies,'1303 '+nanyaIdentity.name].filter(Boolean).join('|');
  }
 }
 const nanyaFamily='plastics-chemicals-materials';
 industryFamilies.push([nanyaFamily,'塑化、聚酯與電子材料',[...nanyaMapRoles.map(role=>role.id),'pcb']]);
 for(const family of ['electronics','packaging']){
  industryFamilies.find(f=>f[0]===family)[2].push('nanya-electronic-materials');
 }
 const familySelect=document.querySelector('[data-industry-family]');
 const option=new Option('塑化、聚酯與電子材料',nanyaFamily);
 familySelect.add(option);
 try{
  if(localStorage.getItem('atlas-industry-family-v1')===nanyaFamily){
   industryFamily=nanyaFamily;
   familySelect.value=nanyaFamily;
  }
 }catch{}
 const nanyaFlows=[
  ['nanya-chemicals','nanya-polyester','乙二醇用於聚酯生產','https://www.npc.com.tw/npcfile/public/download/csr/2018_CSR_1.pdf#page=40'],
  ['nanya-electronic-materials','ccl','銅箔、玻纖布與環氧樹脂用於銅箔基板',nanyaElectronicsSource],
  ['ccl','pcb','銅箔基板用於PCB製造',nanyaElectronicsSource]
 ];
 for(const flow of nanyaFlows){
  if(!edges.some(edge=>edge[0]===flow[0]&&edge[1]===flow[1]))edges.push(flow.slice(0,3));
 }
 const baseFlowEvidence=productFlowEvidence;
 productFlowEvidence=function(from,to){
  return baseFlowEvidence(from,to)||nanyaFlows.find(flow=>flow[0]===from&&flow[1]===to)?.[3];
 };
 const baseCompanyRole=sectorCompanyRole;
 sectorCompanyRole=function(group,company){
  const role=company.symbol==='1303'&&nanyaMapRoles.find(item=>item.id===group.id);
  return role?role.products:baseCompanyRole(group,company);
 };
 const baseSectorDetail=openSectorDetail;
 openSectorDetail=function(id){
  baseSectorDetail(id);
  const current=nanyaMapRoles.find(role=>role.id===id);
  if(!current)return;
  const section=document.createElement('section');
  section.className='verified-enterprise-relations';
  const links=nanyaMapRoles.filter(role=>role.id!==id).map(role=>
   `<button class="sector-detail-link" data-sector-detail="${esc(role.id)}">${esc(role.name)} ↗</button>`).join('');
  section.innerHTML=`<h3>${esc(nanyaIdentity.name)} 1303 的其他產業環節</h3><div>${links}</div><a href="${esc(current.source)}" target="_blank" rel="noopener">公司產品資料 ↗</a>`;
  sectorDialog.querySelector('.sector-detail-header')?.after(section);
 };
}

const tpexPcbSource='https://ic.tpex.org.tw/introduce.php?ic=L000';
const tpexPcbStages=[
 {id:'tpex-pcb-glass',name:'PCB用玻纖紗／玻纖布',products:'用於基板補強與絕緣的玻纖材料',symbols:['1303','1802','1815','3388','5340','5475']},
 {id:'tpex-pcb-epoxy',name:'PCB用環氧樹脂',products:'用於基板含浸與黏合的環氧樹脂',symbols:['1303','1717','4764']},
 {id:'tpex-pcb-copper',name:'PCB用銅箔',products:'用於基板導電層的銅箔',symbols:['1303','4989','3388','8358']},
 {id:'ccl',symbols:['1303','1717','2383','6213','6274','8039']},
 {id:'pcb-board',symbols:['2313','2368','3037','3044','4958']}
];
const tpexPcbCompanies=new Map();
for(const stage of tpexPcbStages){
 let group=chain.find(item=>item.id===stage.id);
 if(!group&&!stage.name)continue;
 if(!group){
  group={...chain.find(item=>item.id==='boardmat'),id:stage.id,name:stage.name,
   products:stage.products,role:stage.products,companies:'',source:tpexPcbSource,
   row:0,col:0,dcStage:0,taxonomyDetail:true,detailCategory:'PCB上游材料'};
  chain.push(group);
 }
 const members=stage.symbols.map(symbol=>officialStockIdentity.get(symbol)).filter(Boolean);
 for(const company of members){
  if(!primaryIndustryForSymbol.has(company.symbol)){
   const home=companyForSymbol(company.yahoo||company.symbol+'.TW')?.groupId;
   if(home)primaryIndustryForSymbol.set(company.symbol,home);
  }
 }
 const existing=new Set(parseCompanies(group).map(company=>company.symbol));
 group.companies=[group.companies,...members.filter(company=>!existing.has(company.symbol))
  .map(company=>company.symbol+' '+company.name)].filter(Boolean).join('|');
 tpexPcbCompanies.set(group.id,new Set(members.map(company=>company.symbol)));
}
const tpexPcbFamily='pcb-value-chain';
const tpexPcbIds=tpexPcbStages.map(stage=>stage.id).filter(id=>tpexPcbCompanies.has(id));
industryFamilies.push([tpexPcbFamily,'PCB 產業鏈（櫃買中心）',tpexPcbIds]);
const tpexPcbSelect=document.querySelector('[data-industry-family]');
tpexPcbSelect.add(new Option('PCB 產業鏈（櫃買中心）',tpexPcbFamily));
try{
 if(localStorage.getItem('atlas-industry-family-v1')===tpexPcbFamily){
  industryFamily=tpexPcbFamily;
  tpexPcbSelect.value=tpexPcbFamily;
 }
}catch{}
const tpexPcbFlows=[
 ['tpex-pcb-glass','ccl','玻纖補強層'],
 ['tpex-pcb-epoxy','ccl','樹脂含浸與黏合'],
 ['tpex-pcb-copper','ccl','導電層'],
 ['ccl','pcb-board','基板壓合後加工成電路板']
];
for(const [from,to,label] of tpexPcbFlows){
 if(tpexPcbCompanies.has(from)&&tpexPcbCompanies.has(to)&&
  !edges.some(([a,b])=>a===from&&b===to))edges.push([from,to,label]);
}
const tpexPcbEvidenceBase=productFlowEvidence;
productFlowEvidence=function(from,to){
 return tpexPcbFlows.some(([a,b])=>a===from&&b===to)?tpexPcbSource:tpexPcbEvidenceBase(from,to);
};
const tpexPcbDetailBase=openSectorDetail;
openSectorDetail=function(id){
 tpexPcbDetailBase(id);
 if(!tpexPcbCompanies.has(id))return;
 const link=document.createElement('a');
 link.href=tpexPcbSource;
 link.target='_blank';
 link.rel='noopener';
 link.textContent='櫃買中心 PCB 產業鏈資料 ↗';
 sectorDialog.querySelector('.sector-detail-header')?.after(link);
};


// Both data sources share the map camera, gesture handlers and detail dialog.
(() => {
  const families = [["D000","半導體"],["C100","製藥"],["C200","醫療器材"],["C300","食品生技"],["C400","再生醫療"],["A300","電動車輛產業"],["A200","LED照明產業"],["A100","太陽能產業"],["AB10","汽電共生"],["AB20","風力發電"],["E000","能源元件"],["AD10","智慧電網"],["5100","區塊鏈"],["5200","金融科技"],["5300","人工智慧"],["5400","雲端運算"],["5500","資通訊安全"],["5600","大數據"],["5700","體驗科技"],["5800","運動科技"],["4100","太空衛星科技"],["6000","自動化"],["B000","休閒娛樂"],["L000","印刷電路板"],["R300","電子商務"],["J000","被動元件"],["I000","通信網路"],["K000","連接器"],["F000","電腦及週邊設備"],["G000","平面顯示器"],["H000","觸控面板"],["1000","水泥"],["M000","食品"],["N000","石化及塑橡膠"],["O000","紡織"],["P000","電機機械"],["2000","造紙"],["Q000","鋼鐵"],["3000","汽車"],["R000","軟體服務"],["S000","建材營造"],["T000","交通運輸及航運"],["U000","金融"],["V000","貿易百貨"],["W000","油電燃氣"],["Y000","文化創意業"],["X000","其他"]];
  const menu = document.querySelector('[data-industry-family]');
  const viewport = document.getElementById('viewport');
  if (!menu || !viewport) return;
  const bar = menu.closest('.industry-family-controls');
  const workspace = viewport.closest('.workspace');
  const mobileMap = matchMedia('(max-width:600px), (min-width:601px) and (max-width:1100px) and (orientation:portrait) and (pointer:coarse)');
  const prefix = 'value-chain:';
  const group = document.createElement('optgroup');
  group.label = '櫃買中心產業價值鏈';
  group.append(new Option('全部產業鏈', prefix));
  for (const [id,name] of families) group.append(new Option(name, prefix+id));
  /* 2026-12-10：產業地圖只保留一套產業領域；櫃買產業鏈改從板塊細節進入 */
  const topicMenuValue=prefix+'topics';
  const topicGroup=document.createElement('optgroup');
  topicGroup.label='參考站題材';
  topicGroup.append(new Option('AI 智慧產業地圖題材',topicMenuValue));
  /* 2026-12-10：產業地圖只保留一套產業領域；櫃買產業鏈改從板塊細節進入 */
  const launcher = document.createElement('a');
  let lastNetwork=industryFamily;
  const networkUrl=id=>'#value-chain?network='+encodeURIComponent(id);
  const entryUrl=()=>networkUrl(lastNetwork)+(lastNetwork==='ai'?'&focus=dc-advanced-packaging':'');
  launcher.href = entryUrl();
  launcher.className = 'vc-launch';
  launcher.textContent = '產業關係圖';
  bar.prepend(launcher);
  const container = document.createElement('section');
  container.className = 'vc-controls';
  container.setAttribute('aria-label','產業鏈與題材地圖');
  container.hidden = true;
  viewport.before(container);
  const side=document.createElement('aside'), bubble=document.createElement('div');
  side.className='vc-inspector';side.setAttribute('aria-label','所選產業或公司的資料');side.hidden=true;
  bubble.className='map-focus-selection vc-focus-selection';bubble.hidden=true;
  bubble.innerHTML='<strong></strong><button type="button" data-vc-detail>查看細節</button>';
  bubble.addEventListener('pointerdown',event=>event.stopPropagation());
  viewport.append(bubble);
  const map=document.getElementById('map'), panel=document.getElementById('panel');
  const rail=document.createElement('div');
  rail.className='vc-network-scroll';rail.tabIndex=0;
  rail.setAttribute('role','region');rail.setAttribute('aria-label','左右捲動產業關係圖');
  rail.append(document.createElement('div'));viewport.after(rail);
  const placeSide=()=>{if (mobileMap.matches) rail.after(side);else panel.after(side);};
  placeSide();
  let ready, view, activeView=false, styles, camera, frameId=0, zoomChoice, networkZoom;
  let syncedScroll=0;
  const isRoute = () => /^#value-chain(?:\?|$)/.test(location.hash);
  const params = () => new URLSearchParams(location.hash.split('?')[1]);
  const loadModule=()=>import('/value-chain-view.js?v=20261210fix2');
  const networkShown=()=>activeView && map.classList.contains('vc-industry-network');
  const networkOrigin=()=>map.offsetLeft+(1-mapZoom)*map.offsetWidth/2;
  const baseTransform=applyMapTransform;
  applyMapTransform=function(...args) {
    const result=baseTransform(...args);
    if (networkShown()) {
      map.style.transform='translate('+mapPanX+'px,'+mapPanY+'px) scale('+mapZoom+')';
      const span=Math.ceil(map.offsetWidth*mapZoom);
      if (rail.firstChild.style.width!==span+'px') rail.firstChild.style.width=span+'px';
      const target=Math.min(Math.max(0,span-rail.clientWidth),Math.max(0,-mapPanX-networkOrigin()));
      if (Math.abs(rail.scrollLeft-target)>1) rail.scrollLeft=target;
      syncedScroll=rail.scrollLeft;
      map.style.setProperty('--vc-band-offset',Math.round(target/mapZoom)+'px');
    }
    return result;
  };
  rail.addEventListener('scroll',()=>{
    if (!networkShown()||Math.abs(rail.scrollLeft-syncedScroll)<1) return;
    mapPanX=-rail.scrollLeft-networkOrigin();applyMapTransform();
  });
  const renderStock=renderCompany;
  renderCompany=function(co,...args) {
    const result=renderStock.call(this,co,...args);
    const locationBox=panel.querySelector('.industry-location');
    if (!locationBox || co.market!=='TW' || !officialStockIdentity.has(co.symbol)) return result;
    const note=locationBox.querySelector('small');
    if (!note || note.querySelector('[data-vc-company-map]')?.dataset.vcCompanyMap===co.symbol) return result;
    locationBox.querySelector('[data-vc-memberships]')?.remove();
    const link=document.createElement('a');
    link.href='#value-chain?company='+encodeURIComponent(co.symbol);
    link.dataset.vcCompanyMap=co.symbol;link.textContent='查看'+co.name+'的產業地圖';
    note.replaceChildren(link);
    loadModule().then(module=>module.companyMapSummary(co.symbol,officialStockIdentity,referenceIndustryTopics)).then(({names,count})=>{
      if (!link.isConnected) return;
      if (!count) {link.textContent='本次地圖未列 · 查看名單比對';link.href='#value-chain?coverage=site';return;}
      const membership=document.createElement('span');
      membership.dataset.vcMemberships=co.symbol;
      membership.textContent=names.join('、');locationBox.querySelector('b').after(membership);
      const primary=membership.nextElementSibling;
      if (primary?.tagName==='SPAN' && co.groupId.startsWith('official-')) {
        const home=chain.find(g=>g.id===co.groupId);
        if (home) primary.textContent='站內主分類 · '+home.name;
      }
      link.textContent='查看 '+names.length+' 條產業鏈、'+count+' 個位置';
    }).catch(()=>{ /* The map link remains usable on a later attempt. */ });
    return result;
  };
  panel.addEventListener('click',event=>{
    const a=event.target.closest('[data-vc-company-map]');
    if (a && a.hash===location.hash && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
      event.preventDefault();follow();
    }
  });
  function goMap() {
    const nav = [...document.querySelectorAll('[data-desktop-destination="map"],[data-mobile-destination="map"]')].find(button=>button.getClientRects().length && button.tagName==='BUTTON');
    if (nav && nav.getAttribute('aria-pressed')!=='true') nav.click();
  }
  function showQuote(symbol) {
    const entry = officialStockIdentity.get(symbol);
    const co = entry && companyForSymbol(entry.yahoo);
    if (!co) return;
    document.body.classList.add('vc-show-quote');
    if (mapFocus) toggleMapFocus(false);
    active = co.groupId; selectedCompany = co.yahoo; momentumSourceSymbol = co.yahoo;
    if (mobileMap.matches)
      setMobileDestination('industry',{restore:false});
    renderAll();
  }
  function showSide() {document.body.classList.remove('vc-show-quote');}
  function sizeNetworkViewport() {
    if (!networkShown() || mapFocus) return;
    const buttons=document.querySelectorAll('button[data-desktop-destination="map"],button[data-mobile-destination="map"]');
    const bottom=[...buttons].map(button=>button.getBoundingClientRect())
      .filter(rect=>rect.height && rect.top>innerHeight/2).reduce((limit,rect)=>Math.min(limit,rect.top),innerHeight);
    const top=Math.max(0,viewport.getBoundingClientRect().top);
    viewport.style.setProperty('--vc-network-window',Math.round(Math.max(270,Math.min(740,bottom-top-19)))+'px');
  }
  function frame(element,reset) {
    cancelAnimationFrame(frameId);
    frameId=requestAnimationFrame(()=>{
      if (!activeView || !viewport.clientWidth) return;
      sizeNetworkViewport();view?.layout();
      if (reset) {
        const width=map.offsetWidth;
        // The price map can be wider than this graph. Start resize tracking at
        // the new width so its first observer callback cannot move the camera.
        lastVisibleMapGeometry={width:viewport.clientWidth,height:viewport.clientHeight,mapWidth:map.clientWidth};
        if (networkShown()) {
          const toolsHeight=viewport.querySelector('.map-tools').offsetHeight;
          mapZoom=networkZoom??Math.min(1,Math.max(.78,(viewport.clientHeight-toolsHeight-7)/Math.max(1,map.offsetHeight)));
          mapPanX=-networkOrigin();mapPanY=0;
        } else {
          mapZoom=zoomChoice??preferredMapZoom??Math.max(.12,Math.min(1,(viewport.clientWidth-14)/width));
          mapPanX=Math.min(0,(viewport.clientWidth-width)/2);mapPanY=0;
        }
        applyMapTransform();
      }
      if (!element?.isConnected) return;
      const rect=element.getBoundingClientRect(),v=viewport.getBoundingClientRect();
      const top=Math.max(v.top+8,viewport.querySelector('.map-tools').getBoundingClientRect().bottom+6);
      const bottom=v.bottom-12;
      if (rect.right>v.right || rect.left<v.left) mapPanX+=(v.left+v.right-rect.left-rect.right)/2;
      if (rect.top<top || rect.bottom>bottom) mapPanY+=(top+bottom-rect.top-rect.bottom)/2;
      applyMapTransform();
    });
  }
  // Zoom gestures on source maps do not overwrite a saved camera on the price map.
  const rememberNativeZoom=rememberMapZoom;
  rememberMapZoom=function(...args){if(networkShown()){networkZoom=mapZoom;return;}if(activeView){zoomChoice=mapZoom;return;}return rememberNativeZoom(...args);};
  new ResizeObserver(()=>{if(activeView && view) view.layout();}).observe(viewport);
  window.addEventListener('resize',()=>{if(networkShown()) frame(map.querySelector('.vc-network-node.selected'),true);});
  function closeView() {
    if (!activeView) return;
    activeView=false;cancelAnimationFrame(frameId);view?.clear();side.hidden=true;container.hidden=true;
    workspace.classList.remove('vc-showing');document.body.classList.remove('vc-map-active','vc-show-quote');
    launcher.textContent='產業關係圖';
    launcher.href=entryUrl();menu.value=industryFamily;
    if (camera) {mapZoom=camera.zoom;mapPanX=camera.x;mapPanY=camera.y;camera=null;lastVisibleMapGeometry=null;applyMapTransform();}
    requestAnimationFrame(()=>{if (!activeView && viewport.clientWidth && typeof ensureMapSurface==='function') ensureMapSurface();});
  }
  async function follow() {
    if (!isRoute()) {closeView();return;}
    if (!activeView) camera={zoom:mapZoom,x:mapPanX,y:mapPanY};
    goMap();
    const route = params(), id = route.get('chain'), network=route.get('network');
    if(network) lastNetwork=industryFamilies.some(([key])=>key===network)?network:'ai';
    menu.value=network?lastNetwork:route.get('topics')==='ai'||id?.startsWith('ai-')?topicMenuValue:prefix+(families.some(([key])=>key===id)?id:'');
    activeView=true;container.hidden=false;workspace.classList.add('vc-showing');
    launcher.textContent='強度地圖';launcher.href='#strength-map';
    if (!styles) {
      styles=new Promise((resolve,reject)=>{
        const sheet=document.createElement('link');sheet.rel='stylesheet';sheet.href='/value-chain-map.css?v=20261208net2';
        sheet.onload=resolve;sheet.onerror=()=>{sheet.remove();styles=undefined;reject(Error('map stylesheet'));};document.head.append(sheet);
      });
    }
    if (!ready) {
      container.textContent='正在載入產業地圖…';
      ready=Promise.all([styles,loadModule()]).then(([,module])=>
        module.createValueChainView(container,officialStockIdentity,{map,viewport,side,bubble,dialog:sectorDialog,showQuote,showSide,frame,
          networks:{families:industryFamilies,groups:chain,aiIds:dcMapIds,edges,members:parseCompanies,evidence:productFlowEvidence,markets:dcCountryNames}},referenceIndustryTopics));
    }
    try {
      view=await ready;
      if (!activeView || !isRoute()) return;
      document.body.classList.add('vc-map-active');side.hidden=false;
      view.render(params());
    } catch {
      ready=undefined;
      if (!activeView) return;
      container.textContent='產業資料暫時無法載入。';
      const retry=document.createElement('button');retry.type='button';retry.textContent='重新載入';
      retry.onclick=follow;container.append(retry);
    }
  }
  menu.addEventListener('change',event=>{
    if (menu.value.startsWith(prefix)) {
      event.stopPropagation();
      const id=menu.value.slice(prefix.length);
      const next=id==='topics'?'#value-chain?topics=ai':'#value-chain'+(id?'?chain='+encodeURIComponent(id):'');
      if (location.hash===next) follow(); else location.hash=next;
    } else if (activeView && industryFamilies.some(([key])=>key===menu.value)) {
      event.stopPropagation();const next=networkUrl(menu.value);
      if (next===location.hash) follow();else location.hash=next;
    }
  });
  document.addEventListener('click',event=>{
    if (!activeView && !isRoute() &&
        event.target.closest('button[data-desktop-destination="map"],button[data-mobile-destination="map"]')) location.hash=entryUrl();
  });
  window.addEventListener('hashchange',follow);
  mobileMap.addEventListener('change', event => {
    placeSide();
    const previous = event.matches ? document.body.dataset.desktopDestination : document.body.dataset.mobileDestination;
    if (activeView && isRoute() && previous === 'map') requestAnimationFrame(() => {
      if (activeView && isRoute()) goMap();
    });
  });
  function start() {
    if (isRoute()) {follow();return;}
    const destination=mobileMap.matches?document.body.dataset.mobileDestination:document.body.dataset.desktopDestination;
    if (!location.hash && destination==='map') location.hash=entryUrl();
  }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
})();
