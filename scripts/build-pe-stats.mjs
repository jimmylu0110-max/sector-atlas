// 個股本益比歷史分布（官方每日本益比，近三年）：排行榜「估值」欄用來判斷目前本益比在自己歷史中算高還是低。
// 輸出 dist/client/data/pe-stats.json：{date, rows:{代號:[最新本益比, 日期序號, 目前百分位, p10..p90 九個分位數, 樣本數]}}
import fs from 'node:fs';
const dir='dist/client/data/pe',files=fs.readdirSync(dir).filter(f=>/^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().slice(-760);
const hist=new Map(),last=new Map();
for(const f of files){const d=JSON.parse(fs.readFileSync(`${dir}/${f}`,'utf8'));for(const [s,v] of Object.entries(d.pe||{})){if(!(v>0)||v>2000)continue;if(!hist.has(s))hist.set(s,[]);hist.get(s).push(v);last.set(s,[v,d.date])}}
const q=(a,p)=>{const i=(a.length-1)*p,lo=Math.floor(i),hi=Math.ceil(i);return +(a[lo]+(a[hi]-a[lo])*(i-lo)).toFixed(2)};
const rows={},latestDate=files.at(-1)?.slice(0,10);
for(const [s,vals] of hist){const [cur,date]=last.get(s);if(date!==latestDate||vals.length<120)continue;const a=[...vals].sort((x,y)=>x-y);const below=a.filter(v=>v<cur).length,eq=a.filter(v=>v===cur).length;
 rows[s]=[cur,+(100*(below+eq/2)/a.length).toFixed(1),...[.1,.2,.3,.4,.5,.6,.7,.8,.9].map(p=>q(a,p)),a.length]}
fs.writeFileSync('dist/client/data/pe-stats.json',JSON.stringify({date:latestDate,from:files[0]?.slice(0,10),fields:['pe','pct','p10','p20','p30','p40','p50','p60','p70','p80','p90','n'],rows}));
console.log('pe-stats',latestDate,Object.keys(rows).length,'stocks');
