// 個股融資餘額歷史完整度檢查：對照大盤交易日曆，列出缺的交易日（上市／上櫃分開）。
// 有缺就回傳非 0，讓 data-watchdog 自動再觸發 market-days 補資料。當天 22:00 前不算缺（交易所還沒公布）。
import fs from 'node:fs';
const root='dist/client/',meta=JSON.parse(fs.readFileSync(root+'margin-history.json','utf8')),done=new Set(meta.completed||[]);
const cal=(JSON.parse(fs.readFileSync(root+'market-overview-snapshot.json','utf8')).TWSE?.bars||[]).map(b=>b.date);
const now=new Date(Date.now()+8*3600e3),today=now.toISOString().slice(0,10),late=now.getUTCHours()>=22;
const from=new Date(Date.now()-400*86400e3).toISOString().slice(0,10),start=from<'2025-01-01'?'2025-01-01':from;
const days=cal.filter(d=>d>=start&&(d<today||late));
const missing=[];for(const d of days)for(const m of ['TWSE','TPEX'])if(!done.has(`${m}:${d}`))missing.push(`${m}:${d}`);
console.log(`融資歷史：檢查 ${days.length} 個交易日（${days[0]}～${days.at(-1)}），缺 ${missing.length} 筆${missing.length?'：'+missing.slice(0,20).join(' ')+(missing.length>20?' …':''):''}`);
process.exit(missing.length?1:0);
