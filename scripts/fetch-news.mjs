// News for the site, fetched from GitHub Actions (Google and TPEx refuse Cloudflare Worker locations).
// 1) Official material announcements (重大訊息) for all listed/OTC companies.
// 2) Google News headlines for the stocks people are most likely to open (top of the daily tiers).
// Usage: node scripts/fetch-news.mjs [maxStocks=300]
import fs from 'node:fs';import path from 'node:path';import '../dist/client/news-quality.js';
const NQ=globalThis.newsQuality;
const dir='dist/client/data/news',maxStocks=Number(process.argv[2])||300;fs.mkdirSync(dir,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ua={'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36','accept-language':'zh-TW,zh;q=0.9'};
async function get(url,type='json'){for(let a=0;a<3;a++){try{const r=await fetch(url,{headers:{...ua,accept:type==='json'?'application/json':'application/rss+xml,application/xml'},signal:AbortSignal.timeout(25000)});if(r.ok)return type==='json'?await r.json():await r.text();console.log('HTTP',r.status,url.slice(0,120))}catch(e){console.log('ERR',e.message,url.slice(0,120))}await sleep(4000*(a+1))}return null}
const now=Date.now(),toIso=v=>{const t=String(v||'').replace(/\D/g,'');if(t.length===7)return String(1911+Number(t.slice(0,3)))+'-'+t.slice(3,5)+'-'+t.slice(5,7);if(t.length===8)return t.slice(0,4)+'-'+t.slice(4,6)+'-'+t.slice(6,8);return null};
// ---- 1) announcements ----
const annFile=path.join(dir,'announcements.json');let ann={};try{ann=JSON.parse(fs.readFileSync(annFile,'utf8')).rows||{}}catch{}
let added=0;
// 說明超過 400 字的公告：完整說明另存 data/news/full/<代號後兩碼>.json，打開個股時才下載。
const fullDir=path.join(dir,'full'),fulls={};fs.mkdirSync(fullDir,{recursive:true});for(const f of fs.readdirSync(fullDir))if(/^\d\d\.json$/.test(f)){try{Object.assign(fulls,JSON.parse(fs.readFileSync(path.join(fullDir,f),'utf8')))}catch{}}
for(const [url,ex] of [['https://openapi.twse.com.tw/v1/opendata/t187ap04_L','TWSE'],['https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap04_O','TPEx']]){
 const list=await get(url);if(!Array.isArray(list)){console.log('announcements unavailable',ex);continue}
 for(const r of list){const code=String(r['公司代號']??r.SecuritiesCompanyCode??'').trim();if(!/^\d{4}$/.test(code))continue;
  const date=toIso(r['發言日期']??r.Date??r['出表日期']),time=String(r['發言時間']??r.Time??'').replace(/\D/g,'').padStart(6,'0'),title=String(r['主旨']??r['主旨 ']??r.Subject??'').trim();if(!date||!title)continue;
  const detail=String(r['說明']??r.Description??'').replace(/\s+/g,' ').trim(),id=date+time+title.slice(0,40),listA=ann[code]??=[];if(detail.length>400)fulls[code+':'+id]=detail.slice(0,4000);
  if(!listA.some(x=>x.id===id)){listA.push({id,date,time:time.slice(0,2)+':'+time.slice(2,4),title,detail:detail.slice(0,400),exchange:ex});added++}}
 await sleep(1500);
}
const cutoff=new Date(now-21*864e5).toISOString().slice(0,10);for(const [code,list] of Object.entries(ann)){ann[code]=list.filter(x=>x.date>=cutoff).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time)).slice(0,30);if(!ann[code].length)delete ann[code]}
{const shards={};for(const [code,list] of Object.entries(ann))for(const x of list){const k=code+':'+x.id;if(fulls[k]){x.more=1;(shards[code.slice(-2)]??={})[k]=fulls[k]}else delete x.more}
 for(let i=0;i<100;i++){const n=String(i).padStart(2,'0'),f=path.join(fullDir,n+'.json');if(shards[n])fs.writeFileSync(f,JSON.stringify(shards[n]));else if(fs.existsSync(f))fs.rmSync(f)}}
fs.writeFileSync(annFile,JSON.stringify({updatedAt:new Date().toISOString(),source:'公開資訊觀測站 重大訊息（TWSE／TPEx OpenAPI）',rows:ann}));console.log('announcements added',added,'companies',Object.keys(ann).length);
// ---- 2) headlines ----
const directory=JSON.parse(fs.readFileSync('dist/client/stock-directory.json','utf8')).rows||[],byYahoo=new Map(directory.map(r=>[r.yahoo,r]));
let wanted=[];try{const t=await get('https://sector-atlas.jimmylu0110.workers.dev/api/daily-tiers');const rows=Object.entries(t?.rows||{});
 wanted=rows.filter(([,r])=>Number.isInteger(r.tr)&&r.tr<=200||Number.isInteger(r.cr)&&r.cr<=100||Number.isFinite(r.ls)&&r.ls>=85).sort((a,b)=>(a[1].tr??999)-(b[1].tr??999)).map(([s])=>s)}catch{}
wanted=[...new Set(wanted)].filter(s=>byYahoo.has(s)).slice(0,maxStocks);
// 有人開了新聞通知的自選股，一定要抓（不受前 300 名限制）。
try{const n=await get('https://sector-atlas.jimmylu0110.workers.dev/api/notify-symbols');wanted=[...new Set([...(n?.symbols||[]).filter(s=>byYahoo.has(s)),...wanted])]}catch{}
const headFile=path.join(dir,'headlines.json');let heads={};try{heads=JSON.parse(fs.readFileSync(headFile,'utf8')).rows||{}}catch{}
const text=v=>String(v||'').replace(/<!\[CDATA\[|\]\]>/g,'').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').trim();
let ok=0,fail=0;
for(const sym of wanted){const co=byYahoo.get(sym),q=encodeURIComponent(co.name+' '+co.symbol+' when:30d');
 const xml=await get(`https://news.google.com/rss/search?q=${q}&hl=zh-TW&gl=TW&ceid=TW:zh-Hant`,'xml');await sleep(700);
 if(!xml||!xml.includes('<rss')){fail++;continue}ok++;
 const items=[];for(const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)){const it=m[1],f=k=>text(it.match(new RegExp('<'+k+'(?:\\s[^>]*)?>([\\s\\S]*?)<\\/'+k+'>'))?.[1]),title=f('title'),link=f('link'),time=Date.parse(f('pubDate'));
  if(!title.includes(co.name)||!Number.isFinite(time)||now-time>30*864e5||!/^https:\/\//.test(link)||items.some(x=>x.title===title))continue;items.push({title,source:link,publisher:f('source'),date:new Date(time+8*3600e3).toISOString().slice(0,10),time})}
 // 有內容的最多留 12 則；低價值的另留 5 則並標記 lo（題材判斷仍會看，網頁與通知不顯示）；du＝和更早一則是同一件事
 items.sort((a,b)=>a.time-b.time);const first=[];for(const it of items){if(NQ.isLow(it.title,it.publisher)){it.lo=1;continue}const g=NQ.grams(NQ.core(it.title,co.name));if(first.some(x=>it.time-x.time<4*864e5&&NQ.same(x.g,g)))it.du=1;else first.push({time:it.time,g})}
 const newest=items.reverse(),good=newest.filter(x=>!x.lo),uniq=good.filter(x=>!x.du).slice(0,12),dup=good.filter(x=>x.du).slice(0,4),low=newest.filter(x=>x.lo).slice(0,5);
 heads[co.symbol]={fetchedAt:new Date().toISOString(),rows:[...uniq,...dup,...low].sort((a,b)=>b.time-a.time)}}
for(const [code,v] of Object.entries(heads))if(now-Date.parse(v.fetchedAt)>7*864e5)delete heads[code];
fs.writeFileSync(headFile,JSON.stringify({updatedAt:new Date().toISOString(),source:'Google News RSS（GitHub 定時抓取）',rows:heads}));console.log('headlines ok',ok,'failed',fail,'stocks kept',Object.keys(heads).length);
// ---- 3) broker target prices from today's news headlines ----
// Only named institutions with an explicit price in the headline/snippet are taken; the date is the
// report (news) date, not the research report date. Prices far from the latest close are rejected.
try{
 const brokers=[['摩根士丹利',/摩根士丹利|大摩/],['摩根大通',/摩根大通|小摩/],['高盛',/高盛/],['美銀',/美銀/],['花旗',/花旗/],['瑞銀',/瑞銀/],['麥格理',/麥格理/],['野村',/野村/],['里昂',/里昂/],['滙豐',/[滙匯]豐/],['德意志',/德意志|德銀/],['巴克萊',/巴克萊/],['杰富瑞',/杰富瑞/],['伯恩斯坦',/伯恩斯坦/],['瑞穗',/瑞穗/],['大和',/大和/],['凱基',/凱基/],['元大',/元大/],['富邦',/富邦/],['國泰',/國泰/],['群益',/群益/],['永豐',/永豐/],['統一',/統一投顧|統一證/],['兆豐',/兆豐/],['第一金',/第一金/],['華南永昌',/華南永昌|華南投顧/],['玉山',/玉山/],['台新',/台新/],['康和',/康和/],['宏遠',/宏遠/],['新光',/新光投顧/],['中信',/中信投顧|中信證/],['國票',/國票/],['日盛',/日盛/]];
 const targetsFile='dist/client/institution-targets-data.json';let tdata={targets:{}};try{tdata=JSON.parse(fs.readFileSync(targetsFile,'utf8'))}catch{}
 const latestDay=fs.readdirSync('dist/client/data/days').filter(f=>/^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().at(-1),closes={};
 try{for(const [s,r] of Object.entries(JSON.parse(fs.readFileSync('dist/client/data/days/'+latestDay,'utf8')).quotes||{}))closes[s]=r[3]}catch{}
 const names=directory.filter(r=>r.name&&r.name.length>=2).sort((a,b)=>b.name.length-a.name.length);
 const items=[];
 for(const q of ['目標價 when:3d','目標價 上修 when:3d','目標價 下修 when:3d','喊 目標價 when:3d','調升 目標價 when:3d']){
  const xml=await get(`https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=zh-TW&gl=TW&ceid=TW:zh-Hant`,'xml');await sleep(800);if(!xml)continue;
  for(const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)){const it=m[1],f=k=>text(it.match(new RegExp('<'+k+'(?:\\s[^>]*)?>([\\s\\S]*?)<\\/'+k+'>'))?.[1]),title=f('title'),link=f('link'),time=Date.parse(f('pubDate'));if(title&&Number.isFinite(time)&&!items.some(x=>x.title===title))items.push({title,link,time,desc:f('description')})}}
 let added=0;const changes=[];
 for(const it of items){
  const title=it.title.replace(/\s+-\s+[^-]+$/,'');// drop " - publisher"
  const priceM=title.match(/目標價[^0-9]{0,10}([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]+)?|[0-9]+(?:\.[0-9]+)?)\s*元/);if(!priceM)continue;
  const price=Number(priceM[1].replace(/,/g,''));if(!(price>0))continue;
  const co=names.find(r=>title.includes(r.name)&&(r.name.length>=3||title.includes(r.symbol)));if(!co)continue;
  // the broker must be named outside the company name (元大金 ≠ 元大投顧)
  const rest=title.split(co.name).join('　'),broker=brokers.find(([,re])=>re.test(rest));if(!broker)continue;
  // one stock and one broker per headline only; skip headlines naming several companies
  if(names.filter(r=>r.name!==co.name&&r.name.length>=2&&title.includes(r.name)&&!co.name.includes(r.name)).length)continue;
  const close=closes[co.yahoo];if(Number.isFinite(close)&&(price<close*0.35||price>close*3))continue;
  const date=new Date(it.time+8*3600e3).toISOString().slice(0,10),action=/上修|調升|調高|上調|升至|拉高/.test(title)?'上修':/下修|調降|調低|下調|降至/.test(title)?'下修':/維持|重申|續喊/.test(title)?'維持':'首次／未標示';
  const list=tdata.targets[co.yahoo]??=[],prev=list.filter(x=>x.institution===broker[0]).sort((a,b)=>b.date.localeCompare(a.date))[0];
  if(prev&&prev.date>=date&&prev.price===price)continue;if(prev&&prev.date>date)continue;
  if(list.some(x=>x.institution===broker[0]&&x.date===date&&x.price===price))continue;
  list.push({institution:broker[0],price,date,source:it.link,sourceType:'媒體轉述',dateType:'報導日期',currency:'TWD',action,previous:prev?.price??null,headline:title.slice(0,120),auto:true});
  list.sort((a,b)=>b.date.localeCompare(a.date));tdata.targets[co.yahoo]=list.slice(0,20);added++;changes.push(`${co.name}(${co.symbol}) ${broker[0]} ${prev?prev.price+'→':''}${price} ${action} ${date}`);
 }
 if(added){tdata.checkedAt=new Date(now+8*3600e3).toISOString().slice(0,10);fs.writeFileSync(targetsFile,JSON.stringify(tdata,null,2))}
 console.log('target headlines',items.length,'added',added);for(const c of changes)console.log('  target',c);
}catch(e){console.log('targets failed',e.message)}
// ---- 4) 總體／大盤重大新聞（網站上方「新聞」按鈕） ----
try{
 const MACRO=[['台股大盤','台股 大盤 加權指數'],['美股','美股 收盤 道瓊 那斯達克'],['利率／聯準會','聯準會 Fed 利率'],['央行／匯率','央行 新台幣 匯率'],['貿易／關稅','關稅 貿易 川普'],['經濟數據','出口 GDP 景氣 經濟數據'],['AI／科技大廠','輝達 台積電 AI 法說'],['地緣政治','地緣政治 台海 戰爭']];
 const noise=/股市爆料同學會|討論|PTT|Dcard|個股概覽|K 棒在說什麼|即時新聞】.*\(\d{4}\)|直播|影音|懶人包/;
 const seen=new Set(),out=[];
 for(const [tag,q] of MACRO){const xml=await get(`https://news.google.com/rss/search?q=${encodeURIComponent(q+' when:2d')}&hl=zh-TW&gl=TW&ceid=TW:zh-Hant`,'xml');await sleep(700);if(!xml||!xml.includes('<rss'))continue;
  for(const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)){const it=m[1],f=k=>text(it.match(new RegExp('<'+k+'(?:\\s[^>]*)?>([\\s\\S]*?)<\\/'+k+'>'))?.[1]),title=f('title'),link=f('link'),time=Date.parse(f('pubDate'));
   if(!title||!Number.isFinite(time)||now-time>3*864e5||!/^https:\/\//.test(link)||noise.test(title)||NQ.isMacroLow(title,f('source')))continue;const key=title.replace(/\s-\s[^-]+$/,'').replace(/\s+/g,'').slice(0,28);if(seen.has(key))continue;seen.add(key);
   out.push({tag,title,url:link,publisher:f('source'),time,date:new Date(time+8*3600e3).toISOString().slice(0,16).replace('T',' ')})}}
 // 同一件事只留一則（優先留主要財經媒體），並標上「事實／預測」
 {const picked=[];for(const x of out.sort((a,b)=>NQ.TRUST.test(b.publisher)-NQ.TRUST.test(a.publisher)||b.time-a.time)){const g=NQ.grams(NQ.core(x.title)),hit=picked.find(p=>NQ.same(p.g,g));if(hit){hit.x.also=(hit.x.also||0)+1;continue}x.kind=NQ.kindOf(x.title);picked.push({x,g})}out.length=0;out.push(...picked.map(p=>p.x))}
 out.sort((a,b)=>b.time-a.time);
 // 每個類別至少留 3 則，總共最多 40 則
 const keep=[],byTag=new Map();for(const x of out){const n=byTag.get(x.tag)||0;if(n<3){keep.push(x);byTag.set(x.tag,n+1)}}for(const x of out)if(keep.length<40&&!keep.includes(x))keep.push(x);keep.sort((a,b)=>b.time-a.time);
 if(keep.length)fs.writeFileSync(path.join(dir,'macro.json'),JSON.stringify({updatedAt:new Date().toISOString(),source:'Google News RSS（標題與連結）',rows:keep}));console.log('macro news',keep.length);
}catch(e){console.log('macro news failed',e.message)}
