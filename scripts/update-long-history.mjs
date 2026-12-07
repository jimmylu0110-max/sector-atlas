// 兩年日 K 歷史檔（data/long/<代號>.json）維護：每累積 20 個交易日，就把 data/days 的官方收盤檔併進去一次
// （平常最近的日 K 由每日更新的 market-universe.json 提供，不需要每天改寫兩千個檔案）。
import fs from 'node:fs';
const dir='dist/client/data/long',daysDir='dist/client/data/days',stateFile=dir+'/state.json';
if(!fs.existsSync(stateFile)){console.log('no long history yet');process.exit(0)}
const state=JSON.parse(fs.readFileSync(stateFile,'utf8'));
const days=fs.readdirSync(daysDir).filter(f=>/^\d{4}-\d{2}-\d{2}\.json$/.test(f)).map(f=>f.slice(0,10)).sort().filter(d=>d>state.through);
const usable=[];for(const d of days){const day=JSON.parse(fs.readFileSync(`${daysDir}/${d}.json`,'utf8'));if(day.markets?.TWSE&&day.markets?.TPEx)usable.push([d,day.quotes])}
console.log('through',state.through,'new days',usable.length);
if(usable.length<20&&!process.argv.includes('--fold'))process.exit(0);
const add=new Map();for(const [d,qs] of usable)for(const [s,r] of Object.entries(qs||{})){const code=s.split('.')[0];if(!/^\d{4}$/.test(code)||!Array.isArray(r)||!(r[3]>0))continue;if(!add.has(code))add.set(code,[]);add.get(code).push([d,r[0],r[1],r[2],r[3],r[4]??0,r[6]??null])}
let files=0;for(const [code,rows] of add){const p=`${dir}/${code}.json`;let h={symbol:code,bars:[]};try{h=JSON.parse(fs.readFileSync(p,'utf8'))}catch{}const m=new Map(h.bars.map(b=>[b[0],b]));for(const r of rows)m.set(r[0],r);
 // 只保留最近約三年
 h.bars=[...m.values()].sort((a,b)=>a[0].localeCompare(b[0])).slice(-760);fs.writeFileSync(p,JSON.stringify(h));files++}
state.through=usable.at(-1)[0];state.updatedAt=new Date().toISOString();fs.writeFileSync(stateFile,JSON.stringify(state));console.log('folded',files,'files through',state.through);
