/* Product uses are explanatory; revenue percentages retain issuer scope and period. */
const productUseRules=[
 [/TDDI/i,'把「顯示畫面」和「感應手指觸碰」兩種功能合在一顆晶片，減少手機內的零件。'],
 [/TCON|時序控制/i,'像螢幕的交通指揮，安排畫面資料何時送到哪一行像素，避免畫面錯亂。'],
 [/顯示.*驅動|驅動.*IC|DDIC|Display Driver/i,'把影像資料變成控制螢幕像素的電訊號，決定每個點的亮度與顏色，讓螢幕顯示畫面。'],
 [/觸控/i,'感應手指碰到螢幕的哪個位置，把點擊或滑動傳給手機、平板等設備。'],
 [/AMOLED|OLED/i,'由像素自己發光的螢幕技術，常見於手機和手錶；驅動晶片控制它的亮度與顏色。'],
 [/GPU|圖形處理/i,'同時處理大量小運算，原本用來繪圖，也用來訓練和執行 AI 模型。'],
 [/CPU|中央處理/i,'像電腦的總指揮，照程式指令安排運算與工作。'],
 [/HBM/i,'把記憶體堆疊在一起，快速餵資料給 AI 晶片，減少運算等資料的時間。'],
 [/TFT|LCD|液晶|面板/i,'螢幕中形成畫面的薄板；液晶面板控制背光通過多少，顯示明暗與色彩。'],
 [/Retimer|重定時/i,'把傳輸途中變模糊的高速訊號重新整理，讓晶片間的資料傳得更穩。'],
 [/交換器|交換機/,'在網路裡替資料找路，將伺服器或電腦之間的資料送到正確位置。'],
 [/EDA/i,'工程師設計與檢查晶片的軟體，先在電腦上確認電路可用，再交給工廠製造。'],
 [/電腦周邊/,'接在電腦旁使用的設備，例如鍵盤、滑鼠或列印設備；此營收分類未逐項拆分。'],
 [/系統整合/,'把不同軟體、硬體與資料接在一起，讓企業的工作流程能順利運作。'],
 [/光電/,'把光與電訊號互相轉換或控制，用在顯示、感測等設備；此分類未細分應用。'],
 [/電子材料/,'製作電路、晶片或電子零件所用的材料，影響訊號傳輸與產品可靠度。'],
 [/廣告/,'替客戶向目標族群展示商品或服務，收取廣告製作、刊登或行銷費用。'],
 [/承銷/,'協助公司發行股票或債券並銷售給投資人，從中收取服務費。'],
 [/DRAM/,'暫存處理器正在使用的資料，供運算時快速讀寫；DRAM 斷電後不保留資料。'],
 [/NOR|NAND|Flash|SSD|快閃/,'保存程式或檔案，斷電後資料仍保留；不同種類的速度與用途不同。'],
 [/鏡頭|鏡片/,'把光線聚焦到感光元件，讓手機、相機等設備拍出影像。'],
 [/雷射|光通訊/,'用光傳送訊號，或提供光通訊所需的發光、收光零件。'],
 [/風扇|散熱/,'把電子零件產生的熱帶走，維持工作溫度。'],
 [/連接器/,'把線材或電路板接在一起，傳送電力或訊號。'],
 [/ABF|BT|封裝載板|IC 載板/,'放在晶片底下，把晶片的小接點接到電路板，讓電力和訊號進出。'],
 [/HDI/,'用更密的線路和小孔連接零件，讓手機、伺服器等設備能塞入更多功能。'],
 [/FPC|軟板/,'可以彎折的電路板，連接狹小空間或需要活動的零件。'],
 [/PCB|印刷電路板/,'固定並連接電子零件，讓電力和訊號在整台設備內傳遞。'],
 [/智慧手機/,'供手機執行運算與通訊等功能；此處為應用平台營收，不代表特定品牌或晶片型號。'],
 [/物聯網/,'讓感測器、家電等裝置處理資料並連網。'],
 [/車用/,'用在車內電子系統，例如控制、感測、通訊與資訊娛樂。'],
 [/其他/,'公司歸入其他類別的業務；未另列細項，不推定為新產品收入。'],
 [/HPC|高效能運算/,'供伺服器、AI 計算等大量運算使用；這是應用分類，不是一款晶片。'],
 [/N2|奈米|nm|晶圓代工|邏輯.*製程/,'把客戶設計的電路製造成晶片；製程平台本身不是終端產品。'],
 [/天璣|SoC|手機平台/,'整合手機的運算、影像與通訊功能，讓手機執行程式、拍照和連網。'],
 [/智慧裝置/,'為電視、連網設備、車用等裝置提供運算與連線晶片。'],
 [/電源管理|PMIC/,'把電力轉成零件需要的電壓，控制供電並減少耗電。'],
 [/QuantaGrid|QuantaPlex|伺服器|雲端網路/,'替資料中心處理運算、儲存和網路傳輸，支援網站、雲端服務及 AI。'],
 [/QoolRack|液冷|冷板/,'用液體把高功耗晶片的熱帶走，避免過熱降速。'],
 [/E26|控制器|Controller/,'替快閃記憶體安排資料讀寫、修正錯誤並管理壽命。'],
 [/UFS|eMMC|嵌入式|Embedded/,'裝在手機或其他設備內，保存系統、應用程式與資料，斷電後仍保留。'],
 [/Enterprise|企業/,'提供伺服器長時間、大量讀寫所需的儲存設備。'],
 [/Industrial|工業/,'為工廠設備等提供耐用儲存，重視長期供貨和環境可靠度。'],
 [/Consumer|Retail|零售|消費.*模組/,'供一般消費者儲存檔案，或替電腦增加容量。'],
 [/Gaming|遊戲/,'儲存遊戲和素材，縮短讀取等待時間。'],
 [/TLC|QLC/,'用不同方式把資料存進記憶單元，在容量、速度與耐用度間取捨。'],
 [/GB300/,'把多顆 GPU 與網路、供電、散熱整成機櫃，供大型 AI 訓練和推論使用。'],
 [/系統整合/,'把不同供應商的零件組裝、測試成可以交付客戶的完整設備。']
];
function plainProductUse(name,fallback=''){if(/控制器|Controller|E26/.test(name))return '管理快閃記憶體的資料讀寫、錯誤修正與壽命，像儲存裝置的指揮中心。';return productUseRules.find(([rule])=>rule.test(name))?.[1]||fallback||'用途尚待公司產品資料核對。'}
const extraRevenueDisclosure={
 '2317':{period:'2026 Q2',scope:'合併營收／產品事業群；非單一 AI 伺服器型號',source:'https://image.honhai.com/upload/202608/law_talk/Hon_Hai_2Q26_Results_Transcript_English_20260818_1815.pdf',rows:[['雲端網路產品','超過 50%','伺服器及網路設備，替資料中心提供運算與資料傳輸。']],note:'官方法說逐字稿第 8 頁揭露超過五成；其餘項目精確比例待簡報核對。'},
 '8299':{period:'2025 Q4（歷史資料）',scope:'公司法說營收貢獻分類；不是單一控制器型號占比',source:'https://www.phison.com/images/ir_financial_report/4Q25_Phison%20Earnings%20Call_CN_Official_uploaded%20version.pdf',rows:[['消費／零售模組','19%'],['控制器','25%'],['企業模組','10%'],['嵌入式 ODM 模組','26%'],['遊戲模組','5%'],['工業模組','13%'],['其他','2%']],note:'這是已核對的歷史占比，2026 年新期別尚待核對。官方註明控制器貢獻包含直接出貨與模組內控制器，不可再與其他統計口徑相加。'}
};
function productPlainTable(co){
 const d=productDisclosure[co.symbol],extra=extraRevenueDisclosure[co.symbol],learning=companyLearning[co.symbol],terms=learning?.terms||companyTerminology[co.symbol]||[];
 let rows=[],period='',scope='',source='',note='';
 if(d?.mix?.length){rows=d.mix.map(([name,share,index])=>[name,plainProductUse(name,d.products[index]?.detail),share+'%']);period=d.period;scope=d.denominator;source=d.source}
 else if(extra){rows=extra.rows.map(([name,share,use])=>[name,use||plainProductUse(name),share]);({period,scope,source,note}=extra)}
 else {rows=terms.map(([name,detail])=>[name,plainProductUse(name,detail),'尚未核對']);source=learning?.source||d?.source||'';scope='尚未取得可核對的產品營收占比';}
 if(!rows.length&&d?.products)rows=d.products.map(p=>[p.name,plainProductUse(p.name,p.detail),'未單獨揭露']);
 if(!rows.length)return '';
 return `<section class="product-plain-summary"><h3>產品名稱・白話用途・營收占比</h3>${period?`<p class="data-note">資料期間 ${esc(period)} · ${esc(scope)}</p>`:`<p class="data-note">${esc(scope)}</p>`}<table class="product-plain-table"><thead><tr><th>產品／事業</th><th>做什麼用</th><th>營收占比</th></tr></thead><tbody>${rows.map(([name,use,share])=>`<tr><td>${esc(name)}</td><td>${esc(use)}</td><td>${esc(share)}</td></tr>`).join('')}</tbody></table>${source?productSource(source,'公司公開來源'):''}${note?`<p class="data-note">${esc(note)}</p>`:''}</section>`;
}
const plainProductReportBase=companyProductReport;
companyProductReport=function(co){const html=plainProductReportBase(co),summary=productPlainTable(co);return summary?html.replace(/(<article[^>]*>)/,'$1'+summary):html};

function appendPublicBusinessProducts(card,data){
 if(card.querySelector('.product-plain-summary'))return;
 const text=data.business||'',terms=[...new Set(productUseRules.map(([rule])=>text.match(rule)?.[0]).filter(Boolean))];
 if(!terms.length)return;
 const section=document.createElement('section');section.className='product-plain-summary';
 section.innerHTML=`<h3>公開業務產品・白話用途</h3><table class="product-plain-table"><thead><tr><th>產品</th><th>做什麼用</th><th>營收占比</th></tr></thead><tbody>${terms.map(term=>`<tr><td>${esc(term)}</td><td>${esc(plainProductUse(term))}</td><td>尚未核對</td></tr>`).join('')}</tbody></table>${productSource(data.source,'公開資訊觀測站・主要業務')}<p class="data-note">產品名取自公司公開業務文字；用途為一般功能說明。登記業務不代表每項已有營收。</p>`;
 card.prepend(section);
}

/* Topic associations explain the business; they do not assert a daily price cause. */
const conciseTopics={
 '3037':['AI 伺服器／ABF 載板','ABF 載板 → 連接 AI 晶片與電路板',1],
 '3189':['AI 封裝／IC 載板','ABF／BT 載板 → 連接晶片與電路板',1],
 '8046':['1.6T 交換器／載板','高速交換器載板 → 傳遞高速網路訊號',1],
 '2330':['AI 運算／先進製程','晶圓代工 → 把設計製造成晶片',2],
 '2303':['特殊製程／矽光子','晶圓代工 → 製作通訊與光電晶片',2],
 '2454':['手機運算／智慧裝置','SoC → 整合運算、影像與通訊',1],
 '2317':['AI 伺服器','GB300 系統整合 → 組裝 AI 運算機櫃'],
 '2382':['AI 伺服器／液冷','QuantaGrid／QoolRack → 運算與機櫃散熱'],
 '8299':['企業 SSD／高速儲存','SSD 控制器 → 管理資料讀寫與壽命']
};
function companyTopicBrief(co){
 const d=productDisclosure[co.symbol],extra=extraRevenueDisclosure[co.symbol],learning=companyLearning[co.symbol],c=chain.find(x=>x.id===co.groupId),topic=conciseTopics[co.symbol];
 const label=topic?.[0]||c?.name||'公司業務',use=topic?.[1]||companyPosition(c,co)||'產品用途待核對';
 const evidence=d?.highlights?.[topic?.[2]];
 const numbers=evidence|| (extra?extra.rows.slice(0,2).map(([n,v])=>n+' '+v).join('・'):'題材營收占比／成長率尚未核對');
 const progress=d?.highlights?.find(t=>/量產|認證|出貨|交付/.test(t))||'量產／認證時程尚未核對';
 const source=d?.source||extra?.source||learning?.source;
 return `<section class="product-topic-brief"><h3>題材｜${esc(label)}</h3><p>${esc(use)}</p><p><b>數據｜</b>${esc(numbers)}</p><p><b>進度｜</b>${esc(progress)}</p><small>${esc(d?.period||extra?.period||'資料期間待核對')} · 業務關聯，非當日漲因${source?' · '+productSource(source,'來源'):''}</small></section>`;
}
const topicProductBase=companyProductReport;
companyProductReport=function(co){return topicProductBase(co).replace(/(<article[^>]*>)/,'$1'+companyTopicBrief(co)+'<details class="product-full-details"><summary>產品用途、營收占比與完整資料</summary>').replace('</article>','</details></article>')};
