// 開站精簡資料要和原始檔完全一致；首頁程式不可再下載整包歷史大檔
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const C='dist/client/',J=p=>JSON.parse(fs.readFileSync(C+p,'utf8')),c={fetch:()=>new Promise(()=>{}),setTimeout,clearTimeout};vm.createContext(c);
vm.runInContext(fs.readFileSync(C+'boot-data.js','utf8')+';this.uq=unpackBootQuotes;this.uf=unpackBootFlows',c);const plain=x=>JSON.parse(JSON.stringify(x));
const a=J('market-universe.json').quotes,b=plain(c.uq(J('data/boot/universe.json')));assert.equal(Object.keys(b).length,Object.keys(a).length);for(const k in a)assert.deepEqual(b[k],a[k],'日K不一致 '+k);
const pack=J('data/boot/flows.json'),f=c.uf(pack);assert(pack.days.length>=60,'法人天數不足');let n=0;
for(const code of ['1101','2330','2603','3131','5274','6690','8099','8908']){const by=new Map((J('flows-history/'+code+'.json').rows||[]).map(r=>[r[0],r]));for(const r of J('data/flows-recent.json').rows[code]||[])by.set(r[0],r);
 for(const d of pack.days){const x=f[d].details[code],r=by.get(d);if(!r){assert(!x,code+d);continue}assert.deepEqual([x.foreign,x.trust,x.market],[r[1],r[2],r[3]],code+' '+d);n++}}
assert(n>600);
const own=J('data/boot/holders.json'),last=J('data/ownership-series/2330.json').series.at(-1),i=own.weeks.indexOf(last.date);assert.deepEqual([own.rows['2330'][0][i],own.rows['2330'][1][i]],[last.over400,last.over1000]);
const M=J('monthly-revenue.json').rows,B=J('data/boot/monthly.json').rows;for(const k in M)assert.equal(B[k][0].date,M[k].map(r=>r.date).sort().at(-1),'月營收 '+k);
const h=J('data/hist/30.json'),x=h.rows['2330'].g,m=J('margin-history-2026.json').rows['2330'].at(-1);assert.equal(x[h.days.indexOf(+m.date.replaceAll('-',''))],m.value,'融資');
const js=fs.readdirSync(C).filter(f=>/\.js$/.test(f)&&!/^app\./.test(f)).map(f=>[f,fs.readFileSync(C+f,'utf8')]);for(const big of ['/margin-history','/monthly-revenue.json','/institutional-history.json','/ownership-history.json','/snapshot.json'])for(const [f,s] of js)assert(!s.includes("fetch('"+big),f+' 又在下載 '+big);
console.log('PASS: 開站精簡資料與原始檔一致（日K '+Object.keys(a).length+' 檔、法人 '+n+' 筆抽查）');
