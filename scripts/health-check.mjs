// Live health check: every core feature endpoint must answer with real data.
// Usage: SITE_BASE=https://... node scripts/health-check.mjs
const base=(process.env.SITE_BASE||'https://sector-atlas.jimmylu0110.workers.dev').replace(/\/$/,'');
const today=new Date(Date.now()+8*3600e3);
// last weekday before today (Taipei) — institutional data is published after the close
// 前一個「真的有開盤」的交易日：用網站的加權指數日資料（國定假日如 12/25 行憲紀念日休市，不能只跳過週末）
const weekdayPrior=(()=>{const d=new Date(today);do{d.setUTCDate(d.getUTCDate()-1)}while([0,6].includes(d.getUTCDay()));return d.toISOString().slice(0,10).replaceAll('-','')})();
// 證交所官方休市日（民國年月日；「開始交易日／最後交易日」是有開盤的日子，要排除）。抓不到就回傳 null。
const closedDays=await(async()=>{try{const rows=await fetch('https://openapi.twse.com.tw/v1/holidaySchedule/holidaySchedule',{signal:AbortSignal.timeout(20000)}).then(r=>r.json());const s=new Set(rows.filter(x=>!/(開始|最後)交易/.test(x.Name)).map(x=>String(+x.Date.slice(0,-4)+1911)+x.Date.slice(-4)));return s.size?s:null}catch{return null}})();
export function priorTradingDay(todayIso,indexDates,closed,fallback){
 const d=indexDates.filter(x=>x<todayIso).at(-1);if(!d)return fallback;
 // 網站最後交易日到今天之間，應開盤卻沒資料的平日數：最多容許 1 天（颱風假不在官方年曆），再多就是資料停更，要警告
 let missed=0,total=0;for(const c=new Date(d+'T00:00:00Z');;){c.setUTCDate(c.getUTCDate()+1);const s=c.toISOString().slice(0,10);if(s>=todayIso)break;total++;if(![0,6].includes(c.getUTCDay())&&!closed?.has(s.replaceAll('-','')))missed++}
 return (closed?missed<=1:total<=14)?d.replaceAll('-',''):fallback;
}
const prior=await(async()=>{try{const j=await fetch(base+'/data/index-days.json?'+Date.now(),{signal:AbortSignal.timeout(30000)}).then(r=>r.json());return priorTradingDay(today.toISOString().slice(0,10),(j.TWSE||[]).map(x=>x.date),closedDays,weekdayPrior)}catch{return weekdayPrior}})();
console.log(`檢查的交易日：${prior}（官方休市日曆：${closedDays?closedDays.size+' 天':'抓不到，改用 14 天內判斷'}）`);
const checks=[
 ['首頁','/',r=>r.text.includes('產業星圖')],
 ['股票清單','/stock-directory.json',r=>r.json?.rows?.length>1500],
 ['報價','/api/quotes?symbols=2330.TW,2317.TW',r=>Number.isFinite(r.json?.quotes?.['2330.TW']?.price)],
 ['盤中全市場','/api/market-intraday?offset=0',r=>r.ok],
 ['大盤指數','/api/market-index?market=TWSE',r=>r.ok],
 ['市場摘要','/api/market-summary',r=>r.ok],
 ['三大法人','/api/flows?date='+prior,r=>r.ok&&r.json?.status!=='unavailable'],
 ['融資','/api/margin-latest',r=>r.ok],
 ['月營收','/api/monthly-revenue-latest',r=>r.ok],
 ['集保大戶','/api/ownership',r=>r.ok],
 ['財報','/api/fundamentals?symbol=2330.TW',r=>r.ok],
 ['新聞','/api/company-news?symbol=2330&name=%E5%8F%B0%E7%A9%8D%E9%9B%BB',r=>r.ok],
 ['籌碼歷史','/api/chip-history?symbol=2330&market=TWSE&dates='+prior,r=>r.ok],
 ['主力','/api/main-force?symbol=2330.TW',r=>r.ok],
 ['主力更新','/api/main-force-board',r=>{const d=prior.slice(0,4)+'-'+prior.slice(4,6)+'-'+prior.slice(6);return Object.values(r.json?.rows||{}).filter(x=>x.date>=d).length>=1700&&r.json.mfScoreDate>=d}],
 ['外資投信持股','/api/holding-share?v=est1&symbol=2330.TW',r=>r.json?.rows?.length>0&&r.json.rows.at(-1).date.replaceAll('-','')>=prior],
 ['加權總分排行','/api/weighted-ranking',r=>Array.isArray(r.json?.rows)&&r.json.rows.length>0],
 ['延續分','/api/ranking-continuity',r=>r.json?.status==='ok'],
 ['即時快照','/api/live-snapshot',r=>r.json?.status==='ok'&&r.json.count>1500],
 ['分層焦點','/api/daily-tiers',r=>['ok','building'].includes(r.json?.status)],
 ['資料新鮮度','/api/data-freshness',r=>r.ok]
];
const results=[];
for(const [name,path,test] of checks){const t0=Date.now();let r={ok:false,status:0,text:'',json:null};
 for(let attempt=0;attempt<2;attempt++){try{const res=await fetch(base+path,{signal:AbortSignal.timeout(60000)});const text=await res.text();let json=null;try{json=JSON.parse(text)}catch{}r={ok:res.ok,status:res.status,text,json};if(res.ok)break}catch(e){r.error=e.message}await new Promise(s=>setTimeout(s,3000))}
 let pass=false;try{pass=!!test(r)}catch{}
 const extra=r.json?.asOf||r.json?.date||r.json?.persistedAt||r.json?.updatedAt||'';
 results.push({name,path,status:r.status,ms:Date.now()-t0,pass,info:String(extra).slice(0,25),note:pass?'':(r.error||r.text.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').slice(0,120))});
}
for(const x of results)console.log(`${x.pass?'✅':'❌'} ${x.name.padEnd(8)} ${String(x.status).padEnd(4)} ${String(x.ms).padStart(6)}ms ${x.info} ${x.note}`);
const failed=results.filter(x=>!x.pass);console.log(JSON.stringify({checked:results.length,failed:failed.map(x=>x.name),at:today.toISOString()}));
if(process.env.GITHUB_STEP_SUMMARY){(await import('node:fs')).appendFileSync(process.env.GITHUB_STEP_SUMMARY,'| | 項目 | HTTP | 毫秒 | 備註 |\n|---|---|---|---|---|\n'+results.map(x=>`| ${x.pass?'✅':'❌'} | ${x.name} | ${x.status} | ${x.ms} | ${(x.info+' '+x.note).replace(/\|/g,'/')} |`).join('\n')+'\n')}
if(failed.length)process.exit(1);
