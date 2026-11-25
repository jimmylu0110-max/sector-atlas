import fs from 'node:fs';
import vm from 'node:vm';
const context=vm.createContext({Response,Request,URL,Date,AbortSignal});
vm.runInContext(fs.readFileSync('dist/server/index.js','utf8').split('export default')[0],context);
const path='dist/client/institutional-history.json';
const out=fs.existsSync(path)?JSON.parse(fs.readFileSync(path,'utf8')):{source:'TWSE T86 / TPEx dailyTrade',unit:'shares',days:{}};
const end=new Date((process.argv[2]||new Date().toISOString().slice(0,10))+'T00:00:00Z'),dates=[];
for(let i=0;dates.length<65;i++){const d=new Date(end-i*86400000);if(d.getUTCDay()!==0&&d.getUTCDay()!==6)dates.push(d.toISOString().slice(0,10).replaceAll('-',''))}
let stopped=false,requests=0;
for(const date of dates){
 if(stopped)break;
 const day=out.days[date]||{date,rows:{},details:{},markets:{},unit:'shares',source:out.source};
 for(const market of ['TWSE','TPEX']){
  if(day.markets[market]==='ok'||day.markets[market]==='no_data')continue;
  const slash=date.slice(0,4)+'/'+date.slice(4,6)+'/'+date.slice(6);
  const url=market==='TWSE'?`https://www.twse.com.tw/rwd/zh/fund/T86?date=${date}&selectType=ALLBUT0999&response=json`:`https://www.tpex.org.tw/www/zh-tw/insti/dailyTrade?type=Daily&sect=EW&date=${slash}&response=json`;
  try{
   const r=await fetch(url,{signal:AbortSignal.timeout(20000)});requests++;
   if(r.status===429){stopped=true;console.log('Upstream rate limit; stopped without retry.');break}
   if(!r.ok)throw Error('HTTP '+r.status);const raw=await r.json();
   if(!raw.data?.length&&!raw.tables?.[0]?.data?.length){day.markets[market]='no_data';continue}
   const n=context.normalizeInstitutional(raw,date,market);Object.assign(day.rows,n.rows);Object.assign(day.details,n.details);day.markets[market]=n.status;
  }catch(e){day.markets[market]='unavailable';console.log(date,market,String(e.message))}
  await new Promise(r=>setTimeout(r,300));
 }
 day.status=Object.values(day.markets).every(v=>v==='ok')?'ok':Object.keys(day.details).length?'partial':'no_data';out.days[date]=day;out.fetchedAt=new Date().toISOString();fs.writeFileSync(path,JSON.stringify(out));
 if(Object.keys(out.days).length%10===0)console.log('Saved dates',Object.keys(out.days).length);
}
console.log(JSON.stringify({requests,dates:Object.keys(out.days).length,complete:Object.values(out.days).filter(d=>d.status==='ok').length,observations:Object.values(out.days).reduce((n,d)=>n+Object.keys(d.details).length,0)}));
