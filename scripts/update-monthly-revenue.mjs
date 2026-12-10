// 月營收歷史檔（monthly-revenue.json）補齊：公開資訊觀測站月報表（補前幾個月缺口，例如 10 月）＋官方 OpenAPI 最新月。
// 內容沒變就還原檔案，避免每天改寫 12MB 讓儲存庫膨脹。
import fs from 'node:fs';import {execFileSync} from 'node:child_process';
const file='dist/client/monthly-revenue.json',before=fs.readFileSync(file,'utf8'),rowsOf=t=>JSON.stringify(JSON.parse(t).rows);
const oldRows=rowsOf(before);
try{execFileSync('python3',['scripts/backfill-monthly-official.py'],{stdio:'inherit',timeout:30*60e3})}catch(e){console.log('MOPS backfill failed',e.message)}
try{execFileSync('node',['scripts/refresh-all-monthly-latest.mjs'],{stdio:'inherit',timeout:10*60e3})}catch(e){console.log('latest refresh failed',e.message)}
const after=fs.readFileSync(file,'utf8');
if(rowsOf(after)===oldRows){fs.writeFileSync(file,before);console.log('monthly revenue unchanged')}else{const months={};for(const rs of Object.values(JSON.parse(after).rows))for(const r of rs)if(r.date>='2026-08')months[r.date.slice(0,7)]=(months[r.date.slice(0,7)]||0)+1;console.log('monthly revenue updated',months)}
