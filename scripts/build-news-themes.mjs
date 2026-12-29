// 新聞題材 → 產業地圖：每次抓完新聞後執行。
// 公司名稱出現在新聞標題、且同一則標題提到某題材關鍵字，就記一筆證據；
// 45 天內有 2 則以上（不同媒體或不同日期），或標題明寫「XX題材／概念股」，就把公司「暫時」加入該產業節點；60 天沒有新證據自動移除。
// 一則標題同時點名 3 家以上公司（法人買賣超、漲跌幅排行之類的清單）不採計，避免誤判。
import fs from 'node:fs';import '../dist/client/news-quality.js';
const NQ=globalThis.newsQuality;
const OUT='dist/client/data/news-themes.json',STATE='state/news-themes-evidence.json',WINDOW=45,KEEP=60;
const THEMES=[
 ['optics','光通訊',/光通訊|光通|光收發|光模組|VCSEL|光電二極體|雷射二極體|光纖/i],
 ['ref-silicon-photonics','矽光子／CPO',/矽光子|CPO|共同封裝光學/i],
 ['ref-satellite','低軌衛星',/低軌|衛星|星鏈|Starlink/i],
 ['ref-epc','EPC／廠務工程',/廠務|無塵室|潔淨室|潔淨管|特殊氣體|機電統包|EPC/i],
 ['ref-water','水資源工程／環保',/水資源|海水淡化|再生水|廢水|水處理/],
 ['liquid-cooling','液冷',/液冷|水冷板|冷板|CDU|浸沒式/i],
 ['thermal','散熱',/散熱|均熱片|熱導管|風扇/],
 ['ref-defense','國防軍工',/軍工|國防|無人機|國艦國造|軍品/],
 ['heavy-electric','重電／配電',/重電|變壓器|配電盤|電網/],
 ['dc-bbu','BBU 電池備援',/BBU|電池備援/i],
 ['dc-psu','伺服器電源',/電源供應器|HVDC|800V/i],
 ['memory','記憶體',/記憶體|DRAM|NAND|HBM/i],
 ['semi-cowos','CoWoS／先進封裝',/CoWoS|先進封裝|2\.5D|SoIC/i],
 ['ref-substrate','IC 載板',/ABF|載板/i],
 ['ref-testing','IC 測試介面',/探針卡|測試介面|測試座|老化測試|burn-?in/i],
 ['equipment','半導體設備',/半導體設備|濕製程|蝕刻設備|量測設備|CVD|PVD/i],
 ['ref-silicon-wafer','矽晶圓／化合物半導體',/矽晶圓|碳化矽|SiC|氮化鎵|GaN/i],
 ['ref-asic','客製 ASIC',/ASIC|客製化晶片|矽智財/i],
 ['server','AI 伺服器',/AI伺服器|AI 伺服器|GB200|GB300|Rubin|機櫃/i],
 ['ref-network-equipment','交換器／網通',/交換器|網通|Wi-?Fi ?7|乙太網/i],
 ['ref-cnc','工具機／自動化',/工具機|CNC|機器人|自動化/i],
 ['ref-container-shipping','貨櫃航運',/貨櫃|SCFI|運價/i],
 ['ref-solar','太陽能',/太陽能/],['ref-wind','離岸風電',/風電/],['ref-charging','充電基礎設施',/充電樁|充電站/],
 ['ref-cybersecurity','資安',/資安/],['ccl','銅箔基板',/銅箔基板|CCL/i],['pcb-board','PCB／HDI',/PCB|HDI|電路板/i],
];
const dir=JSON.parse(fs.readFileSync('dist/client/stock-directory.json','utf8')).rows||[],byCode=new Map(dir.map(r=>[r.symbol,r]));
const names=dir.filter(r=>r.name&&r.name.length>=2).map(r=>r.name);
const heads=JSON.parse(fs.readFileSync('dist/client/data/news/headlines.json','utf8')).rows||{};
let prev={};try{prev=JSON.parse(fs.readFileSync(STATE,'utf8'))||{}}catch{}
const today=new Date().toISOString().slice(0,10),ago=d=>(Date.parse(today)-Date.parse(d))/864e5;
const evidence={};
// 人工排除：新聞把公司連到不符本業的板塊（6199 天品的液冷潔淨不是伺服器組裝）
const BLOCK={'6199':['server']};
// 不採計的標題：①公司本身是資安事件受害者（遭駭、個資外洩），不代表它做資安生意；②論壇／討論區貼文（散戶閒聊，不是新聞）。
const VICTIM=/受駭|遭駭|被駭|遭殃|(爆|爆發|發生|驚傳|公告|傳出|證實)資安事件|資安事件應變|遭.{0,6}攻擊|(違法|未授權|未經授權)存取|(個資|資料).{0,6}外洩|勒索軟體攻擊/;
const FORUM=/股市爆料同學會|討論牆|熱門話題｜|PTT|Mobile01/;
const skipTitle=(gid,t,pub='')=>FORUM.test(t)||FORUM.test(pub)||(gid==='ref-cybersecurity'&&VICTIM.test(t));
// 舊證據保留到 KEEP 天
for(const [sym,groups] of Object.entries(prev))for(const [gid,list] of Object.entries(groups)){if(BLOCK[sym]?.includes(gid))continue;const keep=list.filter(x=>ago(x.date)<=KEEP&&!skipTitle(gid,x.title,x.publisher));if(keep.length)((evidence[sym]??={})[gid]=keep)}
for(const [code,entry] of Object.entries(heads)){
 const co=byCode.get(code);if(!co)continue;
 for(const h of entry.rows||[]){
  const title=String(h.title||'').replace(/\s-\s[^-]+$/,'');if(!title.includes(co.name)||!h.date||ago(h.date)>KEEP)continue;
  const others=names.filter(n=>n!==co.name&&!co.name.includes(n)&&!n.includes(co.name)&&title.includes(n)).length;if(others>=2)continue;
  if(/買賣超|漲幅排行|跌幅排行|週轉率|成交量排行|注意股|處置股/.test(title))continue;
  const plain=title.split(co.name).join('＊');
  for(const [gid,label,re] of THEMES){if(!re.test(plain)||BLOCK[code]?.includes(gid)||skipTitle(gid,title,h.publisher||''))continue;const list=((evidence[code]??={})[gid]??=[]);if(!list.some(x=>x.title===h.title))list.push({title:h.title,date:h.date,publisher:h.publisher||'',url:h.source||''})}
 }
}
const rows={};
for(const [code,groups] of Object.entries(evidence))for(const [gid,list] of Object.entries(groups)){
 list.sort((a,b)=>b.date.localeCompare(a.date));groups[gid]=list.slice(0,8);
 const recent=list.filter(x=>ago(x.date)<=WINDOW),pubs=new Set(recent.map(x=>x.publisher||x.title)),dates=new Set(recent.map(x=>x.date));
 const explicit=recent.some(x=>{const m=String(x.title).match(/([^，。、\s]{0,12})(題材|概念股|概念)/);return m&&THEMES.find(t=>t[0]===gid)[2].test(m[1]+m[2])});
 if(recent.length>=2&&(pubs.size>=2||dates.size>=2)||explicit){const co=byCode.get(code);(rows[gid]??=[]).push({symbol:code,name:co.name,yahoo:co.yahoo,exchange:co.exchange,market:'TW',count:recent.length,last:recent[0].date,theme:THEMES.find(t=>t[0]===gid)?.[1]||gid,samples:recent.slice(0,3).map(x=>({title:x.title,date:x.date,publisher:x.publisher}))})}
}
fs.mkdirSync('state',{recursive:true});fs.writeFileSync(STATE,JSON.stringify(evidence));
fs.writeFileSync(OUT,JSON.stringify({updatedAt:new Date().toISOString(),rule:`近${WINDOW}天標題同時提到公司與題材 ≥2 則（不同媒體或日期），或標題明寫「某某題材／概念股」；清單型標題不計；${KEEP}天無新證據自動移除`,rows}));
console.log('news themes:',Object.entries(rows).map(([g,l])=>g+':'+l.length).join(' '));
// ---- 產業新聞摘要：每家公司近 21 天較重要的新聞標題（去掉論壇、K 棒閒聊、清單型標題）＋重大訊息，給產業 K 線下方「板塊重要新聞」用 ----
{
 // 過濾、合併重複、標籤、澄清比對都用網頁同一份規則（dist/client/news-quality.js）；w 越大越重要（含新舊），k＝事實／預測，c＝公司已澄清，g＝公告重點
 const important=/營收|財報|EPS|毛利|擴產|訂單|接單|合約|併購|合併|收購|取得|處分|投資|新廠|量產|轉型|認證|股利|展望|獲利|虧損|庫藏股|減資|增資|公司債|董事長|總經理|資安|停工|火災|澄清/;
 const routine=/背書|資金貸與|使用權資產|競業|結構性存款|理財|基金|更正|補充公告|法人說明會|受益憑證|債券/;
 let ann={};try{ann=JSON.parse(fs.readFileSync('dist/client/data/news/announcements.json','utf8')).rows||{}}catch{}
 const digest={},now=Date.now();
 for(const [code,entry] of Object.entries(heads)){const co=byCode.get(code);if(!co)continue;
  const t=NQ.tidy((entry.rows||[]).filter(h=>h.date&&ago(h.date)<=21&&String(h.title).includes(co.name)),{name:co.name,ann:ann[code],now,max:4});
  const list=t.rows.map(h=>({t:NQ.strip(h.title),d:h.date,p:h.publisher||'',u:String(h.source||'').replace('https://news.google.com/rss/articles/','g:').replace(/\?oc=5$/,''),w:+NQ.weight(h,now).toFixed(1),...(h.kind?{k:h.kind}:{}),...(h.clar?{c:h.clar.date}:{})}));
  if(list.length)digest[code]=list}
 for(const [code,list] of Object.entries(ann)){const co=byCode.get(code);if(!co)continue;const pick=list.filter(a=>ago(a.date)<=21&&important.test(a.title)&&!routine.test(a.title)).slice(0,2).map(a=>{const g=NQ.points(a.title,a.detail).slice(0,2).map(x=>x.join(' ')).join('・').slice(0,90);return {t:a.title.replace(/\s+/g,' '),d:a.date,p:'重大訊息',u:'',w:+(5.5-ago(a.date)*.45).toFixed(1),k:'事實',...(g?{g}:{})}});if(pick.length)digest[code]=[...(digest[code]||[]),...pick].slice(0,5)}
 fs.writeFileSync('dist/client/data/news-digest.json',JSON.stringify({updatedAt:new Date().toISOString(),rows:digest}));
 console.log('news digest companies',Object.keys(digest).length);
}
