// The legacy map already ships referenceIndustryTopics. Adapt that public
// snapshot in memory so both maps use the same topic/company assignments.
const officialParents = {
  'analog-power':'D000', 'cdmo-api':'C100', regenerative:'C400', 'generic-drugs':'C100',
  ivd:'C200', solar:'A100', wind:'AB20', charging:'A300', epc:'S000', 'it-si':'R000',
  saas:'5400', cybersecurity:'5500', ecommerce:'R300', banking:'U000', steel:'Q000',
  cnc:'P000', defense:'P000', 'container-shipping':'T000', 'bulk-shipping':'T000',
  asic:'D000', 'hpc-ic':'D000', 'silicon-wafer':'D000', substrate:'L000', testing:'D000',
  interconnect:'K000', 'optical-transceivers':'I000', 'silicon-photonics':'I000',
  'network-equipment':'I000', water:'S000'
};
const families = {
  semi:'半導體', health:'生技醫療', energy:'能源電力', software:'軟體與雲端',
  consumer:'消費與通路', finance:'金融', industrial:'工業與運輸', network:'網路通訊',
  electronics:'電子零組件', ai:'AI 資料中心', packaging:'封裝與電路板',
  materials:'材料與化工', auto:'車輛與自動化', special:'特殊晶片', memory:'記憶體與儲存'
};
// Only these product relationships have an assigned direction. Parallel
// services, market segments and vessel types remain separate classifications.
const productPaths = {
  solar:[
    ['導電漿／網版／材料','太陽能電池','太陽能模組','開發與統包工程','電廠營運／售電']
  ],
  wind:[
    ['風機零組件','海事工程／安裝','風場統包／維運'],
    ['海纜／電纜','海事工程／安裝'],['電氣設備／變電站','風場統包／維運']
  ],
  cnc:[
    ['主軸／精密鑄件','車床／車削中心'],['主軸／精密鑄件','加工中心／龍門機'],
    ['主軸／精密鑄件','五軸／特種加工']
  ],
  steel:[['電爐煉鋼','碳鋼板捲／製管','鋼構工程']],
  asic:[['介面／CPU IP','客製 ASIC 設計','AI ASIC／封裝整合']],
  'optical-transceivers':[
    ['雷射／光檢測晶粒','光學次系統 OSA','光收發模組整合'],
    ['光源／KGD 元件','光學次系統 OSA'],['光學被動／連接器','光收發模組整合']
  ],
  'silicon-photonics':[
    ['外部光源／雷射引擎','CPO／異質整合','CPO 交換器系統'],
    ['光纖陣列 FAU','CPO／異質整合']
  ],
  'network-equipment':[
    ['光收發／光元件','資料中心交換器'],['射頻前端／功率放大器','WiFi／5G／寬頻設備']
  ],
  'container-shipping':[
    ['貨櫃製造／租賃','貨櫃船隊','港口／碼頭','內陸運輸／倉儲']
  ]
};
const stageLabels = {
  solar:[['上游 · 材料',['導電漿／網版／材料']],['中游 · 電池與模組',['太陽能電池','太陽能模組']],['下游 · 建置與營運',['開發與統包工程','電廠營運／售電']]],
  wind:[['上游 · 工程設備',['風機零組件','海纜／電纜','電氣設備／變電站']],['中游 · 建置維運',['海事工程／安裝','風場統包／維運']],['下游 · 營運交易',['風場投資／綠電交易']]],
  cnc:[['零組件',['主軸／精密鑄件']],['工具機',['車床／車削中心','加工中心／龍門機','五軸／特種加工']],['服務',['智慧化／AMaaS']]],
  steel:[['冶煉',['電爐煉鋼']],['鋼材與加工',['碳鋼板捲／製管','不鏽鋼／特殊合金','廠務／通路加工']],['應用',['鋼構工程','機櫃／基建材料']]],
  asic:[['上游 · 矽智財',['介面／CPU IP']],['中游 · 設計',['客製 ASIC 設計']],['下游 · 整合',['AI ASIC／封裝整合']]],
  'optical-transceivers':[['晶粒與元件',['雷射／光檢測晶粒','光源／KGD 元件','光學被動／連接器']],['次系統與模組',['光學次系統 OSA','光收發模組整合']],['封裝與測試',['CPO／先進封裝','封測／系統測試']]],
  'silicon-photonics':[['光源與互連',['外部光源／雷射引擎','高密度光纖／被動元件','光纖陣列 FAU']],['整合與驗證',['CPO／異質整合','矽光子測試']],['系統應用',['CPO 交換器系統','AI 運算整合']]],
  'network-equipment':[['元件',['光收發／光元件','射頻前端／功率放大器']],['設備',['資料中心交換器','WiFi／5G／寬頻設備','衛星地面接收']],['通路',['品牌／通路零售']]],
  'container-shipping':[['運輸設備',['貨櫃製造／租賃']],['船隊與承攬',['貨櫃船隊','貨運承攬']],['碼頭與內陸配送',['港口／碼頭','內陸運輸／倉儲']]]
};

const nanYaTopic = 'https://aistockmap.com/c/1303/';
const deltaTopic = 'https://aistockmap.com/c/2308/';
const npc = ['南亞電子材料','https://www.npc.com.tw/j2npc/zhtw/prodcate/Electronic%20Material'];
const plastic = ['南亞塑膠製品','https://www.npc.com.tw/j2npc/zhtw/prodcate/Plastic%20Products'];
const chemical = ['南亞化學品','https://www.npc.com.tw/j2npc/zhtw/prodcate/Chemicals'];
const fulin = ['證交所 · 富林-KY 主要業務','https://www.twse.com.tw/pdf/ch/1341_ch.pdf'];
const fabric = ['富喬玻璃纖維布','https://www.ffg.com.tw/product2.asp'];
const yarn = ['富喬玻璃纖維紗','https://www.ffg.com.tw/product1.asp'];
const nittobo = 'f-e03a2b75b2f9'; // Existing company ID in the official market snapshot.
const yarnDeal = ['南亞與日東紡合作公告','https://www.npc.com.tw/npcfile/public/news/pic/F20251128153002595.PDF'];
const deltaPower = ['台達伺服器電源','https://www.deltaww.com/zh-TW/products/Server-Power'];
const deltaCooling = ['台達電源及散熱產品','https://www.deltaww.com/zh-TW/company/our-businesses/power-electronics'];
const deltaFacilities = ['台達資料中心產品','https://www.deltaww.com/zh-TW/products/data-center'];
const doubleCooling = ['雙鴻液冷產品報告','https://www.auras.com.tw/CMSFS/InformationCenters/English/9bf31a36-972d-4ae0-b778-5ce3df1ca527.pdf#page=52'];
const liteon = ['光寶機櫃供電產品','https://www.liteon.com/en/news/press-center/content/liteon-ocp-2026'];
const backup = ['光寶機櫃電池備援','https://www.liteon.com/en/news/press-center/content/power-continuity-rack-bbu-ai-data-center'];
const simplo = ['新普資料中心 BBU','https://www.simplo.com.tw/article_d.php?cid=84&id=696&lang=tw&tb=2'];
const energy = ['台達儲能方案','https://www.deltaww.com/zh-TW/products/energy-storage-systems'];
const factory = ['台達工業自動化產品','https://www.deltaww.com/zh-TW/products/Industrial-Automation'];

const stage = (name,roles) => ({name,roles});
const role = (id,name,members,evidence=[],official) => ({id,name,members,evidence,official});
const fromOfficial = (id,name,official,extra=[],evidence=[]) => role(id,name,extra,evidence,official);
const step = (from,to) => [[from],[to]];
const topic = (id,name,family,parent,reference,stages,connections) =>
  ({id,name,family,parent,reference,stages,connections,checked:'2026-12-07'});

const productTopics = [
  topic('glass-fabric','電子級玻纖布與銅箔基板','electronics','L000',nanYaTopic,[
    stage('上游 · 紗與材料',[
      role('yarn','電子級玻璃纖維紗',['1815'],[yarn]),
      role('ner','低介電玻璃原紗（NER）',[nittobo],[yarnDeal]),
      fromOfficial('resin','環氧樹脂',['L000','L200'],[],[npc]),
      fromOfficial('foil','銅箔',['L000','L400'],[],[npc])
    ]),
    stage('中游 · 織布與基板',[
      role('cloth','電子級玻璃纖維布',['1303','1815'],[npc,fabric]),
      role('weaving','特殊玻纖布織造合作',['1303'],[yarnDeal]),
      fromOfficial('ccl','銅箔基板（CCL）',['L000','L630'],[],[npc,['台燿產品','https://www.tuc.com.tw/zh-tw/about']])
    ]),
    stage('下游 · 電路板',[fromOfficial('pcb','硬板、軟板及 IC 載板製造',['L000','L610'])])
  ],[step('yarn','cloth'),step('ner','weaving'),[['cloth','resin','foil'],['ccl']],step('weaving','ccl'),step('ccl','pcb')]),
  topic('liquid-cooling','液冷散熱','ai','F000',deltaTopic,[
    stage('晶片端吸熱',[role('plate','液冷冷板',['2308','3324'],[deltaCooling,doubleCooling])]),
    stage('機櫃冷卻迴路',[role('cdu','冷卻液分配裝置（CDU）',['2308','3324'],[deltaCooling,doubleCooling])]),
    stage('機房側排熱',[role('heat','熱交換與機房排熱',['2308'],[deltaCooling,deltaFacilities])])
  ],[step('plate','cdu'),step('cdu','heat')]),
  topic('server-power','伺服器電源供應器','ai','F000',deltaTopic,[
    stage('功率轉換',[role('psu','伺服器電源供應器（PSU）',['2308','2301'],[deltaPower,liteon])]),
    stage('機櫃供電',[role('shelf','電源層架與供電機櫃',['2308','2301'],[deltaFacilities,liteon])]),
    stage('系統應用',[fromOfficial('server','伺服器系統',['F000','FM00'])])
  ],[step('psu','shelf'),step('shelf','server')]),
  topic('backup-battery','機櫃備援電池（BBU）','ai','E000',deltaTopic,[
    stage('電池模組',[role('module','資料中心備援電池模組',['6121','2301'],[simplo,backup])]),
    stage('供電整合',[role('rack','機櫃備援供電整合',['2308','2301'],[deltaFacilities,backup])]),
    stage('應用',[role('load','機櫃斷電時短暫供電',undefined,[backup])])
  ],[step('module','rack'),step('rack','load')]),
  topic('energy-storage','定置型儲能系統','energy','AD10',deltaTopic,[
    stage('設備與控制',[role('pcs','儲能變流器（PCS）',['2308'],[energy]),
      role('ems','能源管理系統（EMS）',['2308'],[['台達能源管理系統','https://www.deltaww.com/zh-TW/products/DeltaGrid']])]),
    stage('系統整合',[role('bess','電池儲能系統（BESS）',['2308'],[energy])]),
    stage('應用',[role('site','工商業與充電站電力調度',undefined,[energy])])
  ],[[['pcs','ems'],['bess']],step('bess','site')]),
  topic('factory-automation','工廠自動化','auto','6000',deltaTopic,[
    stage('上游 · 感測與控制',[fromOfficial('sensor','感測器',['6000','6110']),
      fromOfficial('controller','工業控制器',['6000','6120'],['2308'],[factory]),
      role('drive','變頻驅動與伺服系統',['2308'],[factory])]),
    stage('中游 · 機台',[fromOfficial('machine','自動化機台',['6000','6400'])]),
    stage('下游 · 整合',[fromOfficial('system','自動化系統整合',['6000','6700'])])
  ],[[['sensor','controller','drive'],['machine']],step('machine','system')]),
  topic('server-cpu','CPU 處理器與伺服器系統','ai','F000',deltaTopic,[
    stage('處理器及支援元件',[fromOfficial('cpu','中央處理器',['F000','F100']),
      role('power','伺服器供電與散熱支援',['2308'],[deltaPower,deltaCooling])]),
    stage('系統整合',[fromOfficial('server','伺服器整機',['F000','FM00'])])
  ],[[['cpu','power'],['server']]]),
  topic('petrochemical-products','石化原料與塑膠加工','materials','N000',nanYaTopic,[
    stage('上游 · 化工原料',[role('eg','乙二醇（EG）',['1303'],[chemical]),
      role('bpa','雙酚 A（BPA）',['1303'],[chemical]),
      role('pvc','PVC 配混膠粒',['1303'],[plastic])]),
    stage('中下游 · 材料與製品',[fromOfficial('epoxy','環氧樹脂',['L000','L200'],[],[npc]),
      role('film','PVC 膠膜及膠布',['1303','1341'],[plastic,fulin]),
      role('leather','PVC 人造皮革',['1341'],[fulin]),
      role('pu','PU 合成皮革',['1303','1341'],[plastic,fulin]),
      role('polyester','聚酯材料',['1303'],[['南亞產品總覽','https://www.npc.com.tw/j2npc/zhtw/prodcate/all']])])
  ],[step('eg','polyester'),step('bpa','epoxy'),step('pvc','film')])
];

export const disclosedSupply = {
  chain:'ai-glass-fabric', from:nittobo, to:'1303', date:'2025-11-28',
  product:'第二代低介電玻璃原紗（NER）', source:yarnDeal[1]
};

function archiveTopic([id,name,family,reference,segments]) {
  const roles = segments.map(([name,symbols])=>role(name,name,symbols.split(/\s+/)));
  const known = new Set(roles.map(r=>r.id));
  const remaining = new Map(roles.map(r=>[r.id,r]));
  const stages=[];
  for (const [title,labels] of stageLabels[id]||[]) {
    const members=labels.map(label=>remaining.get(label)).filter(Boolean);
    for (const member of members) remaining.delete(member.id);
    if (members.length) stages.push(stage(title,members));
  }
  if (remaining.size) stages.push(stage('產品與服務',[...remaining.values()]));
  const links = [];
  for (const path of productPaths[id] || []) {
    for (let i=1;i<path.length;i++) {
      if (known.has(path[i-1]) && known.has(path[i])) links.push(step(path[i-1],path[i]));
    }
  }
  let href='';
  try { const source=new URL(reference); for (const key of ['from','view','network','focus']) source.searchParams.delete(key); href=source.href; } catch {}
  return {id,name,family,parent:officialParents[id],reference:href,checked:(globalThis.referenceTopicChecked||{})[id]||'2026-10-07',stages,connections:links};
}

export function makeReferenceChains(rows,officialChains,companies,directory) {
  const official = new Map(officialChains.map(c=>[c.id,c]));
  function normalizeRole(r) {
    let ids = r.members;
    const evidence = [...(r.evidence || [])];
    if (r.official) {
      const [cid,rid] = r.official;
      const base = official.get(cid)?.stages.flatMap(s=>s.roles).find(x=>x.id===rid);
      if (base) {
        ids = [...(ids||[]),...(base.children ? base.children.flatMap(x=>x.members) : base.members||[])];
        evidence.push(['櫃買中心 · '+base.name,'https://ic.tpex.org.tw/introduce.php?ic='+cid]);
      }
    }
    const result={id:r.id,name:r.name,evidence};
    if (ids) result.members=[...new Set(ids)].filter(id=>{
      if (Object.hasOwn(companies,id)) return true;
      const co=directory.get(id);
      if (!co) return false;
      companies[id]=[co.name,co.exchange==='TWSE'?'站內上市公司':'站內上櫃公司'];
      return true;
    });
    return result;
  }
  return [...productTopics,...rows.map(archiveTopic)].map(t=>({
    id:'ai-'+t.id,name:t.name,topic:true,family:families[t.family]||'其他題材',
    parent:t.parent,source:t.reference,checked:t.checked,connections:t.connections,
    stages:t.stages.map(s=>stage(s.name,s.roles.map(normalizeRole)))
  }));
}
