import fs from 'node:fs';
import vm from 'node:vm';
const file='dist/client/market-universe.json',data=JSON.parse(fs.readFileSync(file)),directory=JSON.parse(fs.readFileSync('dist/client/stock-directory.json')).rows;
const parser=fs.readFileSync('scripts/refresh-market-universe.mjs','utf8');
const ctx=vm.createContext({allowed:new Map(directory.map(r=>[r.yahoo,r])),bars:{},number:v=>{const s=String(v??'').replace(/,/g,'').trim();return s&&s!=='--'&&Number.isFinite(Number(s))?Number(s):null}});
vm.runInContext(parser.slice(parser.indexOf('function accept('),parser.indexOf('async function worker()')),ctx);
const dates=[];for(let t=Date.parse('2026-05-20');t<=Date.parse('2026-06-30');t+=86400000){const d=new Date(t);if(d.getUTCDay()%6)dates.push(d.toISOString().slice(0,10).replaceAll('-',''))}
const jobs=process.argv.includes('--retry')?(data.historyExtension?.failures||[]).filter(r=>!['no market table','date mismatch'].includes(r.error)):dates.flatMap(date=>['TWSE','TPEX'].map(market=>({date,market})));let cursor=0,done=0,stop=false;const failures=[];
async function worker(){while(cursor<jobs.length&&!stop){const {date,market}=jobs[cursor++];const url=market==='TWSE'?`https://www.twse.com.tw/rwd/zh/afterTrading/MI_INDEX?date=${date}&type=ALLBUT0999&response=json`:`https://www.tpex.org.tw/www/zh-tw/afterTrading/dailyQuotes?date=${date.slice(0,4)}/${date.slice(4,6)}/${date.slice(6)}&type=AL&response=json`;try{const r=await fetch(url,{headers:{'accept-encoding':'identity'},signal:AbortSignal.timeout(20000)});if(r.status===429){stop=true;throw Error('rate limited; stopped')}if(!r.ok)throw Error('HTTP '+r.status);ctx.accept(await r.json(),date,market)}catch(e){failures.push({date,market,error:e.message})}done++;if(done%10===0)console.log(`${done}/${jobs.length} market sessions`);}}
await Promise.all([worker(),worker()]);
for(const [symbol,updates]of Object.entries(ctx.bars)){const old=data.quotes[symbol];if(!old)continue;const bars=new Map(updates);for(const b of old.bars||[])bars.set(b.date.replaceAll('-',''),b);old.bars=[...bars.values()].sort((a,b)=>a.date.localeCompare(b.date));}
data.historyExtension={fetchedAt:new Date().toISOString(),from:'2026-05-20',sessions:done,failures};
fs.writeFileSync(file,JSON.stringify(data));console.log(JSON.stringify(data.historyExtension));
