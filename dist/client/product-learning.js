/* Company-specific learning panels. Images and milestones retain issuer attribution. */
const companyLearning={
 '2382':{name:'廣達',summary:'由筆記型電腦製造延伸至資料中心，提供伺服器、儲存、網路交換器及機櫃整合。',image:'quanta-d53x.png',caption:'廣達官網 QuantaGrid D53X 伺服器產品圖',source:'https://www.quantatw.com/Quanta/english/product/qci_es.aspx',terms:[['QuantaGrid','單節點伺服器系列；依工作負載配置運算與儲存。'],['QuantaPlex','多節點高密度伺服器；共享部分基礎設施，提高空間使用效率。'],['QoolRack','機櫃級液冷方案，服務高功耗 CPU／GPU 叢集。']],history:[['1988','廣達成立，以筆記型電腦為核心業務。','https://www.quantatw.com/Quanta/english/product/qci_all.aspx'],['2005','廣達研究院 QRI 啟用。','https://www.quantatw.com/quanta/english/about/Key_Milestone.aspx'],['2009','提出雲端運算、連線與終端裝置的「新3C」方向。','https://www.quantatw.com/quanta/english/about/Key_Milestone.aspx']]},
 '8299':{name:'群聯',summary:'設計 NAND 快閃記憶體控制器與儲存解決方案；由 USB 延伸到 SSD、UFS、eMMC 與企業儲存。',image:'phison-e26.jpg',caption:'群聯官方 E26 SSD 控制器圖片（2022 年產品介紹）',source:'https://phisonblog.com/meet-the-phison-e26-ssd-controller/',terms:[['PS5026-E26','群聯 PCIe Gen5 SSD 控制器，採 12nm 製程；是代表產品，不表示目前最新世代。'],['SSD 控制器','管理主機與 NAND 間資料傳輸、錯誤修正及快閃記憶體使用。'],['TLC／QLC','每個記憶單元分別儲存 3／4 位元；容量、速度與耐用度需要取捨。']],history:[['2000','成立，從單晶片 USB 隨身碟控制器起家。','https://www.phison.com/about/'],['2020','在美國科羅拉多州設立企業 SSD 研究實驗室。','https://www.phison.com/about/'],['2022','介紹 E26 PCIe Gen5 SSD 控制器，拓展高速儲存方案。','https://phisonblog.com/meet-the-phison-e26-ssd-controller/']]},
 '2317':{name:'鴻海',summary:'從模具與零組件起家，發展為電子製造及系統整合服務商；AI 伺服器是其雲端網路業務的重要產品方向。',image:'foxconn-gb300.jpg',caption:'鴻海官方大事紀：2025 GTC 次世代 AI 伺服器發布圖片',source:'https://www.honhai.com/zh-tw/about/group-profile/key-milestones',terms:[['GB300 NVL72','鴻海於 2025 GTC 公布的 AI 伺服器平台；GPU 平台來自 NVIDIA，鴻海負責製造與整合。'],['系統整合','將運算、網路、供電、散熱與機構組成可交付設備，不等於自行設計所有晶片。']],history:[['1974','於台灣成立，以模具為根基。','https://www.honhai.com/zh-tw/about/group-profile'],['2024','公司成立 50 週年，持續擴展 AI 與電動車布局。','https://www.honhai.com/zh-tw/about/group-profile/key-milestones'],['2025','在 GTC 發布 GB300 NVL72 AI 伺服器。','https://www.honhai.com/zh-tw/about/group-profile/key-milestones']]}
};
const companyTerminology={
 '3037':[['ABF 載板','以 ABF 絕緣材料製作的高密度封裝載板，連接晶片與電路板。'],['HDI','高密度互連電路板，利用細線路及微盲孔提高布線密度。']],
 '3189':[['IC 載板','晶片封裝內的電氣與機械連接基板；與整機 PCB 的角色不同。'],['BT 載板','使用 BT 樹脂材料的封裝載板；應用取決於晶片封裝規格。']],
 '8046':[['ABF／BT','兩類載板材料體系；不能直接用公司總營收當作單一產品營收。'],['封裝載板','將晶片細小接點轉接至較大的系統連接尺度。']],
 '2330':[['N2／N2P','台積電 2 奈米製程家族名稱；不同版本與量產時程須分別確認。'],['奈米片電晶體','閘極環繞薄片狀通道，提高對電流的控制能力。']],
 '2303':[['ULP／ULL','分別指超低功耗、超低漏電；是製程平台的特性。'],['晶圓代工','依客戶設計製造晶片；成熟製程亦服務類比、射頻等需求。']],
 '2454':[['SoC','系統單晶片，整合處理器、繪圖、通訊等功能。'],['NPU','神經網路處理單元，用於加速裝置端 AI 運算。']]
};
function companyLearningMarkup(co){
 const info=companyLearning[co.symbol],d=productDisclosure[co.symbol],terms=info?.terms||companyTerminology[co.symbol];if(!terms)return '';
 const source=info?.source||d?.products?.[0]?.url||d?.source;
 return `<section class="product-learning"><h3>產品與技術名詞</h3>${info?`<p>${esc(info.summary)}</p><figure><a href="${esc(source)}" target="_blank" rel="noopener"><img src="product-assets/${info.image}" alt="${esc(info.caption)}" loading="lazy" width="640" height="300"></a><figcaption>${esc(info.caption)} · <a href="${esc(source)}" target="_blank" rel="noopener">官方來源</a></figcaption></figure>`:''}<div class="product-term-grid">${terms.map(([term,definition])=>`<details open><summary>${esc(term)}</summary><p>${esc(definition)}</p></details>`).join('')}</div>${source?`<a class="product-term-source" href="${esc(source)}" target="_blank" rel="noopener">產品規格與技術來源 ↗</a>`:''}${info?`<details class="product-history" open><summary>公司發展史 · ${info.history.length} 個里程碑</summary><ol>${info.history.map(([date,event,url])=>`<li><b>${date}</b><span>${esc(event)}</span><a href="${url}" target="_blank" rel="noopener">來源</a></li>`).join('')}</ol></details>`:''}</section>`;
}
const learningProductReport=companyProductReport;
companyProductReport=function(co){let html=learningProductReport(co);if(companyLearning[co.symbol])html=html.replace('此公司的產品占比、世代與沿革尚未完成官方來源核對，暫不繪製推測圓餅圖。','產品營收占比尚未核對，不繪製推測圓餅圖。');const extra=companyLearningMarkup(co);return extra?html.replace('</article>',extra+'</article>'):html};
