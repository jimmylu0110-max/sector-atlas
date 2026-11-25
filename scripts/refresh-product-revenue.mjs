import fs from 'node:fs';
const path='dist/client/product-revenue.json',directory=JSON.parse(fs.readFileSync('dist/client/stock-directory.json','utf8')).rows;
const out=fs.existsSync(path)?JSON.parse(fs.readFileSync(path,'utf8')):{rows:{}};out.fetchedAt=new Date().toISOString();out.scope=directory.length;
const targets=process.argv.includes('--retry-missing')?directory.filter(c=>out.rows[c.symbol]?.status!=='ok'):directory;
let next=0,done=0,stopped=false;
function save(){out.coverage={checked:Object.keys(out.rows).length,available:Object.values(out.rows).filter(r=>r.status==='ok').length,nonadditive:Object.values(out.rows).filter(r=>r.status==='nonadditive').length,unavailable:Object.values(out.rows).filter(r=>!['ok','nonadditive'].includes(r.status)).length};fs.writeFileSync(path,JSON.stringify(out))}
await Promise.all(Array.from({length:8},async()=>{while(next<targets.length&&!stopped){const co=targets[next++],url=`https://fubon-ebrokerdj.fbs.com.tw/z/zc/zca/zca_${co.symbol}.djhtm`;try{
const r=await fetch(url,{signal:AbortSignal.timeout(15000)});if(r.status===429){stopped=true;throw Error('rate_limited')}if(!r.ok)throw Error('HTTP '+r.status);
const html=new TextDecoder('big5').decode(await r.arrayBuffer()),text=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<script\b[\s\S]*?<\/script>/gi,'').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/\s+/g,' ');
const part=text.match(/營收比重\s+([\s\S]*?)(?=公司電話|公司地址|網址)/)?.[1]?.trim();if(!part)throw Error('no_disclosure');
const year=part.match(/[（(](\d{4})年[)）]/)?.[1],pieces=part.replace(/[（(]\d{4}年[)）]/g,'').split(/(?<=%)、/),rows=pieces.map(x=>{const m=x.trim().match(/^(.+?)\s*(-?\d+(?:\.\d+)?)%$/);return m?{name:m[1].trim(),percent:Number(m[2])}:null});
if(!year||!rows.length||rows.some(x=>!x)||rows.some(x=>!Number.isFinite(x.percent)))throw Error('unparsed_disclosure');const total=rows.reduce((n,x)=>n+x.percent,0);const chartable=Math.abs(total-100)<=1&&rows.every(x=>x.percent>=0&&x.percent<=100);
out.rows[co.symbol]={status:chartable?'ok':'nonadditive',name:co.name,period:year+'年度',periodEnd:year+'-12-31',basis:'券商公開基本資料・年度營收比重',rows,total,source:url,checkedAt:new Date().toISOString()};
}catch(e){const prior=out.rows[co.symbol];out.rows[co.symbol]=prior?.status==='ok'?{...prior,refreshError:e.message}:{status:'unavailable',name:co.name,reason:e.message,source:url,checkedAt:new Date().toISOString()}}
done++;if(done%100===0){save();console.log(JSON.stringify(out.coverage))}await new Promise(r=>setTimeout(r,100));}}));save();console.log(JSON.stringify({done,stopped,...out.coverage}));
