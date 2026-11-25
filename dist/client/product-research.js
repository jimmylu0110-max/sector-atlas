/* Manually verified issuer disclosures. Never infer a product's sales from its sector. */
const productDisclosureDate='2026-10-02';
const productDisclosure={
 "3037":{
  "verifiedDate":"2026-10-03",
  "period": "2026-06-30",
  "source": "https://mopsov.twse.com.tw/nas/STR/303720260730M001.pdf",
  "model": "載板連接晶片與電路板；PCB／HDI 連接系統元件。收入成長要同時看高階產品占比、出貨與毛利率，不能只看 AI 題材。",
  "highlights": [
    "營收 428.90 億元，季增約 14.5%、年增約 32.1%；毛利率 24.8%。",
    "ABF 占 52%，季增 22%、年增 51%；AI／資料中心應用占 61%。",
    "稀釋 EPS 8.38 元；業外收益 89.25 億元，本業營業利益 66.51 億元，獲利須分開看。"
  ],
  "metrics": [
    [
      "營收",
      "428.90 億"
    ],
    [
      "毛利率",
      "24.8%"
    ],
    [
      "稀釋 EPS",
      "8.38 元"
    ]
  ],
  "mixTitle": "產品營收占比",
  "denominator": "2026 第二季合併營收；不是各晶片型號的占比",
  "mix": [
    [
      "ABF 載板",
      52,
      0
    ],
    [
      "BT 載板",
      9,
      1
    ],
    [
      "HDI",
      27,
      2
    ],
    [
      "PCB",
      9,
      3
    ],
    [
      "FPC",
      2,
      4
    ],
    [
      "其他",
      1,
      5
    ]
  ],
  "products": [
    {
      "name": "ABF 載板",
      "generation": "載板產品平台",
      "detail": "第二季占 52%，季增 22%、年增 51%。法說未披露各型號、層數或客戶分項營收，不能直接換算成 GPU 占比。",
      "url": "https://mopsov.twse.com.tw/nas/STR/303720260730M001.pdf",
      "image": "wafer"
    },
    {
      "name": "BT 載板",
      "generation": "載板產品平台",
      "detail": "第二季占 9%，季減 3%、年減 4%；與 ABF 的營收成長方向不同，應分開觀察。",
      "url": "https://mopsov.twse.com.tw/nas/STR/303720260730M001.pdf",
      "image": "wafer"
    },
    {
      "name": "HDI",
      "generation": "高密度互連電路板",
      "detail": "第二季占 27%，季增 14%、年增 29%；為公司揭露的獨立產品分類。",
      "url": "https://mopsov.twse.com.tw/nas/STR/303720260730M001.pdf",
      "image": "wafer"
    },
    {
      "name": "PCB",
      "generation": "印刷電路板",
      "detail": "第二季占 9%，季減 1%、年增 14%。",
      "url": "https://mopsov.twse.com.tw/nas/STR/303720260730M001.pdf",
      "image": "wafer"
    },
    {
      "name": "FPC",
      "generation": "軟性電路板",
      "detail": "第二季占 2%，季增 9%、年減 14%。",
      "url": "https://mopsov.twse.com.tw/nas/STR/303720260730M001.pdf",
      "image": "wafer"
    },
    {
      "name": "其他",
      "generation": "公司合併餘項",
      "detail": "第二季占 1%；法說未再拆分，不推測產品名稱或成長率。",
      "url": "https://mopsov.twse.com.tw/nas/STR/303720260730M001.pdf",
      "image": "wafer"
    }
  ],
  "history": [
    [
      "1990",
      "公司成立。",
      "https://www.unimicron-suz.com.cn/AboutE.aspx?menuid=21"
    ],
    [
      "2009",
      "合併全懋，擴大載板布局。",
      "https://www.unimicron-suz.com.cn/AboutE.aspx?menuid=21"
    ],
    [
      "2026 Q2",
      "ABF 占 52%；AI／資料中心應用占 61%。",
      "https://mopsov.twse.com.tw/nas/STR/303720260730M001.pdf"
    ]
  ]
},
 "3189":{
  "verifiedDate":"2026-10-03",
  "period": "2026-06-30",
  "source": "https://mopsov.twse.com.tw/nas/STR/318920260824M002.pdf",
  "model": "IC 載板提供晶片封裝的電氣連接；合併報表另含晶碩隱形眼鏡。需拆看載板收入與毛利，避免把不同事業的獲利混為同一成長邏輯。",
  "highlights": [
    "合併營收 124.96 億元，季增約 12.5%、年增約 30.6%；毛利率 26.1%。",
    "載板收入 103.82 億元，毛利率 20.6%；晶碩收入 21.14 億元，毛利率 53.0%。",
    "公司簡報 EPS 2.57 元。2026 年資本支出規劃 140 億元；擴產目標不等於已實現收入。"
  ],
  "metrics": [
    [
      "營收",
      "124.96 億"
    ],
    [
      "毛利率",
      "26.1%"
    ],
    [
      "簡報 EPS",
      "2.57 元"
    ]
  ],
  "mixTitle": "合併產品營收占比",
  "denominator": "2026 第二季合併營收，包含晶碩隱形眼鏡事業",
  "mix": [
    [
      "ABF 載板",
      44.7,
      0
    ],
    [
      "BT 載板",
      38.4,
      1
    ],
    [
      "隱形眼鏡",
      16.9,
      2
    ]
  ],
  "products": [
    {
      "name": "ABF / FCBGA",
      "generation": "覆晶球柵陣列載板",
      "detail": "第二季 ABF 占合併營收 44.7%。官方產品頁說明 FCBGA 封裝平台；高階載板的需求、良率與產能利用率須一起觀察。未披露單一型號收入。",
      "url": "https://www.kinsus.com.tw/en/product/products/technologies/fcbga",
      "image": "wafer",
      "photo": "https://www.kinsus.com.tw/upload/media/product/FCBGA.png",
      "caption": "景碩官方 FCBGA 產品圖"
    },
    {
      "name": "BT 載板",
      "generation": "IC 封裝載板平台",
      "detail": "第二季占合併營收 38.4%；公司產品頁列出不同封裝技術，BT 占比不是單一封裝或單一客戶占比。",
      "url": "https://www.kinsus.com.tw/en/product/products/products_overview",
      "image": "wafer"
    },
    {
      "name": "隱形眼鏡",
      "generation": "晶碩事業",
      "detail": "第二季收入 21.14 億元，占合併營收 16.9%，毛利率 53.0%。此為隱形眼鏡事業，不能歸入半導體載板需求。",
      "url": "https://mopsov.twse.com.tw/nas/STR/318920260824M002.pdf",
      "image": "wafer"
    }
  ],
  "history": [
    [
      "2000 → 2004",
      "2000 年成立，2004 年上市。",
      "https://mopsov.twse.com.tw/nas/STR/318920260824M002.pdf"
    ],
    [
      "2026 Q2",
      "載板營收 103.82 億元；ABF、BT 分列。",
      "https://mopsov.twse.com.tw/nas/STR/318920260824M002.pdf"
    ],
    [
      "2026F → 2027F",
      "第六廠 ABF 月產能規劃由 1,000 萬增至 2,000 萬顆；屬公司預估。",
      "https://mopsov.twse.com.tw/nas/STR/318920260824M002.pdf"
    ]
  ]
},
 "8046":{
  "verifiedDate":"2026-10-03",
  "period": "2026-06-30",
  "mixPeriod": "2026 上半年",
  "source": "https://mopsov.twse.com.tw/nas/STR/804620260826M001.pdf",
  "model": "製造 ABF／BT 載板與電路板，服務網通、運算及消費應用。高階交換器量產與產品組合改善可帶動毛利；應用占比不能當作 ABF／BT 產品占比。",
  "highlights": [
    "第二季營收季增 21.5%，營業利益率 21.4%。",
    "第二季營業利益較上季增加 15.47 億元；公司指出 1.6T 交換器應用載板量產改善產品組合。",
    "上半年營收 247.5 億元，年增 37.2%。下圖為上半年應用別占比，並非第二季產品型號占比。"
  ],
  "metrics": [
    [
      "Q2 營收季增",
      "21.5%"
    ],
    [
      "Q2 營益率",
      "21.4%"
    ],
    [
      "H1 營收",
      "247.5 億"
    ]
  ],
  "mixTitle": "應用別營收占比",
  "denominator": "2026 上半年；公司未提供各 ABF／BT 型號營收占比",
  "mix": [
    [
      "電腦",
      17,
      0
    ],
    [
      "網通",
      49,
      1
    ],
    [
      "消費電子",
      12,
      2
    ],
    [
      "車用",
      6,
      3
    ],
    [
      "AI / HPC",
      16,
      4
    ]
  ],
  "products": [
    {
      "name": "電腦應用",
      "generation": "應用分類，非單一產品",
      "detail": "上半年占 17%。公司規劃高階 AI PC 晶片載板；未提供此型號的已實現營收或個別占比。",
      "url": "https://mopsov.twse.com.tw/nas/STR/804620260826M001.pdf",
      "image": "wafer"
    },
    {
      "name": "網通／1.6T 交換器",
      "generation": "第二季已量產的應用載板",
      "detail": "網通占上半年收入 49%；第二季量產 1.6T 交換器應用 IC 載板。49% 是全部網通應用，不能全部歸屬 1.6T。",
      "url": "https://mopsov.twse.com.tw/nas/STR/804620260826M001.pdf",
      "image": "wafer",
      "photo": "product-assets/nanya-8046.png",
      "caption": "南電官方 IC 載板封裝類型圖"
    },
    {
      "name": "消費電子",
      "generation": "應用分類",
      "detail": "上半年占 12%；公司指出零組件短料限制電腦與消費電子銷售量成長。",
      "url": "https://mopsov.twse.com.tw/nas/STR/804620260826M001.pdf",
      "image": "wafer"
    },
    {
      "name": "車用",
      "generation": "應用分類",
      "detail": "上半年占 6%；公司指出汽車需求疲弱、供應鏈受影響。",
      "url": "https://mopsov.twse.com.tw/nas/STR/804620260826M001.pdf",
      "image": "wafer"
    },
    {
      "name": "AI / HPC",
      "generation": "運算應用分類",
      "detail": "上半年占 16%。ABF 發展方向包括大型 AI 伺服器 ASIC、CPU 與高速交換器載板；新世代開發計畫與已量產項目須分開。",
      "url": "https://mopsov.twse.com.tw/nas/STR/804620260826M001.pdf",
      "image": "wafer",
      "photo": "product-assets/nanya-8046.png",
      "caption": "南電官方 IC 載板封裝類型圖"
    }
  ],
  "history": [
    [
      "1985 → 1997",
      "由南亞塑膠電路板事業，於 1997 年成立獨立公司。",
      "https://mopsov.twse.com.tw/nas/STR/804620260826M001.pdf"
    ],
    [
      "2000 → 2006",
      "2000 年打線載板量產；2001 年覆晶載板；2006 年上市。",
      "https://mopsov.twse.com.tw/nas/STR/804620260826M001.pdf"
    ],
    [
      "2026 Q2",
      "1.6T 交換器應用載板量產。",
      "https://mopsov.twse.com.tw/nas/STR/804620260826M001.pdf"
    ]
  ]
},
 '2330':{
  period:'2026-06-30',source:'https://investor.tsmc.com/english/quarterly-results/2026/q2',
  model:'晶圓代工：替客戶製造晶片，收入由出貨量、製程組合與晶圓價格共同決定。',
  highlights:['營收 12,703.8 億元，季增 12.0%；毛利率 67.7%。','EPS 27.25 元；業外含世界先進股票處分與評價利益 632 億元，不能全視為本業成長。','HPC 占 66%，季增 20%；智慧手機占 22%，季減 4%。'],
  metrics:[['營收','12,703.8 億'],['毛利率','67.7%'],['EPS','27.25 元']],
  mixTitle:'應用平台營收占比',denominator:'合併營收；平台分類並非單一產品型號',
  mix:[['HPC 高效能運算',66,1],['智慧手機',22,2],['物聯網',5,3],['車用',4,4],['消費電子',1,5],['其他',2,6]],
  products:[{name:'N2 / N2P',generation:'2nm 製程家族',detail:'N2 採奈米片電晶體，2025 年第四季量產；N2P 為延伸版本，官網列示預定 2026 年下半年量產。第二季 N2 占晶圓營收 3%，此口徑與上方平台占比不同。',url:'https://www.tsmc.com/english/dedicatedFoundry/technology/logic/l_2nm',image:'wafer',photo:'https://www.tsmc.com/sites/dcom/featured/F20%20%26%20F22.jpg',caption:'官方 N2 生產基地 F20 / F22 圖片'}],
  history:[['1987','成立，採專業晶圓代工模式。','https://investor.tsmc.com/english/fundamentals'],['2018 → 2022','N7、N5、N3 分別於 2018、2020、2022 年量產。','https://www.tsmc.com/english/dedicatedFoundry/technology/logic/l_2nm'],['2025 Q4','N2 量產，製程由 FinFET 推進至奈米片。','https://www.tsmc.com/english/dedicatedFoundry/technology/logic/l_2nm']]
 },
 '2303':{
  period:'2026-06-30',source:'https://www.umc.com/zh-TW/News/press_release/Content/investor/20260729',
  model:'晶圓代工：以邏輯與特殊製程服務通訊、消費與車用晶片；觀察出貨量、稼動率與製程組合。',
  highlights:['營收 687.3 億元，季增 12.6%、年增 17.0%；毛利率 32.5%。','稼動率 85%；晶圓出貨季增 10.6%，通訊與消費需求帶動。','22/28nm 晶圓營收占 37%；7 月交付首批 12 吋矽光子量產晶圓。'],
  metrics:[['營收','687.3 億'],['毛利率','32.5%'],['EPS','3.39 元']],
  mixTitle:'已揭露製程營收占比',denominator:'晶圓營收；其餘為 100% 減已披露 37% 的合併餘額，非單一產品',
  mix:[['22 / 28nm',37,0],['其餘製程（推算餘額）',63,1]],
  products:[{name:'22nm ULP / ULL',generation:'由 28nm 延伸',detail:'超低功耗與超低漏電平台，相容 28nm 設計規則與光罩數量。應用包括 Wi-Fi、藍牙、穿戴與數位電視晶片；收入占比按 22/28nm 合併揭露，不能拆成各型號占比。',url:'https://www.umc.com/zh-TW/Product/technologies/Detail/22nm',image:'wafer'},{name:'其他邏輯與特殊製程',generation:'14nm、40nm、55/65/90nm 等',detail:'提供邏輯、混合訊號與射頻方案；12nm 與 Intel 合作開發，官網預定 2027 年量產，尚不能算成已實現營收。',url:'https://www.umc.com/zh-TW/Product/technologies/Index/logic',image:'wafer'}],
  history:[['1980','公司成立。','https://www.umc.com/en/Milestone/UMC_milestone'],['1995','轉型純晶圓代工，8 吋廠投產。','https://www.umc.com/en/Milestone/UMC_milestone'],['2026 Q2 / 7月','22/28nm 占 37%；首批 12 吋矽光子量產交付。','https://www.umc.com/zh-TW/News/press_release/Content/investor/20260729']]
 },
 '2454':{
  period:'2026-06-30',source:'https://www.mediatek.com/hubfs/MediaTek%20Assets/Pdfs/Quarterly%20Earnings%20Release/2026/Quarterly%20Earnings%20Release-2026Q2/Prepared%20remarks.pdf',
  model:'IC 設計：設計運算與連線晶片、委外製造，靠平台市占、產品單價與客戶導入擴大收入。',
  highlights:['營收 1,522 億元，季增 2.0%、年增 1.2%；毛利率 46.2%。','智慧裝置平台占 53%，年增 26%；手機占 41%，年減 20%。','EPS 15.28 元；營業利益年減 22.2%，營收成長尚未等幅轉成獲利。'],
  metrics:[['營收','1,522 億'],['毛利率','46.2%'],['EPS','15.28 元']],
  mixTitle:'產品事業群營收占比',denominator:'合併營收；事業群占比不等於單一晶片占比',
  mix:[['手機平台',41,0],['智慧裝置平台',53,1],['電源管理 IC',6,2]],
  products:[{name:'天璣 9500',generation:'第三代 3nm / NPU 990',detail:'8 核心 CPU，支援 LPDDR5X 10667 與 4 通道 UFS 4.1；NPU 990 用於裝置端 AI。此為產品代表，不代表全部手機事業營收。',url:'https://www.mediatek.com/zh-tw/products/smartphones/mediatek-dimensity-9500',image:'soc',photo:'product-assets/mediatek-9500.png',caption:'聯發科官方天璣 9500 產品圖'},{name:'智慧裝置平台',generation:'連線、運算、車用等平台',detail:'第二季季增 19%、年增 26%；官方指出連線、運算與車用市占增長及電視 SoC 的 DRAM 含量貢獻。資料中心 ASIC 的未來目標仍屬預期，未併入已實現產品占比。',url:'https://www.mediatek.com/investor-relations/financial-information',image:'soc'},{name:'電源管理 IC',generation:'電腦與資料中心電源方案',detail:'第二季季增 11%、年增 6%，公司歸因於電腦與資料中心業務市占提升；未揭露各型號營收，故不分配型號占比。',url:'https://www.mediatek.com/investor-relations/financial-information',image:'soc'}],
  history:[['1997','成立，採無晶圓廠 IC 設計模式。','https://www.mediatek.com/ja-jp/press-room/mediatek-inc-announces-tender-offer-for-mstar-semiconductor-inc'],['2014','晨星合併擴大產品組合。','https://corp.mediatek.com/investor-relations/investor-relation-news/2014-q1-financial-results'],['2026 Q2','智慧裝置平台占 53%，超過手機事業。','https://www.mediatek.com/hubfs/MediaTek%20Assets/Pdfs/Quarterly%20Earnings%20Release/2026/Quarterly%20Earnings%20Release-2026Q2/Prepared%20remarks.pdf']]
 }
};
productDisclosure['2330'].products.push({"name": "HPC 高效能運算", "generation": "應用平台分類", "detail": "第二季占合併營收 66%，季增 20%。此為應用平台，不能視為單一 GPU、客戶或製程占比。", "url": "https://investor.tsmc.com/english/quarterly-results/2026/q2", "image": "wafer"});
productDisclosure['2330'].products.push({"name": "智慧手機", "generation": "應用平台分類", "detail": "第二季占合併營收 22%，季減 4%。此為手機應用平台，不等於特定手機晶片型號。", "url": "https://investor.tsmc.com/english/quarterly-results/2026/q2", "image": "wafer"});
productDisclosure['2330'].products.push({"name": "物聯網", "generation": "應用平台分類", "detail": "第二季占合併營收 5%；未按各型號揭露收入。", "url": "https://investor.tsmc.com/english/quarterly-results/2026/q2", "image": "wafer"});
productDisclosure['2330'].products.push({"name": "車用", "generation": "應用平台分類", "detail": "第二季占合併營收 4%；應用收入與特定製程收入採不同分類。", "url": "https://investor.tsmc.com/english/quarterly-results/2026/q2", "image": "wafer"});
productDisclosure['2330'].products.push({"name": "消費電子", "generation": "應用平台分類", "detail": "第二季占合併營收 1%；不推測個別產品型號收入。", "url": "https://investor.tsmc.com/english/quarterly-results/2026/q2", "image": "wafer"});
productDisclosure['2330'].products.push({"name": "其他", "generation": "應用平台分類", "detail": "第二季占合併營收 2%；公司合併的其他平台分類。", "url": "https://investor.tsmc.com/english/quarterly-results/2026/q2", "image": "wafer"});
const productSelections=new Map();
const productColors=['#51b8c9','#df9d4d','#9377cf','#71b18e','#e47d87','#849baa'];
function productSource(url,label){return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`}
function productPie(d,co){
 if(!d.mix?.length||Math.abs(d.mix.reduce((s,x)=>s+x[1],0)-100)>.1)return '';
 let angle=-Math.PI/2;const selected=productSelections.get(co.symbol)||0;
 const paths=d.mix.map(([name,value,index],i)=>{const end=angle+value/100*2*Math.PI,x=100+83*Math.cos(angle),y=100+83*Math.sin(angle),ex=100+83*Math.cos(end),ey=100+83*Math.sin(end),path=`M100 100 L${x} ${y} A83 83 0 ${value>50?1:0} 1 ${ex} ${ey} Z`;angle=end;return `<path d="${path}" fill="${productColors[i%6]}" role="button" tabindex="0" aria-label="${esc(name)} ${value}%，查看產品" data-product-select="${index}" class="${index===selected?'selected':''}"><title>${esc(name)} ${value}%</title></path>`}).join('');
 return `<section class="product-mix"><h3>${esc(d.mixTitle)}</h3><small>${esc(d.mixPeriod||d.period)} · ${esc(d.denominator)}</small><div class="product-mix-grid"><svg viewBox="0 0 200 200" aria-label="${esc(d.mixTitle)}">${paths}</svg><div class="product-legend">${d.mix.map(([name,value,index],i)=>`<button data-product-select="${index}" aria-pressed="${index===selected}"><i style="background:${productColors[i%6]}"></i><span>${esc(name)}</span><b>${value}%</b></button>`).join('')}</div></div>${productSource(d.source,'占比原始揭露')}</section>`;
}
function latestQuarterProductBrief(co){
 const defs=[['revenue','營收','億','growth'],['grossMargin','毛利率','%','margin'],['eps','EPS','元','growth']];
 const data=defs.map(([key,label,unit,kind])=>({key,label,unit,kind,...financeCardData(co,key)})).filter(d=>d.basis==='季度'&&d.rows.length);
 const date=data.map(d=>d.rows.at(-1).date).sort().at(-1);if(!date)return '';
 return `<section class="product-quarter"><h3>最新已取得季度 · ${esc(date)}</h3><div class="product-quarter-metrics">${data.filter(d=>d.rows.at(-1).date===date).map(d=>{const last=d.rows.at(-1),y=financeChange(d.rows,4,d.kind),q=financeChange(d.rows,1,d.kind),u=d.kind==='margin'?'百分點':'%';return `<div><small>${d.label}</small><b>${decimal(last.value,2)}${d.unit}</b><small>${finite(q)?'季 '+decimal(q,1)+u:''} ${finite(y)?'年 '+decimal(y,1)+u:''}</small></div>`}).join('')}</div>${productSource('https://finance.yahoo.com/quote/'+encodeURIComponent(co.yahoo)+'/financials/','財務來源：Yahoo Finance')}<small>季度數據摘要；不代替完整法說會與財報附註。</small></section>`;
}
function productDetail(d,index){
 const p=d.products[index]||d.products[0];return `<div class="product-detail"><figure><img src="${p.photo||'product-assets/'+p.image+'.svg'}" alt="${esc(p.caption||p.name+' 技術示意圖')}" loading="lazy" data-product-image="${p.image}"><figcaption>${esc(p.caption||'技術示意圖 · 非實物照片')}</figcaption></figure><div><small>產品／技術名稱與世代</small><h3>${esc(p.name)}</h3><b>${esc(p.generation)}</b><p>${esc(p.detail)}</p>${productSource(p.url,'官方產品細節')}</div></div>`;
}
function companyProductReport(co){
 const d=productDisclosure[co.symbol],c=chain.find(c=>c.id===co.groupId);
 if(!d)return `<article class="company-product-report product-research" data-product-company="${esc(co.symbol)}"><h3>公司做什麼</h3><p data-business-description>${esc(companyPosition(c,co)||'正在取得'+co.name+'的公開主要經營業務。')}</p>${latestQuarterProductBrief(co)}<small>此公司的產品占比與世代尚未完成官方來源核對，暫不繪製推測圓餅圖。</small></article>`;
 const selected=productSelections.get(co.symbol)||0;
 return `<article class="company-product-report product-research" data-product-company="${esc(co.symbol)}"><h3>公司做什麼</h3><p class="product-business">${esc(d.model)}</p><section class="product-quarter"><h3>最新已核對季報 · ${d.period}</h3><div class="product-quarter-metrics">${d.metrics.map(([label,value])=>`<div><small>${label}</small><b>${value}</b></div>`).join('')}</div><ul>${d.highlights.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>${productSource(d.source,'官方季報／法說會')}<small>來源核對 ${d.verifiedDate||productDisclosureDate}</small></section>${productPie(d,co)}<div class="product-tabs">${d.products.map((p,i)=>`<button data-product-select="${i}" aria-pressed="${selected===i}">${esc(p.name)}</button>`).join('')}</div><div data-product-detail>${productDetail(d,selected)}</div><details class="product-history" open><summary>發展路徑 · ${d.history.length} 個里程碑</summary><ol>${d.history.map(([year,text,url])=>`<li><b>${esc(year)}</b><span>${esc(text)}</span>${productSource(url,'來源')}</li>`).join('')}</ol></details></article>`;
}
function chooseCompanyProduct(button){
 const root=button.closest('[data-product-company]');if(!root)return;const d=productDisclosure[root.dataset.productCompany],index=Number(button.dataset.productSelect);if(!d?.products[index])return;
 productSelections.set(root.dataset.productCompany,index);root.querySelector('[data-product-detail]').innerHTML=productDetail(d,index);
 root.querySelectorAll('[data-product-select]').forEach(b=>{const active=Number(b.dataset.productSelect)===index;b.classList.toggle('selected',active);if(b.tagName.toLowerCase()==='button')b.setAttribute('aria-pressed',String(active))});
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-product-select]');if(b)chooseCompanyProduct(b)});
document.addEventListener('keydown',e=>{const b=e.target.closest('path[data-product-select]');if(b&&['Enter',' '].includes(e.key)){e.preventDefault();chooseCompanyProduct(b)}});
document.addEventListener('error',e=>{const img=e.target;if(img.matches?.('img[data-product-image]')&&!img.dataset.fallback){img.dataset.fallback='1';img.src='product-assets/'+img.dataset.productImage+'.svg';img.nextElementSibling.textContent='技術示意圖 · 官方照片未載入'}},true);
