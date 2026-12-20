// 焦點實測條件規則的檢查：node scripts/check-focus-trial.mjs
import fs from 'node:fs';import vm from 'node:vm';const ctx={};vm.runInNewContext(fs.readFileSync(new URL('../dist/client/focus-trial-rule.js',import.meta.url),'utf8'),ctx);const J=ctx.focusTrialJudge;
const base={turn20:5e8,cont:70,broken:false,tier:2,tmove:'up',tdays:2,crank:80,mf5:100,sector:'warm',atr:2.5,ext:1};
const cases=[[{},'pass'],[{sector:'other'},'near'],[{atr:4.2},'pass'],[{atr:6},'out'],[{ext:8},'out'],[{tmove:'down'},'out'],[{sector:'other',crank:500,mf5:-5},'out'],[{turn20:1e7},'out'],[{tier:0,tdays:9,tmove:null},'near'],[{broken:true},'out'],[{crank:500,mf5:20},'pass']];
let bad=0;for(const[d,want]of cases){const r=J({...base,...d});if(r.status!==want){bad++;console.log('✕',JSON.stringify(d),r.status,'≠',want)}}
console.log(bad?`✕ ${bad} 項不符`:`✅ ${cases.length} 項全部正確`);process.exit(bad?1:0);
