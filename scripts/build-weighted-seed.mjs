import fs from 'node:fs';import vm from 'node:vm';
const root='dist/client/',read=p=>JSON.parse(fs.readFileSync(root+p,'utf8')),ctx=vm.createContext({console,Date,Request,Response,URL,AbortSignal});
vm.runInContext(fs.readFileSync('dist/server/index.js','utf8').split('export default')[0],ctx);
const directory=read('stock-directory.json').rows,quotes=read('market-universe.json').quotes,monthly=read('monthly-revenue.json').rows,news=read('scoring-evidence.json'),histories={},calendar=new Set();
for(const name of ['snapshot.json','ranking-seed.json'])for(const [s,q]of Object.entries(read(name).quotes||{}))if(!quotes[s]||q.date>quotes[s].date)quotes[s]=q;
for(const r of directory){try{histories[r.yahoo]=read('flows-history/'+r.symbol+'.json').rows;for(const x of histories[r.yahoo])calendar.add(x[0])}catch{}}
const dates=[...calendar].sort().slice(-5),flowDays=Object.fromEntries(dates.map(d=>[d,{markets:{TWSE:'ok',TPEX:'ok'},details:{}}]));
for(const [symbol,history]of Object.entries(histories))for(const [date,foreign,trust,market]of history)if(flowDays[date])flowDays[date].details[symbol.split('.')[0]]={foreign,trust,market};
const now=Date.now(),rows=directory.filter(r=>/^\d{4}\.(TW|TWO)$/.test(r.yahoo)).map(r=>{
 let f=null;try{f=read('financial-cache/'+r.yahoo+'.json')}catch{}
 const q=quotes[r.yahoo],n=news.stocks?.[r.yahoo]?.news,newsFresh=n?.status==='ok'&&now-Date.parse(news.fetchedAt)<86400000,newsStatus=newsFresh?(n.rows.length?'ok':'empty'):'pending';
 const scores={basic:ctx.sharedBasicScore(f),industry:null,technical:ctx.continuityTechnicalDetail(q?{...q,partial:false}:null).score,chips:ctx.continuityChipScore(r.yahoo,flowDays,dates.at(-1)||''),news:newsFresh?ctx.sharedNewsScore(n):null};
 return {...r,basicPoint:ctx.basicFinancialPoint(f),sectorFeatures:ctx.sectorFeatures(f,monthly[r.symbol]||[]),report:ctx.weightedComposition(scores,newsStatus),sourceDates:{basic:ctx.basicFinancialPoint(f)?.date,technical:q?.date,chips:dates.at(-1),news:newsFresh?news.fetchedAt:null},checkedAt:null,refreshIncomplete:true};
});
ctx.applySectorCycle(rows,now);const result={rule:'weighted-35-20-25-15-5-v3',generatedAt:new Date().toISOString(),rows};fs.writeFileSync(root+'weighted-seed.json',JSON.stringify(result));console.log(JSON.stringify({total:rows.length,coverage:Object.fromEntries(['basic','industry','chips','technical','news'].map(k=>[k,rows.filter(r=>Number.isFinite(r.report.scores[k])).length])),complete:rows.filter(r=>Number.isFinite(r.report.total)).length}));
