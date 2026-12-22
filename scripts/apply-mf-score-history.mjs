// 把主力分（dist/client/data/mf-score-history.json）補進每檔的歷史綜合評分檔（data/score-history/*.json）：
// 加 m 欄（主力百分位），並用新權重 技術34／籌碼20／延續14／大戶17／主力15 重算 v；缺的項目權重按比例分給其他項目。
import fs from 'node:fs';
const dir='dist/client/data/score-history/',mf=JSON.parse(fs.readFileSync('dist/client/data/mf-score-history.json'));
const codeSym=new Map();for(const o of Object.values(mf))for(const s of Object.keys(o))codeSym.set(s.split('.')[0],s);
const W={t:34,c:20,k:14,h:17,m:15},ok=Number.isFinite;let n=0;
for(const f of fs.readdirSync(dir)){if(f==='index.json'||!f.endsWith('.json'))continue;const h=JSON.parse(fs.readFileSync(dir+f)),code=f.replace('.json','');
 const sym=codeSym.get(code)||null;
 h.m=h.d.map(d=>{const v=sym?mf[d]?.[sym]:undefined;return ok(v)?v:null});
 h.v=h.d.map((d,i)=>{const x={t:h.t[i],c:h.c[i],k:h.k[i],h:h.h[i],m:h.m[i]};if(!ok(x.t)||!ok(x.c))return h.v[i];const ks=Object.keys(W).filter(k=>ok(x[k])),s=ks.reduce((a,k)=>a+W[k],0);return Math.round(ks.reduce((a,k)=>a+x[k]*W[k],0)/s*10)/10});
 fs.writeFileSync(dir+f,JSON.stringify(h));n++}
console.log('updated',n);
