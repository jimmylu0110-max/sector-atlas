// 法人買賣超歷史檔（flows-history/<代號>.json）每日延伸：
// 每天把 data/days/*.json 裡「已併入歷史檔之後」的外資、投信買賣超寫進 data/flows-recent.json（一個小檔，網站伺服器會合併回傳）；
// 累積滿 20 個交易日時一次併回各檔歷史檔（一個月改寫一次，避免每天改寫兩千個檔案讓儲存庫膨脹）。
import fs from 'node:fs';
const histDir='dist/client/flows-history',daysDir='dist/client/data/days',recentFile='dist/client/data/flows-recent.json',stateFile=histDir+'/state.json';
const fold=process.argv.includes('--fold');
let state={through:null};try{state=JSON.parse(fs.readFileSync(stateFile,'utf8'))}catch{}
if(!state.through){// 第一次：以既有歷史檔最後日期為準
 const cov=JSON.parse(fs.readFileSync(histDir+'/coverage.json','utf8'));state.through=Object.values(cov.range||{}).map(r=>r.last).sort().at(-1)}
const days=fs.readdirSync(daysDir).filter(f=>/^\d{4}-\d{2}-\d{2}\.json$/.test(f)).map(f=>f.slice(0,10)).sort().filter(d=>d.replaceAll('-','')>state.through);
const rows={},used=[];
for(const d of days){const day=JSON.parse(fs.readFileSync(`${daysDir}/${d}.json`,'utf8'));if(!day.flows)continue;const ok={TWSE:day.markets?.flowsTWSE,TPEX:day.markets?.flowsTPEX};const ymd=d.replaceAll('-','');let n=0;
 for(const [code,r] of Object.entries(day.flows)){if(!/^\d{4}$/.test(code)||!Array.isArray(r))continue;const market=r[3]||'TWSE';if(!ok[market])continue;(rows[code]??=[]).push([ymd,r[0]??null,r[1]??null,market]);n++}
 if(n)used.push(ymd)}
console.log('through',state.through,'recent days',used.length,used.at(0),used.at(-1));
if(!process.argv.includes('--no-fold')&&(used.length>=20||fold&&used.length)){
 let files=0;for(const [code,add] of Object.entries(rows)){const p=`${histDir}/${code}.json`;let h={symbol:code,unit:'shares',source:'TWSE T86 / TPEx dailyTrade',rows:[]};try{h=JSON.parse(fs.readFileSync(p,'utf8'))}catch{}
  const by=new Map(h.rows.map(r=>[r[0]+'|'+r[3],r]));for(const r of add)by.set(r[0]+'|'+r[3],r);h.rows=[...by.values()].sort((a,b)=>a[0].localeCompare(b[0]));fs.writeFileSync(p,JSON.stringify(h));files++}
 state={through:used.at(-1),foldedAt:new Date().toISOString()};fs.writeFileSync(stateFile,JSON.stringify(state));
 fs.writeFileSync(recentFile,JSON.stringify({through:state.through,days:[],rows:{}}));console.log('folded into',files,'files; through',state.through);
}else{fs.writeFileSync(recentFile,JSON.stringify({through:state.through,days:used,rows}));fs.writeFileSync(stateFile,JSON.stringify(state))}
