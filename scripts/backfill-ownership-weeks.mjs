// Fill missing TDCC weekly holder-distribution weeks (400張/1000張以上持股比例) for every stock,
// using TDCC's official per-stock query form. Writes dist/client/data/ownership/YYYY-MM-DD.json
// in the same format as the weekly opendata files. Run from GitHub Actions.
// Usage: node scripts/backfill-ownership-weeks.mjs [maxWeeks=6]
import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';
const maxWeeks=Number(process.argv[2])||6,odir='dist/client/data/ownership';fs.mkdirSync(odir,{recursive:true});
const ctx=vm.createContext({fetch,URL,URLSearchParams,Request,Response,AbortSignal,TextDecoder,setTimeout,clearTimeout,console});
vm.runInContext(fs.readFileSync('dist/server/index.js','utf8').split('export default')[0],ctx);
const hist=JSON.parse(fs.readFileSync('dist/client/ownership-history.json','utf8'));
const histLatest=Object.values(hist.series).flat().reduce((m,r)=>r.date>m?r.date:m,'');
const have=new Set(fs.readdirSync(odir).filter(f=>/^\d{4}-\d{2}-\d{2}\.json$/.test(f)).map(f=>f.slice(0,10)));
const latestFile=[...have].sort().at(-1);
const symbols=[...new Set([...Object.keys(hist.series),...(latestFile?Object.keys(JSON.parse(fs.readFileSync(path.join(odir,latestFile+'.json'),'utf8')).rows):[])])].filter(s=>/^\d{4}$/.test(s)).sort();
let session=await ctx.tdccFormSession();
const iso=d=>d.slice(0,4)+'-'+d.slice(4,6)+'-'+d.slice(6);
const targets=session.dates.map(iso).filter(d=>d>histLatest&&!have.has(d)).sort().slice(-maxWeeks).reverse();
console.log('history ends',histLatest,'existing weeks',[...have].sort().join(','),'→ fill',targets.join(',')||'(none)','for',symbols.length,'stocks');
for(const date of targets){
 const rows={},failed=[],compact=date.replaceAll('-','');let next=0,done=0,started=Date.now();
 await Promise.all(Array.from({length:Number(process.env.TDCC_CONCURRENCY||8)},async()=>{while(next<symbols.length){const sym=symbols[next++];for(let a=0;a<3;a++){try{const r=await ctx.tdccFormHistory(sym,compact,session);if(r&&Number.isFinite(r.over400)&&Number.isFinite(r.over1000))rows[sym]=[+r.over400.toFixed(2),+r.over1000.toFixed(2)];break}catch(e){if(a===2)failed.push(sym);else{await new Promise(z=>setTimeout(z,1500*(a+1)));if(/unavailable|mismatch/i.test(e.message))try{session=await ctx.tdccFormSession()}catch{}}}}
  if(++done%200===0)console.log(date,done,'/',symbols.length,'rows',Object.keys(rows).length,Math.round((Date.now()-started)/1000)+'s');await new Promise(z=>setTimeout(z,120))}}));
 console.log(date,'rows',Object.keys(rows).length,'failed',failed.length);
 if(Object.keys(rows).length>1000)fs.writeFileSync(path.join(odir,date+'.json'),JSON.stringify({date,rows,source:'TDCC 集保戶股權分散表（官方查詢表單補抓）'}));
 if(Object.keys(rows).length>1000&&process.env.COMMIT_EACH){const weeks=fs.readdirSync(odir).filter(f=>/^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().map(f=>f.slice(0,10));fs.writeFileSync(path.join(odir,'index.json'),JSON.stringify({weeks,updatedAt:new Date().toISOString()}));const {execSync}=await import('node:child_process');try{execSync(`git add ${odir} && git commit -q -m "集保大戶週資料補齊 ${date}" && (for i in 1 2 3 4 5; do git pull --rebase -q && git push -q && break; sleep 8; done)`,{stdio:'inherit',shell:'/bin/bash'});console.log('committed',date)}catch(e){console.log('commit failed',e.message)}}
}
const weeks=fs.readdirSync(odir).filter(f=>/^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().map(f=>f.slice(0,10));fs.writeFileSync(path.join(odir,'index.json'),JSON.stringify({weeks,updatedAt:new Date().toISOString()}));
console.log('weeks',weeks.join(','));
