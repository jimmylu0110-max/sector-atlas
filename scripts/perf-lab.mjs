// 首頁效能測試台：模擬中階手機（CPU 慢 4 倍、20Mbps），量開站 30 秒內的忙碌時間、最長卡頓、下載量，並列出最花時間的函式。
// 用法：node scripts/perf-lab.mjs [網頁資料夾=dist/client] [--profile]
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';import {createRequire} from 'node:module';
const req=createRequire(import.meta.url);let pw;for(const m of ['playwright','playwright-core','/opt/npm-tools/node_modules/playwright']){try{pw=req(m);break}catch{}}
const R=path.resolve(process.argv.slice(2).find(a=>!a.startsWith('--'))||'dist/client'),prof=process.argv.includes('--profile');
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'},gz=new Map();
const server=http.createServer((q,r)=>{let p=path.join(R,decodeURIComponent(q.url.split('?')[0]));if(p.endsWith('/'))p+='index.html';if(!p.startsWith(R)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){r.writeHead(503,{'content-type':'application/json'});return r.end('{"status":"unavailable"}')}if(!gz.has(p))gz.set(p,zlib.gzipSync(fs.readFileSync(p),{level:5}));r.writeHead(200,{'content-type':T[path.extname(p)]||'application/octet-stream','content-encoding':'gzip'});r.end(gz.get(p))});
for(const f of fs.readdirSync(R))if(/\.(js|json|css|html)$/.test(f)&&fs.statSync(path.join(R,f)).size>2e5)gz.set(path.join(R,f),zlib.gzipSync(fs.readFileSync(path.join(R,f)),{level:5}));
await new Promise(ok=>server.listen(0,ok));
const browser=await pw.chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']}),ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:3,locale:'zh-TW',timezoneId:'Asia/Taipei'}),page=await ctx.newPage(),cdp=await ctx.newCDPSession(page);
await page.route(u=>!u.href.startsWith('http://127.0.0.1'),r=>r.abort());
await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:60,downloadThroughput:20e6/8,uploadThroughput:5e6/8});await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
await page.addInitScript(()=>{window.__l=[];new PerformanceObserver(l=>__l.push(...l.getEntries().map(e=>[Math.round(e.startTime),Math.round(e.duration)]))).observe({type:'longtask',buffered:true})});
if(prof){await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:2000});await cdp.send('Profiler.start')}
await page.goto(`http://127.0.0.1:${server.address().port}/`,{waitUntil:'commit',timeout:60000});await page.waitForTimeout(30000);
const p=prof?(await cdp.send('Profiler.stop')).profile:null;
const m=await page.evaluate(()=>{const r=performance.getEntriesByType('resource');return {首次畫面ms:Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime||0),排行列數:document.querySelectorAll('#momentumBoard tr[data-momentum-stock]').length,忙碌總計ms:__l.reduce((a,x)=>a+x[1],0),最長卡頓ms:Math.max(0,...__l.map(x=>x[1])),超過500ms:__l.filter(x=>x[1]>500).map(x=>x.join('+')).join(' '),解開MB:+(r.reduce((a,x)=>a+x.decodedBodySize,0)/1e6).toFixed(1),下載MB:+(r.reduce((a,x)=>a+x.encodedBodySize,0)/1e6).toFixed(1),檔案數:r.length,記憶體MB:Math.round((performance.memory?.usedJSHeapSize||0)/1e6)}});
console.log(m);
if(p){const by=new Map(p.nodes.map(n=>[n.id,n])),par=new Map();for(const n of p.nodes)for(const c of n.children||[])par.set(c,n.id);const self=new Map(),tot=new Map();p.samples.forEach((id,i)=>{const dt=p.timeDeltas[i]/1000,name=n=>n.callFrame.functionName+' '+(n.callFrame.url.split('/').pop()||'').slice(0,24)+':'+n.callFrame.lineNumber+':'+n.callFrame.columnNumber;const k=name(by.get(id));self.set(k,(self.get(k)||0)+dt);const seen=new Set();for(let x=id;x;x=par.get(x)){const kk=name(by.get(x));if(!seen.has(kk)){seen.add(kk);tot.set(kk,(tot.get(kk)||0)+dt)}}});
 const top=(M,n)=>[...M].sort((a,b)=>b[1]-a[1]).filter(x=>!/^\((idle|root|program)/.test(x[0])).slice(0,n).map(([k,v])=>`${Math.round(v)}ms ${k}`).join('\n');console.log('\n自身時間\n'+top(self,22)+'\n\n含呼叫\n'+top(tot,45))}
await browser.close();server.close();process.exit(0);
