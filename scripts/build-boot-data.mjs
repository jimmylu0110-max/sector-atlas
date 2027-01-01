// 開站用的精簡資料（手機開首頁不必再下載／解析整包歷史）。內容全部由站上既有檔案整理，不連外部來源：
//   data/boot/universe.json  全市場近期日 K（欄位改成陣列；網頁還原後和 market-universe.json 完全相同）
//   data/boot/flows.json     近 102 個交易日的外資、投信買賣超（近 20 日另含自營商）
//   data/boot/holders.json   近 58 週 400／1000 張大戶持股
//   data/boot/monthly.json   每家公司最新一個月營收
//   data/boot/snapshot.json  海外個股近期日 K 與重點公司財報底稿
//   data/hist/<代號後兩碼>.json  打開個股時才讀：融資餘額歷史、月營收歷史、集保來源說明
// 用法：node scripts/build-boot-data.mjs [輸出根目錄]
import fs from 'node:fs';import path from 'node:path';
const C='dist/client',out=process.argv[2]||C+'/data',J=p=>JSON.parse(fs.readFileSync(p,'utf8')),W=(p,d)=>{fs.mkdirSync(path.dirname(p),{recursive:true});const s=JSON.stringify(d);if(fs.existsSync(p)&&fs.readFileSync(p,'utf8')===s)return s.length;fs.writeFileSync(p,s);return s.length};
const size={},codes=J(C+'/stock-directory.json').rows.map(r=>r.symbol);
// ── 日 K ──
const u=J(C+'/market-universe.json');
const packQuotes=quotes=>{const dates=[...new Set(Object.values(quotes).flatMap(q=>(q.bars||[]).map(b=>b.date)))].sort(),ix=new Map(dates.map((d,i)=>[d,i])),q={};
 for(const [s,row] of Object.entries(quotes)){const {bars=[],series,...meta}=row,keys=[...new Set(bars.flatMap(b=>Object.keys(b)))].filter(k=>k!=='date'),p={m:meta,d:bars.map(b=>ix.get(b.date)),k:keys,b:keys.map(k=>bars.map(b=>b[k]===undefined?'~':b[k]))};
  // 連續日期只記起點；整欄同值只記一個；series 等於最後 N 根收盤就只記 N
  if(p.d.length>1&&p.d.every((v,i)=>v===p.d[0]+i))p.d=[p.d[0],-p.d.length];
  p.b=p.b.map(c=>c.length>1&&c.every(v=>v===c[0])?{v:c[0]}:c);
  if(series){const tail=bars.slice(-series.length).map(b=>b.c);p.s=tail.length===series.length&&tail.every((v,i)=>v===series[i])?series.length:series}
  q[s]=p}
 return {dates,q}};
{const {quotes,sources,failures,repair,dates,...rest}=u;size.universe=W(out+'/boot/universe.json',{...rest,...packQuotes(quotes)})}
{const s=J(C+'/snapshot.json'),quotes={};for(const [k,q] of Object.entries(s.quotes))if(!/\.TWO?$/.test(k))quotes[k]={...q,bars:(q.bars||[]).slice(-130)};size.snapshot=W(out+'/boot/snapshot.json',{fetchedAt:s.fetchedAt,fundamentals:s.fundamentals,...packQuotes(quotes)})}
// ── 法人 ──
{const rec=J(C+'/data/flows-recent.json').rows||{},by=new Map(),count={};
 for(const c of codes){const p=`${C}/flows-history/${c}.json`,m=new Map();if(fs.existsSync(p))for(const r of J(p).rows||[])m.set(r[0],r);for(const r of rec[c]||[])m.set(r[0],r);by.set(c,m);for(const [d,r] of m){(count[d]??={TWSE:0,TPEX:0})[r[3]]++}}
 const days=Object.keys(count).filter(d=>count[d].TWSE>500||count[d].TPEX>400).sort().slice(-102),dealerDays=days.slice(-25),dealer={};
 for(const d of dealerDays){const p=`${C}/data/days/${d.slice(0,4)}-${d.slice(4,6)}-${d.slice(6)}.json`;if(fs.existsSync(p)){const f=J(p).flows||{};for(const [c,r] of Object.entries(f))if(by.has(c))(dealer[c]??={})[d]=r[2]}}
 const rows={};for(const [c,m] of by){const f=[],t=[];let any=false,mk=null;for(const d of days){const r=m.get(d);if(r){any=true;mk=r[3]}f.push(r?r[1]:null);t.push(r?r[2]:null)}if(any)rows[c]=[mk==='TPEX'?1:0,f,t,dealerDays.map(d=>dealer[c]?.[d]??0)]}
 // 曾由上櫃轉上市（或反向）的股票：記下第幾天以前屬於原市場
 for(const [c,m] of by)if(rows[c]){const mk=rows[c][0]?'TPEX':'TWSE',i=days.findLastIndex(d=>m.get(d)&&m.get(d)[3]!==mk);if(i>=0)rows[c].push(i+1)}
 size.flows=W(out+'/boot/flows.json',{days,ok:days.map(d=>(count[d].TWSE>500?1:0)+(count[d].TPEX>400?2:0)),dealerDays:dealerDays.length,rows})}
// ── 大戶 ──
{const all={},weeks=new Set(),since=new Date(Date.now()-58*7*864e5).toISOString().slice(0,10);for(const c of codes){const p=`${C}/data/ownership-series/${c}.json`;if(!fs.existsSync(p))continue;const s=(J(p).series||[]).filter(r=>r.date>=since);if(s.length){all[c]=new Map(s.map(r=>[r.date,r]));for(const r of s)weeks.add(r.date)}}
 const w=[...weeks].sort();size.holders=W(out+'/boot/holders.json',{weeks:w,rows:Object.fromEntries(Object.entries(all).map(([c,m])=>[c,[w.map(d=>m.get(d)?.over400??null),w.map(d=>m.get(d)?.over1000??null)]]))})}
// ── 月營收與個股歷史 ──
{const M=J(C+'/monthly-revenue.json'),own=J(C+'/ownership-history.json');size.monthly=W(out+'/boot/monthly.json',{fetchedAt:M.fetchedAt,rows:Object.fromEntries(Object.entries(M.rows).map(([c,r])=>[c,[...r].sort((a,b)=>a.date.localeCompare(b.date)).slice(-1)]))});
 const margin={},index=J(C+'/margin-history.json');for(const p of index.parts||[])for(const [c,r] of Object.entries(J(C+p).rows||{}))(margin[c]??=[]).push(...r);
 const shards={},all=new Set([...codes,...Object.keys(M.rows),...Object.keys(margin)]);for(const c of all){const mr=(margin[c]||[]).sort((a,b)=>a.date.localeCompare(b.date));(shards[c.slice(-2)]??={})[c]={g:[mr.map(r=>+r.date.replaceAll('-','')),mr.map(r=>r.value)],r:M.rows[c]||[],o:[own.sources?.[c]||'',own.coverage?.[c]?.status||'']}}
 size.hist=0;for(const [k,v] of Object.entries(shards)){// 同一檔案裡交易日大多相同，日期表共用
  const days=[...new Set(Object.values(v).flatMap(x=>x.g[0]))].sort((a,b)=>a-b),ix=new Map(days.map((d,i)=>[d,i]));for(const x of Object.values(v)){const a=Array(days.length).fill(null);x.g[0].forEach((d,i)=>a[ix.get(d)]=x.g[1][i]);while(a.length&&a.at(-1)===null)a.pop();x.g=a}
  size.hist+=W(`${out}/hist/${k}.json`,{days,source:index.source,rows:v})}}
console.log('boot data',Object.fromEntries(Object.entries(size).map(([k,v])=>[k,(v/1e6).toFixed(2)+'MB'])));
