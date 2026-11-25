import fs from 'node:fs';import vm from 'node:vm';
const base='dist/client/',snapshot=JSON.parse(fs.readFileSync(base+'snapshot.json'));
const directory=JSON.parse(fs.readFileSync(base+'universe.js','utf8').match(/const fullMarketDirectory=(\[.*\]);/s)[1]);
const symbols=[...new Set([...Object.keys(snapshot.fundamentals),...directory.map(x=>x.yahoo)])];
const report={checkedAt:new Date().toISOString(),total:symbols.length,rows:{}},blocked=new Set();
const limitedFetch=async(url,options)=>{const host=new URL(typeof url==='string'?url:url.url).hostname;if(blocked.has(host))throw Error('source rate limit');const r=await fetch(url,options);if(r.status===429)blocked.add(host);return r};
const server=vm.createContext({fetch:limitedFetch,Request,Response,URL,URLSearchParams,AbortSignal,console,TextDecoder,TextEncoder,setTimeout,clearTimeout,caches:{default:{match:async()=>null,put:async()=>{}}}});vm.runInContext(fs.readFileSync('dist/server/index.js','utf8').split('export default')[0],server);
const calc=vm.createContext({fundamentals:{},finite:Number.isFinite});const atlas=fs.readFileSync(base+'atlas.js','utf8'),research=fs.readFileSync(base+'research.js','utf8');vm.runInContext(atlas.slice(atlas.indexOf('function quarterId('),atlas.indexOf('function financialMetricGrid(')),calc);vm.runInContext(research.slice(research.indexOf('function mergeFinancialPayload('),research.indexOf('let financialRequestsRunning=')),calc);
fs.mkdirSync(base+'financial-cache',{recursive:true});const forecasts={};let next=0,done=0;
function save(){fs.writeFileSync(base+'forecast-snapshot.json',JSON.stringify({checkedAt:report.checkedAt,forecasts}));fs.writeFileSync(base+'valuation-coverage.json',JSON.stringify(report));fs.writeFileSync(base+'snapshot.json',JSON.stringify(snapshot));}
await Promise.all(Array.from({length:6},async()=>{while(next<symbols.length){const symbol=symbols[next++];
 const [fr,er]=await Promise.allSettled([server.fundamentalsResponse(new Request('https://atlas.local/api/fundamentals?symbol='+symbol)).then(r=>r.json()),server.forecastResponse(new Request('https://atlas.local/api/forecast?symbol='+symbol)).then(r=>r.json())]);
 const data=fr.status==='fulfilled'?fr.value:{},f=calc.mergeFinancialPayload(snapshot.fundamentals[symbol]||{},data);calc.fundamentals[symbol]=f;
 const roic=calc.financeSeries({yahoo:symbol},'roic').at(-1)||null,forecast=er.status==='fulfilled'?er.value:{symbol,status:'unavailable'};
 if(forecast.status==='ok')forecasts[symbol]=forecast;
 const observations=Object.values(f.quarterly||{}).flat().length;if(observations){fs.writeFileSync(base+'financial-cache/'+symbol+'.json',JSON.stringify(f));if(snapshot.fundamentals[symbol])snapshot.fundamentals[symbol]=f;}
 report.rows[symbol]={observations,roic,roicReason:roic?null:calc.roicMissingReason({yahoo:symbol}),forecastStatus:forecast.status,eps:forecast.eps??null,year:forecast.year??null,checkedAt:new Date().toISOString()};
 done++;if(done%25===0){save();console.log(JSON.stringify({done,total:symbols.length,forecasts:Object.keys(forecasts).length,roic:Object.values(report.rows).filter(r=>r.roic).length,blocked:[...blocked]}));}
 }}));save();console.log('COMPLETE',JSON.stringify({total:done,forecast:Object.keys(forecasts).length,roic:Object.values(report.rows).filter(r=>r.roic).length,blocked:[...blocked]}));
