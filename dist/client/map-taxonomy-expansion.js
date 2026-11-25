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
