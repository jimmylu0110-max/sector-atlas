/* Public, signed-out classification observations, 2026-10-07.
 * Each row: topic, family, exact observed source URL, [product segment, symbols].
 * Descriptions are our own; exposure is not revenue share or a customer contract.
 * Only symbols present in the official listed/OTC directory are rendered. */
const referenceIndustryTopics = [
 ['analog-power','類比／電源管理 IC','semi','https://aistockmap.com/?topic=analog-power-ic&activeTab=scene',[
  ['MCU／嵌入式控制','3014 4919 3438 6129 2436 6202'],['訊號鏈／感測 IC','3227 6679'],['高階 PMIC','6138 6415 8081 6719'],['通用／消費性 PMIC','3438 3288 6129 6799 5299 6291'],['特殊製程代工','5347 3707']]],
 ['cdmo-api','CDMO／原料藥','health','https://aistockmap.com/?topic=biotech-cdmo-api&activeTab=scene&from=network&view=network&network=energy&focus=biotech-cdmo-api',[
  ['CDMO 委託開發製造','6472 1762 1789 4119 4726 6589 4746'],['原料藥（API）製造','1762 1789 4119 4746']]],
 ['regenerative','細胞治療／再生醫療','health','https://aistockmap.com/?topic=biotech-newdrug&activeTab=scene&from=network&view=network&network=biotech-medical&focus=biotech-newdrug',[
  ['細胞治療與再生醫療','1784 6712']]],
 ['generic-drugs','學名藥／特殊藥','health','https://aistockmap.com/?topic=biotech-generic-biosimilar&activeTab=scene&from=network&view=network&network=biotech-medical&focus=biotech-generic-biosimilar',[
  ['學名藥與特殊藥廠','1795 1752 4105']]],
 ['ivd','體外診斷（IVD）','health','https://aistockmap.com/?topic=ivd-diagnostics&activeTab=scene&from=network&view=network&network=biotech-medical&focus=ivd-diagnostics',[
  ['血糖監測系統','4736 1733 4737 4155'],['快篩與即時診斷','4736 1760'],['診斷 OEM 代工','4736 1733 4737 4155'],['居家監測','4736 1733 4737 4155'],['臨床檢驗','4736 1733 1760']]],
 ['solar','太陽能','energy','https://aistockmap.com/?topic=solar-energy&activeTab=scene&from=network&view=network&network=biotech-medical&focus=solar-energy',[
  ['導電漿／網版／材料','2406 3691 6538'],['太陽能電池','3576 6244 6443 4934 5483'],['太陽能模組','3576 6244 6443 4934 3691 6477 5483'],['開發與統包工程','2406 3576 6244 6869 2429 3686 6692 3073 6873 6987'],['電廠營運／售電','2406 3576 6244 6869 2429 4934 3073 6477 6873 6987 5483']]],
 ['wind','離岸風電','energy','https://aistockmap.com/?topic=offshore-wind&activeTab=scene&from=network&view=network&network=energy&focus=offshore-wind',[
  ['風機零組件','1504 1503 6793'],['海纜／電纜','1608 1605'],['電氣設備／變電站','1504 1513 1503'],['海事工程／安裝','7786 2208 8937 2606'],['風場統包／維運','7786 8937'],['風場投資／綠電交易','2002 6869']]],
 ['charging','充電基礎設施','energy','https://aistockmap.com/?topic=ess-storage&activeTab=scene&from=network&view=network&network=energy&focus=ess-storage',[
  ['充電基礎設施','2308 1101 1503 1514 1519 3058']]],
 ['epc','EPC／廠務工程','energy','https://aistockmap.com/?topic=epc_engineering&activeTab=scene&from=network&view=network&network=energy&focus=epc_engineering',[
  ['化學品供應系統','2404 6196 3402 6613 6667 7703'],['廠務水處理','6667 9933'],['土建工程','2535 2546 2597']]],
 ['it-si','系統整合／委外','software','https://aistockmap.com/?topic=it-si&activeTab=scene&from=network&view=network&network=energy&focus=it-si',[
  ['企業系統整合','2480 6214 2453 2471 3570 5403 6183 8099 5212'],['技術人力委外','4953 6214 5403 6183'],['產業系統營運','5403 6183']]],
 ['saas','企業軟體／SaaS','software','https://aistockmap.com/?topic=enterprise-saas&activeTab=scene&from=network&view=network&network=software-cloud&focus=enterprise-saas',[
  ['企業核心系統 SaaS','6752 6874'],['產業垂直 SaaS','5203 6882 6741 6925 8932 6870 8284 3130']]],
 ['cybersecurity','資安防護','software','https://aistockmap.com/?topic=cybersecurity&activeTab=scene&from=network&view=network&network=software-cloud&focus=cybersecurity',[
  ['身分認證／零信任','6214 6865 8272 2412'],['AI 威脅偵測','7765 7823'],['資安監控／代管','6690 7765 7714'],['資安方案代理','6214 7714 2480 3029 6112'],['企業／政府系統整合','6214 2412 2480 6752 5403 6112'],['垂直資安應用','6865 6590 5403']]],
 ['ecommerce','電商零售','consumer','https://aistockmap.com/?topic=e-commerce&activeTab=scene&from=network&view=network&network=software-cloud&focus=e-commerce',[
  ['綜合電商','8454 8044'],['垂直／社群電商','5321 8472 2949 5287'],['OMO 虛實零售','2912 5903 5904']]],
 ['banking','銀行／金融服務','finance','https://aistockmap.com/?topic=banking-finance&activeTab=scene&from=network&view=network&network=consumer-platforms&focus=banking-finance',[
  ['銀行服務','2801 2812 2834 5876'],['保險經營','2851'],['證券／資產管理','2885 6005'],['租賃融資','5871 6592 9941'],['產險服務','2850 2816 2832']]],
 ['steel','鋼鐵／特殊合金','industrial','https://aistockmap.com/?topic=steel-special&activeTab=scene&from=network&view=network&network=financial-assets&focus=steel-special',[
  ['電爐煉鋼','2006 2015'],['碳鋼板捲／製管','2023 2020 2008'],['不鏽鋼／特殊合金','1605 2027 2020 2030 5009 2025'],['廠務／通路加工','2027 2010 2031'],['鋼構工程','2006 2013 2211 2010'],['機櫃／基建材料','2023 2031']]],
 ['cnc','CNC 工具機','industrial','https://aistockmap.com/?topic=cnc-machine-tool&activeTab=scene&from=network&view=network&network=industrial-defense-transport&focus=cnc-machine-tool',[
  ['主軸／精密鑄件','4561'],['車床／車削中心','1540 4526 6609 1583'],['加工中心／龍門機','1540 4510 4526 1530 4563'],['五軸／特種加工','4526 1583 4563'],['智慧化／AMaaS','7750']]],
 ['defense','國防軍工','industrial','https://aistockmap.com/?topic=defense_industry&activeTab=scene&from=network&view=network&network=industrial-defense-transport&focus=defense_industry',[
  ['船艦／海防','2208 6753 8033 2644'],['無人載具','2634 2208 2630 4916 5222 6753 8033 2644 2645 3005 3718 1810 2429 6928 1409 3149 7402'],['戰場感知 C4ISR','5222 3005 3718 6928 7402'],['衛星／戰術通訊','6928'],['網路／資安','6690'],['關鍵材料／製造','2634 1342 1810 1584 3149']]],
 ['container-shipping','貨櫃航運','industrial','https://aistockmap.com/?topic=container-shipping&activeTab=scene&from=network&view=network&network=industrial-defense-transport&focus=container-shipping',[
  ['貨櫃製造／租賃','2607'],['貨櫃船隊','2603 2609 2615'],['貨運承攬','2636 5609 2643'],['港口／碼頭','2613 8367'],['內陸運輸／倉儲','2607 2612']]],
 ['bulk-shipping','散裝航運','industrial','https://aistockmap.com/?topic=dry-bulk-shipping&activeTab=scene&from=network&view=network&network=industrial-defense-transport&focus=dry-bulk-shipping',[
  ['海岬型船','2606 2605 2612'],['巴拿馬型船','2606 2637 2601 2605 2617 2641 5608'],['中小型船','2606 2637 2601 2617 2641 5608']]],
 ['asic','客製 ASIC／矽智財','semi','https://aistockmap.com/?topic=asic-ip-design&activeTab=scene&from=network&view=network&network=industrial-defense-transport&focus=asic-ip-design',[
  ['介面／CPU IP','6462 6533 6643'],['客製 ASIC 設計','3443 3661 3035 2363 6462 8227 6695'],['AI ASIC／封裝整合','3443 3661 3035']]],
 ['hpc-ic','HPC／網通 IC','semi','https://aistockmap.com/?topic=hpc-network-ic&activeTab=scene&from=network&view=network&network=ai-datacenter&focus=hpc-network-ic',[
  ['網通／WiFi／5G IC','2379 2454 4968 6526 6568'],['高速介面 IC','4966 5269 6756 6104 6684'],['儲存控制器','2379 8299 8054'],['伺服器管理 IC','5274 4919']]],
 ['silicon-wafer','矽晶圓','semi','https://aistockmap.com/?topic=silicon-wafer&activeTab=scene&from=network&view=network&network=semiconductor&focus=silicon-wafer',[
  ['拋光矽晶圓','5483 6488 6182 3532'],['磊晶晶圓','6488 6182 3016 3532'],['薄化／再生晶圓','8028 1560 3583']]],
 ['substrate','IC 載板','semi','https://aistockmap.com/?topic=ic-substrate&activeTab=scene&from=network&view=network&network=semiconductor&focus=ic-substrate',[
  ['電解銅箔','4989 8358'],['ABF 載板','3037 8046 3189'],['陶瓷／特殊基板','6271'],['PCB／IC 板兼營','4958']]],
 ['testing','IC 測試介面／設備','semi','https://aistockmap.com/?topic=high-end-testing&activeTab=scene&from=network&view=network&network=semiconductor&focus=high-end-testing',[
  ['自動測試設備 ATE','6223 3030 2360'],['探針卡','6223 6217 6510 6515 6683 7828'],['測試座／SLT','6217 6515 6683']]],
 ['interconnect','AI 高速互連元件','network','https://aistockmap.com/?topic=connector-highspeed&activeTab=scene&from=network&view=network&network=semiconductor&focus=connector-highspeed',[
  ['CPU／GPU Socket','3533'],['高速／電力連接器','3533 3665 3322 3605 3526 6197 6913 8103 8147 3217 6205'],['高速線纜','3665 3322 3605 6715 3526 6197 6913 6290 2392 3023 6190']]],
 ['optical-transceivers','高速光收發模組','network','https://aistockmap.com/?topic=high-speed-optics&activeTab=scene&from=network&view=network&network=high-speed-network&focus=high-speed-optics',[
  ['雷射／光檢測晶粒','4979 4991 3234 3081'],['光源／KGD 元件','4991 3234 3081 4908'],['光學次系統 OSA','3363 3234 3450 4908'],['光收發模組整合','2345 4979 4977 6451 3380 3450 4908 2466'],['CPO／先進封裝','6442 3363 4977 6451'],['光學被動／連接器','6442 3363 6588 3163 6715'],['封測／系統測試','6257 3265']]],
 ['silicon-photonics','矽光子／CPO','network','https://aistockmap.com/?topic=silicon-photonics&activeTab=scene&from=network&view=network&network=high-speed-network&focus=silicon-photonics',[
  ['外部光源／雷射引擎','3081 4977 4979 3450 2426'],['高密度光纖／被動元件','3163 6442'],['CPO／異質整合','3711 3363 4977 6451 3443 6789'],['光纖陣列 FAU','3363 6451 3163 6442'],['矽光子測試','3711 3289 6223 6515'],['CPO 交換器系統','2317 6669'],['AI 運算整合','3443 6669']]],
 ['network-equipment','交換器／無線網路','network','https://aistockmap.com/?topic=networking-equipment&activeTab=scene&from=network&view=network&network=high-speed-network&focus=networking-equipment',[
  ['光收發／光元件','4906 6526'],['射頻前端／功率放大器','4968'],['資料中心交換器','2345 6285 3380'],['WiFi／5G／寬頻設備','5388 6285 2332 3380 4906 3596 3704'],['衛星地面接收','6285 2332 3491'],['品牌／通路零售','2332 3704 7805']]],
 ['water','水資源工程／環保','energy','https://aistockmap.com/?topic=water-environment&activeTab=scene&from=network&view=network',[
  ['海水淡化統包','8936 9933 6803 2515'],['水利／聯通管道','8936 2515'],['再生水興建／營運','8473 3703 2547 6971 1535 9933 5434 6803'],['超純水系統','6944 5434'],['工業廢水回收','6944 8473 6624 5434 8435'],['製程廢液回收','6944 6894'],['水回收中心營運','8473 3703 2547 6971 1535 9933 6803'],['環保設施工程','6624 1535 9933']]],
 ['satellite','低軌衛星','network','https://www.businessweekly.com.tw/business/blog/3021459',[
  ['衛星／地面站 PCB','2313 2367 2355 2368'],['高頻銅箔基板（CCL）','2383 6274'],['射頻元件／微波模組','3491 5222 3105 6271'],['天線／波束成形晶片','3138 2458'],['地面設備／用戶終端','6285 2314 2312 2485 6282'],['先進封裝／組裝','3481 3305 5243'],['太空太陽能／機電整合','6443 4916']]]
];
const referenceTopicLogic={
 satellite:'低軌衛星以大量小型衛星組成星系；台廠主要供應衛星與地面站 PCB、高頻基板、射頻元件、天線與用戶終端。多數公司衛星營收占比仍低，應以各自衛星營收比重、出貨與認證進度比較，不把題材等同已實現收入。',
 'analog-power':'MCU 負責控制，感測 IC 將實體訊號轉成資料，PMIC 管理電力；特殊製程代工則提供製造能力。各環節應分開比較產品組合、出貨量與毛利，不把同題材視為同一種收入。',
 'cdmo-api':'CDMO 賣製程開發與量產能力，API 賣藥品原料；客戶專案轉量產、產能利用率和產品組合決定收入。',
 regenerative:'細胞製備與治療服務需跨越臨床、法規和商業化門檻；應區分研發里程碑與已實現收入。',
 'generic-drugs':'學名藥靠藥證、製造品質和通路進入市場；特殊製劑的競爭門檻、價格及銷售規模影響獲利。',
 ivd:'診斷設備帶動試劑或耗材需求；血糖監測、快篩和臨床檢驗的客群與使用頻率不同。',
 solar:'材料、電池與模組賺製造價差；工程商按完工進度認列，電廠則以發電和售電累積收入。',
 wind:'零件與設備連接風場建置；海事工程受施工進度影響，維運和綠電交易另有持續性收入。',
 charging:'充電設備把電力轉為車輛可用電源；設備銷售、安裝與營運服務須分開觀察。',
 epc:'廠務工程把水、化學品與建築接到工廠製程；新廠資本支出、認列進度與工程毛利決定營運。',
 'it-si':'系統整合賺建置專案與後續維運，委外賣技術人力；持續服務比重和人力成本影響獲利。',
 saas:'企業軟體將流程變成授權或訂閱收入；續約率、客戶數與導入成本比單一專案金額更能解釋成長。',
 cybersecurity:'資安串接身分、偵測、監控與系統整合；自有產品、代理和代管服務的毛利結構不同。',
 ecommerce:'電商把流量、商品與履約連在一起；營收成長須搭配毛利、促銷及物流成本判斷。',
 banking:'銀行靠利差與手續費，證券靠交易及資產管理，保險與租賃各有資本和風險結構；不可套用製造業三率。',
 steel:'鋼材收入受鋼價、原料成本和產能利用率影響；特殊合金、加工與工程的價值來源不同。',
 cnc:'工具機把精密零件整合為加工設備；下游客戶資本支出、機種組合和交機進度影響訂單轉收入。',
 defense:'軍工涵蓋船艦、無人載具、通訊與材料；需區分產品曝光、取得標案與實際交付，題材不等於訂單。',
 'container-shipping':'船公司收入連結運價和貨量；承攬、碼頭與倉儲則提供物流服務，獲利驅動並不相同。',
 'bulk-shipping':'散裝船運送原物料；船型、現貨或長約、船隊規模與燃油成本共同影響收益。',
 asic:'IP 以授權或權利金變現，ASIC 設計服務按開發與量產收費；應分開核對設計案、量產規模和收入組合。',
 'hpc-ic':'IC 設計把研發轉成可量產晶片；網通、傳輸、儲存與伺服器管理的需求週期及競爭不同。',
 'silicon-wafer':'矽晶圓提供製程基材，磊晶增加功能層，再生回收測試晶圓；規格、認證及供需影響售價。',
 substrate:'載板連接晶片與電路板；ABF、陶瓷基板及銅箔所在環節不同，須核對產品組合和利用率。',
 testing:'測試設備、探針卡與測試座驗證晶片品質；測試複雜度、耗材壽命和新晶片導入驅動需求。',
 interconnect:'Socket、連接器及線纜完成系統電力與訊號互連；速率、功率規格和單機用量影響產品價值。',
 'optical-transceivers':'雷射與光元件組成模組，把電訊號轉為光鏈路；速度升級需搭配良率、認證與實際出貨。',
 'silicon-photonics':'矽光子將光學與晶片整合，CPO 將光引擎靠近交換晶片；光源、封裝與測試各有不同收入來源。',
 'network-equipment':'交換器連接資料中心，寬頻和無線設備服務終端接取；網路規格升級與客戶設備支出推動出貨。',
 water:'水處理涵蓋工程建置、超純水、回收和代操作；新廠工程與長期營運收入須分開，不能把所有水務公司當成同一生意。'
};
