// Official daily P/E for every listed (TWSE) and OTC (TPEx) stock, one file per trading day.
// Run from GitHub Actions (exchanges refuse Cloudflare). Usage: node scripts/fetch-pe-days.mjs [weekdays=5]
// Writes dist/client/data/pe/YYYY-MM-DD.json {date,complete,pe:{"2330.TW":23.45,...}}; negative/no earnings omitted.
import fs from 'node:fs';import path from 'node:path';
const days=Number(process.argv[2])||5,dir='dist/client/data/pe';fs.mkdirSync(dir,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function get(url){for(let a=0;a<3;a++){try{const r=await fetch(url,{headers:{'user-agent':'Mozilla/5.0 SectorAtlas/1.0',accept:'application/json'},signal:AbortSignal.timeout(30000)});if(r.ok)return await r.json();console.log('HTTP',r.status,url)}catch(e){console.log('ERR',e.message,url)}await sleep(10000*(a+1))}return null}
const num=v=>{const n=Number(String(v??'').replace(/,/g,'').trim());return Number.isFinite(n)&&n>0?n:null};
const now=new Date(Date.now()+8*3600e3),list=[];for(let t=now.getTime();list.length<days;t-=864e5){const d=new Date(t);if([0,6].includes(d.getUTCDay()))continue;list.push(d.toISOString().slice(0,10))}
const dayFiles=new Set(fs.existsSync('dist/client/data/days')?fs.readdirSync('dist/client/data/days').map(f=>f.slice(0,10)):[]);
let written=0,started=Date.now();const budget=Number(process.env.PE_BUDGET_MIN||330)*60000;
for(const iso of list.reverse()){
 if(Date.now()-started>budget){console.log('time budget reached');break}
 const file=path.join(dir,iso+'.json');if(fs.existsSync(file)){try{if(JSON.parse(fs.readFileSync(file,'utf8')).complete)continue}catch{}}
 const ymd=iso.replaceAll('-',''),slash=iso.replaceAll('-','/'),pe={},markets={};
 const tw=await get(`https://www.twse.com.tw/rwd/zh/afterTrading/BWIBBU_d?date=${ymd}&selectType=ALL&response=json`);await sleep(3500);
 if(tw?.stat==='OK'&&String(tw.date)===ymd){const f=tw.fields||[],ci=f.indexOf('證券代號'),pi=f.indexOf('本益比');let n=0;for(const r of tw.data||[]){const c=String(r[ci]||'').trim(),v=num(r[pi]);if(/^\d{4}$/.test(c)&&v){pe[c+'.TW']=v;n++}}markets.TWSE=n>0}else markets.TWSE=false;
 const tp=await get(`https://www.tpex.org.tw/www/zh-tw/afterTrading/peQryDate?date=${encodeURIComponent(slash)}&response=json`);await sleep(3500);
 const t=tp?.tables?.[0],roc=t?.date?String(t.date).split('/'):null,tdate=roc&&roc.length===3?`${Number(roc[0])+1911}-${roc[1]}-${roc[2]}`:null;
 if(t&&tdate===iso){const f=t.fields||[],ci=f.indexOf('股票代號'),pi=f.indexOf('本益比');let n=0;for(const r of t.data||[]){const c=String(r[ci]||'').trim(),v=num(r[pi]);if(/^\d{4}$/.test(c)&&v){pe[c+'.TWO']=v;n++}}markets.TPEx=n>0}else markets.TPEx=false;
 if(!markets.TWSE&&!markets.TPEx){console.log(iso,'closed / not published');continue}
 const complete=!!(markets.TWSE&&markets.TPEx);
 fs.writeFileSync(file,JSON.stringify({date:iso,complete,markets,pe,source:'TWSE BWIBBU_d · TPEx peQryDate（官方個股日本益比）'}));written++;
 console.log(iso,'pe',Object.keys(pe).length,complete?'complete':'partial');
}
const files=fs.readdirSync(dir).filter(f=>/^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();fs.writeFileSync(path.join(dir,'index.json'),JSON.stringify({days:files.map(f=>f.slice(0,10)),updatedAt:new Date().toISOString()}));
console.log('written',written,'total',files.length);
