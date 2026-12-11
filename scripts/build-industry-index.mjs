// 產業指數：成員等權日報酬（用參考價，已排除除權息跳空）連乘成指數，另算全市場等權當基準。
// 輸出 data/industry-index/index.json（日期、全市場、板塊清單）＋ 每個板塊一個小檔，網頁只下載選到的板塊。
import fs from 'node:fs';
const root='dist/client/data',outDir=root+'/industry-index';
const mem=JSON.parse(fs.readFileSync(root+'/industry-members.json','utf8'));
const longDir=root+'/long',daysDir=root+'/days';
const series=new Map();// code -> Map(date -> [close, ref])
for(const f of fs.readdirSync(longDir)){if(!/^\d{4}\.json$/.test(f))continue;const code=f.slice(0,4);try{const h=JSON.parse(fs.readFileSync(`${longDir}/${f}`,'utf8'));const m=new Map();for(const b of h.bars||[])if(b[4]>0)m.set(b[0],[b[4],b[6]??null]);series.set(code,m)}catch{}}
for(const f of fs.readdirSync(daysDir).filter(f=>/^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort()){const d=f.slice(0,10);let day;try{day=JSON.parse(fs.readFileSync(`${daysDir}/${f}`,'utf8'))}catch{continue}if(!(day.markets?.TWSE&&day.markets?.TPEx))continue;
 for(const [s,r] of Object.entries(day.quotes||{})){const code=s.split('.')[0];if(!/^\d{4}$/.test(code)||!Array.isArray(r)||!(r[3]>0))continue;if(!series.has(code))series.set(code,new Map());series.get(code).set(d,[r[3],r[6]??null])}}
const count=new Map();for(const m of series.values())for(const d of m.keys())count.set(d,(count.get(d)||0)+1);
const dates=[...count].filter(([,n])=>n>=800).map(([d])=>d).sort().slice(-520);
const ret=new Map();// code -> Map(date -> r)
for(const [code,m] of series){const r=new Map();let prev=null;for(const d of dates){const x=m.get(d);if(!x){prev=null;continue}const base=x[1]>0?x[1]:prev;if(base>0){const v=x[0]/base-1;if(Math.abs(v)<=0.2)r.set(d,v)}prev=x[0]}ret.set(code,r)}
function index(codes,minShare=0.5){const v=[];let lvl=100;for(const d of dates){const rs=[];for(const c of codes){const x=ret.get(c)?.get(d);if(x!==undefined)rs.push(x)}if(rs.length>=Math.max(1,Math.ceil(codes.length*minShare)))lvl*=1+rs.reduce((s,x)=>s+x,0)/rs.length;v.push(+lvl.toFixed(2))}return v}
const market=index([...series.keys()],0.3);
fs.mkdirSync(outDir,{recursive:true});
const list={};let files=0;
for(const g of mem.groups){const codes=g.members.filter(c=>series.has(c));if(codes.length<2)continue;const v=index(codes);const safe=g.id.replace(/[^a-zA-Z0-9_-]/g,'_');fs.writeFileSync(`${outDir}/${safe}.json`,JSON.stringify({id:g.id,v}));list[g.id]={name:g.name,f:g.families,n:codes.length,file:safe};files++}
fs.writeFileSync(outDir+'/index.json',JSON.stringify({updatedAt:new Date().toISOString(),dates,market,families:mem.families,groups:list}));
console.log('dates',dates.length,dates[0],dates.at(-1),'groups',files);
