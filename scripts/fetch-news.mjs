// News for the site, fetched from GitHub Actions (Google and TPEx refuse Cloudflare Worker locations).
// 1) Official material announcements (重大訊息) for all listed/OTC companies.
// 2) Google News headlines for the stocks people are most likely to open (top of the daily tiers).
// Usage: node scripts/fetch-news.mjs [maxStocks=300]
import fs from 'node:fs';import path from 'node:path';
const dir='dist/client/data/news',maxStocks=Number(process.argv[2])||300;fs.mkdirSync(dir,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ua={'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36','accept-language':'zh-TW,zh;q=0.9'};
async function get(url,type='json'){for(let a=0;a<3;a++){try{const r=await fetch(url,{headers:{...ua,accept:type==='json'?'application/json':'application/rss+xml,application/xml'},signal:AbortSignal.timeout(25000)});if(r.ok)return type==='json'?await r.json():await r.text();console.log('HTTP',r.status,url.slice(0,120))}catch(e){console.log('ERR',e.message,url.slice(0,120))}await sleep(4000*(a+1))}return null}
const now=Date.now(),toIso=v=>{const t=String(v||'').replace(/\D/g,'');if(t.length===7)return String(1911+Number(t.slice(0,3)))+'-'+t.slice(3,5)+'-'+t.slice(5,7);if(t.length===8)return t.slice(0,4)+'-'+t.slice(4,6)+'-'+t.slice(6,8);return null};
// ---- 1) announcements ----
const annFile=path.join(dir,'announcements.json');let ann={};try{ann=JSON.parse(fs.readFileSync(annFile,'utf8')).rows||{}}catch{}
let added=0;
for(const [url,ex] of [['https://openapi.twse.com.tw/v1/opendata/t187ap04_L','TWSE'],['https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap04_O','TPEx']]){
 const list=await get(url);if(!Array.isArray(list)){console.log('announcements unavailable',ex);continue}
 for(const r of list){const code=String(r['公司代號']??r.SecuritiesCompanyCode??'').trim();if(!/^\d{4}$/.test(code))continue;
  const date=toIso(r['發言日期']??r.Date??r['出表日期']),time=String(r['發言時間']??r.Time??'').replace(/\D/g,'').padStart(6,'0'),title=String(r['主旨']??r['主旨 ']??r.Subject??'').trim();if(!date||!title)continue;
  const detail=String(r['說明']??r.Description??'').replace(/\s+/g,' ').trim().slice(0,400),id=date+time+title.slice(0,40),listA=ann[code]??=[];
  if(!listA.some(x=>x.id===id)){listA.push({id,date,time:time.slice(0,2)+':'+time.slice(2,4),title,detail,exchange:ex});added++}}
 await sleep(1500);
}
const cutoff=new Date(now-21*864e5).toISOString().slice(0,10);for(const [code,list] of Object.entries(ann)){ann[code]=list.filter(x=>x.date>=cutoff).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time)).slice(0,30);if(!ann[code].length)delete ann[code]}
fs.writeFileSync(annFile,JSON.stringify({updatedAt:new Date().toISOString(),source:'公開資訊觀測站 重大訊息（TWSE／TPEx OpenAPI）',rows:ann}));console.log('announcements added',added,'companies',Object.keys(ann).length);
// ---- 2) headlines ----
const directory=JSON.parse(fs.readFileSync('dist/client/stock-directory.json','utf8')).rows||[],byYahoo=new Map(directory.map(r=>[r.yahoo,r]));
let wanted=[];try{const t=await get('https://sector-atlas.jimmylu0110.workers.dev/api/daily-tiers');const rows=Object.entries(t?.rows||{});
 wanted=rows.filter(([,r])=>Number.isInteger(r.tr)&&r.tr<=200||Number.isInteger(r.cr)&&r.cr<=100||Number.isFinite(r.ls)&&r.ls>=85).sort((a,b)=>(a[1].tr??999)-(b[1].tr??999)).map(([s])=>s)}catch{}
wanted=[...new Set(wanted)].filter(s=>byYahoo.has(s)).slice(0,maxStocks);
const headFile=path.join(dir,'headlines.json');let heads={};try{heads=JSON.parse(fs.readFileSync(headFile,'utf8')).rows||{}}catch{}
const text=v=>String(v||'').replace(/<!\[CDATA\[|\]\]>/g,'').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').trim();
let ok=0,fail=0;
for(const sym of wanted){const co=byYahoo.get(sym),q=encodeURIComponent(co.name+' '+co.symbol+' when:30d');
 const xml=await get(`https://news.google.com/rss/search?q=${q}&hl=zh-TW&gl=TW&ceid=TW:zh-Hant`,'xml');await sleep(700);
 if(!xml||!xml.includes('<rss')){fail++;continue}ok++;
 const items=[];for(const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)){const it=m[1],f=k=>text(it.match(new RegExp('<'+k+'(?:\\s[^>]*)?>([\\s\\S]*?)<\\/'+k+'>'))?.[1]),title=f('title'),link=f('link'),time=Date.parse(f('pubDate'));
  if(!title.includes(co.name)||!Number.isFinite(time)||now-time>30*864e5||!/^https:\/\//.test(link)||items.some(x=>x.title===title))continue;items.push({title,source:link,publisher:f('source'),date:new Date(time+8*3600e3).toISOString().slice(0,10),time})}
 heads[co.symbol]={fetchedAt:new Date().toISOString(),rows:items.sort((a,b)=>b.time-a.time).slice(0,12)}}
for(const [code,v] of Object.entries(heads))if(now-Date.parse(v.fetchedAt)>7*864e5)delete heads[code];
fs.writeFileSync(headFile,JSON.stringify({updatedAt:new Date().toISOString(),source:'Google News RSS（GitHub 定時抓取）',rows:heads}));console.log('headlines ok',ok,'failed',fail,'stocks kept',Object.keys(heads).length);
