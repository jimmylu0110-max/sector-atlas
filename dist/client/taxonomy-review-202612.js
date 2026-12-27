/* 2026-12-27 分類補強
 * 線索來自使用者提供的名單；每一檔都用櫃買中心產業價值鏈（value-chain-data.json）或公司法說、新聞再核對過才加入，環節名稱與說明由本站自行撰寫。
 * 沒有加入的與原因：docs/classification-review-20261227.md */
(()=>{
 const add={
  'optical-transceivers':[['磊晶與光學濾片','4971 6426'],['資料中心光纖線與跳線','6291']],
  'silicon-photonics':[['矽光子晶圓代工','2303'],['矽光子檢測設備','7728']],
  satellite:[['星間雷射通訊元件','7717'],['衛星定位與乙太網路晶片','6526'],['射頻濾波與天線模組','3152'],['用戶終端線材','6190'],['衛星通訊服務（電信商）','2412 3045 4904']],
  'glass-core-substrate':[['面板廠跨入玻璃載板與 TGV','3481 2409 3673'],['TGV 金屬化代工與設備','1595'],['壓合、烘烤設備與載具','2467 3680']],
  'robotics-physical-ai':[['控制器與自動化整合','7750 2464']],
  'edge-ai':[['工業電腦與強固型邊緣主機','6922 3088 8114']],
  psu:[['電源供應器製造','6203 2420 2457 3078 6412']],
  'passive-resistor':[['電阻材料（陶瓷基板與漿料）','6127 4760']],
  'passive-inductor':[['電感磁性材料','8121'],['電感器製造','2327 2492 3207 3236 5228 6156 6284 6292 6432 6862']],
  connector:[['連接器設計與製造','2483 3526 3605 6205 8103'],['連接線組整合','3023']],
  'thermal-components-air':[['均熱片與散熱片','3653 2486'],['氣冷散熱模組','2354']],
  'liquid-cooling-advanced':[['均熱片與微通道水冷板','3653'],['CDU 與熱交換器','2308 2421 6125 8996'],['水冷機櫃','3013'],['水冷快接頭','6805'],['液冷零件精密清洗','6199']],
  'precision-metal-casing':[['鎂鋁合金機殼','6235'],['轉軸（筆電與摺疊機）','3376 3548 6805']]
 };
 for(const row of referenceIndustryTopics)for(const [name,syms] of add[row[0]]||[]){const hit=row[4].find(s=>s[0]===name);if(hit)hit[1]=[...new Set([...hit[1].split(' '),...syms.split(' ')])].join(' ');else row[4].push([name,syms])}
 // 新題材：遊戲（櫃買中心「線上遊戲業」「數位內容產業」裡以遊戲為本業的公司）
 referenceIndustryTopics.push(['games','電玩遊戲','consumer','',[['遊戲研發與營運','3293 3083 6180 3546 6169 4994 3086 3064 3687 6542 6482'],['遊戲代理、點數與通路','5478 4946 7584 6908']]]);
 referenceTopicLogic.games='遊戲公司靠自製或代理遊戲賺玩家儲值、授權金與點數通路費；新作上線、改版和海外授權會讓營收大起大落，所以要看單一遊戲占比、遊戲壽命與授權收入，不能只看單月營收。';
 referenceTopicLogic['passive-inductor']='電感穩定電流並濾除雜訊；AI 伺服器供電電流變大，帶動一體成型與大電流電感規格升級，要分開看各公司的伺服器、車用與消費電子比重。';
 Object.assign(window.referenceTopicSourceNote||={},{games:'本站依櫃買中心產業價值鏈與公司本業整理'});
 for(const k of [...Object.keys(add),'games'])(window.referenceTopicChecked||={})[k]='2026-12-27';
 // 本業不在新題材的公司：保留原本的主要歸屬，只多一個題材標籤
 for(const [c,g] of Object.entries({'3045':'ref-telecom-media','4904':'ref-telecom-media','2409':'ref-display-panel','1595':'official-24','3673':'ref-pc-nb-tablet','6284':'ref-mlcc-capacitor','6156':'pcb-board','4760':'ref-mlcc-capacitor','2486':'ref-leadframe','6125':'ref-robotics-physical-ai','2464':'ref-industrial-automation','3152':'official-27'}))if(!primaryIndustryForSymbol.has(c))primaryIndustryForSymbol.set(c,g);
})();
