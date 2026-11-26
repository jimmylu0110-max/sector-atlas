// Convert the site's bundled snapshots into the backtest format (for development only).
import fs from 'node:fs';
const out=process.argv[2]||'/tmp/bt-local';fs.mkdirSync(out,{recursive:true});
const m=JSON.parse(fs.readFileSync('dist/client/market-universe.json','utf8')),h=JSON.parse(fs.readFileSync('dist/client/institutional-history.json','utf8'));
const prices={},flows={};
for(const q of Object.values(m.quotes))for(const b of q.bars){if(b.date<'2026-05-20')continue;(prices[b.date]??={})[q.symbol]=[b.o,b.h,b.l,b.c,b.v,Number.isFinite(b.v)&&Number.isFinite(b.c)?b.v*b.c:null,b.referencePrice??null]}
for(const [d,x] of Object.entries(h.days)){if(!x.details)continue;const iso=d.slice(0,4)+'-'+d.slice(4,6)+'-'+d.slice(6);flows[iso]={};for(const [c,v] of Object.entries(x.details))flows[iso][c]=[v.foreign,v.trust,v.dealer]}
fs.writeFileSync(out+'/prices.json',JSON.stringify(prices));fs.writeFileSync(out+'/flows.json',JSON.stringify(flows));console.log(Object.keys(prices).length,Object.keys(flows).length);
