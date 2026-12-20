// 焦點實測條件（規則 A）的檢查：node scripts/check-focus-trial.mjs
import fs from 'node:fs';import vm from 'node:vm';const ctx={};vm.runInNewContext(fs.readFileSync(new URL('../dist/client/focus-trial-rule.js',import.meta.url),'utf8'),ctx);const J=ctx.focusTrialJudge,M=ctx.focusTrialMarket;
const base={turn20:5e8,broken:false,tier:2,tmove:'up',tdays:2,crank:80,mf5:100,atr:2.5,ext:1};
const cases=[[{},'pass'],[{atr:9},'pass'],[{ext:12},'pass'],[{ext:16},'out'],[{tmove:'down'},'out'],[{tier:3},'out'],[{tdays:12,tmove:null},'near'],[{crank:500,mf5:-5},'near'],[{crank:500,mf5:-5,tdays:12},'out'],[{turn20:1e7},'out'],[{broken:true},'out'],[{crank:500,mf5:20},'pass'],[{tier:0,tdays:8},'pass']];
let bad=0;for(const[d,want]of cases){const r=J({...base,...d});if(r.status!==want){bad++;console.log('✕',JSON.stringify(d),r.status,'≠',want)}}
const rows=Array.from({length:25},(_,i)=>({date:`2026-12-${String(i+1).padStart(2,'0')}`,c:100+i}));if(!M(rows).above){bad++;console.log('✕ 大盤上升應在 20 日線上')}
if(M(rows.map((r,i)=>({...r,c:200-i}))).above){bad++;console.log('✕ 大盤下跌應在 20 日線下')}
console.log(bad?`✕ ${bad} 項不符`:`✅ ${cases.length+2} 項全部正確`);process.exit(bad?1:0);
