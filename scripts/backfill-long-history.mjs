// 一次性回補：全市場個股兩年日 K（證交所 MI_INDEX、櫃買 dailyQuotes 每日全市場一次抓），
// 寫成 dist/client/data/long/<代號>.json：{symbol, bars:[[日期,開,高,低,收,量,參考價]...]}
// 參考價＝官方平盤參考價（已含除權息調整），產業指數用它計算當日報酬，除權息不會被當成下跌。
// 用法：node scripts/backfill-long-history.mjs 2024-11-01 [結束日]
import fs from 'node:fs';import vm from 'node:vm';
const from=process.argv[2]||'2024-11-01',to=process.argv[3]||new Date(Date.now()+8*3600e3).toISOString().slice(0,10);
const dir='dist/client/data/long';fs.mkdirSync(dir,{recursive:true});
const src=fs.readFileSync('dist/server/index.js','utf8');
const grab=name=>{const i=src.indexOf('function '+name+'(');let d=0,j=src.indexOf('{',i);for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'&&--d===0)return src.slice(i,k+1)}};
const ctx=vm.createContext({});vm.runInContext(['const valid=v=>typeof v==="number"&&Number.isFinite(v);','const pct=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&b!==0?(a/b-1)*100:null;',grab('normalizeDailyTrading')].join('\n'),ctx);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function get(url){for(let a=0;a<4;a++){try{const r=await fetch(url,{headers:{'user-agent':'Mozilla/5.0 SectorAtlas/1.0',accept:'application/json'},signal:AbortSignal.timeout(30000)});if(r.ok)return await r.json();console.log('HTTP',r.status,url)}catch(e){console.log('ERR',e.message,url)}await sleep(10000*(a+1))}return null}
const bars=new Map();
// 已有的檔案先讀進來（可分段續跑）
for(const f of fs.readdirSync(dir))if(/^\d{4}\.json$/.test(f)){const d=JSON.parse(fs.readFileSync(dir+'/'+f,'utf8'));bars.set(d.symbol,new Map(d.bars.map(b=>[b[0],b])))}
const dates=[];for(let t=Date.parse(from+'T00:00:00Z');t<=Date.parse(to+'T00:00:00Z');t+=864e5){const d=new Date(t);if(d.getUTCDay()%6)dates.push(d.toISOString().slice(0,10))}
const have=new Set();for(const m of bars.values())for(const k of m.keys())have.add(k);
let fetched=0;
for(const iso of dates){if(have.has(iso))continue;const ymd=iso.replaceAll('-',''),slash=iso.replaceAll('-','/');
 const tw=await get(`https://www.twse.com.tw/rwd/zh/afterTrading/MI_INDEX?type=ALLBUT0999&response=json&date=${ymd}`);await sleep(3200);
 const tp=await get(`https://www.tpex.org.tw/www/zh-tw/afterTrading/dailyQuotes?type=AL&response=json&date=${encodeURIComponent(slash)}`);await sleep(3200);
 let n=0;for(const [raw,ex] of [[tw,'TWSE'],[tp,'TPEx']]){try{const rows=ctx.normalizeDailyTrading(raw,ex);for(const [s,r] of Object.entries(rows)){if(r.date!==iso||!(r.price>0))continue;const code=s.split('.')[0];if(!/^\d{4}$/.test(code))continue;if(!bars.has(code))bars.set(code,new Map());bars.get(code).set(iso,[iso,r.o,r.h,r.l,r.price,r.volume??0,r.referencePrice??null]);n++}}catch{}}
 fetched++;console.log(iso,n?n+' stocks':'closed');
 if(fetched%40===0)save();}
function save(){for(const [code,m] of bars){const rows=[...m.values()].sort((a,b)=>a[0].localeCompare(b[0]));fs.writeFileSync(`${dir}/${code}.json`,JSON.stringify({symbol:code,bars:rows}))}
 const all=[...have,...[...bars.values()].flatMap(m=>[...m.keys()])].sort();fs.writeFileSync(dir+'/state.json',JSON.stringify({from:all[0],through:all.at(-1),updatedAt:new Date().toISOString()}))}
save();console.log('done; stocks',bars.size);
