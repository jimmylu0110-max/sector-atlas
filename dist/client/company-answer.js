/* Source-backed explanations with a lightweight external company lookup. */
const researchedCompanyExplanations={
 '3592':{
 explanation:'瑞鼎設計螢幕裡的晶片，不是製造整台螢幕。顯示驅動 IC 像畫面的指揮器，把影像資料變成電訊號，控制每個像素的亮度與顏色。觸控 IC 判斷手指碰哪裡；TCON 安排畫面更新順序；電源管理 IC 幫零件穩定供電。',
 theme:'可追蹤 AMOLED 手機、智慧手錶與車用顯示。AMOLED 是像素自己發光的螢幕；規格升級可能提高晶片需求，但仍要看出貨、產品組合及毛利率，不能直接當作今日漲因。',
 history:'2003年成立，初期做液晶顯示器驅動與控制晶片。2014年起投入中小型 AMOLED 驅動晶片，逐步降低對單一客戶及大型面板的依賴。2019年合併達宙科技，2022年在證交所上市。',
 sources:['https://www.rad-ic.com/zh-TW/about/raydium','https://www.rad-ic.com/zh-TW/about/history','https://www.sipa.gov.tw/file/20220601154910.pdf'],checkedAt:'2026-10-18'
 }
};
const companyAnswerTimelineBase=companyTimelineMarkup;
companyTimelineMarkup=function(co){const d=researchedCompanyExplanations[co.symbol];return d?`<section class="company-timeline company-narrative"><h3>題材與歷史</h3><div class="company-narrative-body"><h4>1. 說明</h4><p>${esc(d.explanation)}</p><h4>2. 題材</h4><p>${esc(d.theme)}</p><h4>3. 發展史</h4><p>${esc(d.history)}</p></div><details><summary>公開資料 · ${esc(d.checkedAt)}</summary>${d.sources.map((s,i)=>timelineSource(s,'資料 '+(i+1))).join(' · ')}</details></section>`:companyAnswerTimelineBase(co)};
function companyExternalLookup(co){
 const query=`${co.name} ${co.symbol} 主要產品 用白話解釋 題材 公司發展史`;
 return `<div class="company-external-lookup"><a href="https://www.google.com/search?q=${encodeURIComponent(query)}" target="_blank" rel="noopener">到 Google 查這家公司 ↗</a></div>`;
}
companyProductReport=function(co){return `<article class="company-product-report company-development-report" data-product-company="${esc(co.symbol)}">${companyRevenuePie(co)}${companyTimelineMarkup(co)}${companyExternalLookup(co)}</article>`};
