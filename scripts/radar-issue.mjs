// 每週題材雷達工具。內容檔（JSON）不可放進 repo，請放在 repo 以外的資料夾。
//   node scripts/radar-issue.mjs fill  <issue.json>        用站上股價重算每家公司與題材的 20／60 日漲幅（已用參考價還原除權息、減資）並寫回
//   node scripts/radar-issue.mjs check <issue.json>        檢查欄位、代號名稱、來源連結、貼文長度
//   node scripts/radar-issue.mjs social <issue.json> <dir>  產生社群圖：threads-*.png（1080×1350）、x-*.png（1600×900）與貼文.txt
import fs from 'node:fs';import path from 'node:path';import {createRequire} from 'node:module';
const [cmd,file,out]=process.argv.slice(2);if(!cmd||!file)throw Error('用法見檔頭');
if(path.resolve(file).startsWith(process.cwd()+path.sep))throw Error('內容檔不可放在 repo 內（repo 可能是公開的）');
const d=JSON.parse(fs.readFileSync(file,'utf8')),C='dist/client/',rj=f=>JSON.parse(fs.readFileSync(C+f,'utf8'));
const median=a=>{const s=a.filter(Number.isFinite).sort((x,y)=>x-y),n=s.length;return n?(n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2):null},r1=v=>v===null?null:Math.round(v*10)/10;
const dir=new Map(rj('stock-directory.json').rows.filter(r=>r.market==='TW').map(r=>[r.symbol,r.name]));
if(cmd==='fill'){
 const bars=new Map();
 for(const f of fs.readdirSync(C+'data/long')){if(!fs.statSync(C+'data/long/'+f).size)continue;const j=rj('data/long/'+f);if(j.bars)bars.set(f.slice(0,-5),new Map(j.bars.map(b=>[b[0],[b[4],b[6]]])))}
 for(const f of fs.readdirSync(C+'data/days').filter(f=>/^\d{4}-/.test(f)).sort()){const j=rj('data/days/'+f);if(f.slice(0,-5)>d.priceDate)continue;for(const [k,q] of Object.entries(j.quotes)){const s=k.split('.')[0];if(q[3]){if(!bars.has(s))bars.set(s,new Map());bars.get(s).set(j.date,[q[3],q[6]])}}}
 const ret=new Map();
 for(const [s,m] of bars){if(!dir.has(s))continue;const b=[...m].filter(x=>x[0]<=d.priceDate).sort((a,z)=>a[0]<z[0]?-1:1);if(b.length<130||b.at(-1)[0]!==d.priceDate)continue;const g=n=>{let v=1;for(let i=b.length-n;i<b.length;i++)v*=b[i][1][0]/(b[i][1][1]>0?b[i][1][1]:b[i-1][1][0]);return (v-1)*100};ret.set(s,{r20:g(20),r60:g(60)})}
 d.market={r20:r1(median([...ret.values()].map(x=>x.r20))),r60:r1(median([...ret.values()].map(x=>x.r60)))};
 const groups=rj('data/industry-members.json').groups;
 for(const t of d.themes){for(const c of t.companies){const x=ret.get(c.code);c.r20=x?r1(x.r20):null;c.r60=x?r1(x.r60):null}t.heat.r20=r1(median(t.companies.map(c=>c.r20)));t.heat.r60=r1(median(t.companies.map(c=>c.r60)));
  if(t.bench?.group){const g=groups.find(g=>g.id===t.bench.group);if(!g)throw Error('沒有這個族群 '+t.bench.group);t.bench.r60=r1(median(g.members.map(s=>ret.get(s)?.r60)))}}
 fs.writeFileSync(file,JSON.stringify(d,null,1));console.log(d.market,d.themes.map(t=>[t.name,t.heat.r60,t.heat.r20,t.bench?.r60]));
}
const xlen=s=>[...s.replace(/https:\/\/\S+/g,'x'.repeat(23))].reduce((n,c)=>n+(c.codePointAt(0)>0x10ff?2:1),0);
function check(){
 const bad=[],need=(v,m)=>{if(v===undefined||v===null||v==='')bad.push('缺 '+m)};
 if(!/^\d{4}-\d{2}-\d{2}$/.test(d.date||''))bad.push('date 格式');need(d.priceDate,'priceDate');need(d.revenueMonth,'revenueMonth');if(!Number.isFinite(d.market?.r60))bad.push('先跑 fill');
 for(const t of d.themes){for(const k of ['name','oneLine'])need(t[k],t.name+'.'+k);need(t.heat?.label,'熱度');need(t.verdict?.reason,'結論');need(t.risk?.invalid,'反面');if(t.chain?.length!==4)bad.push(t.name+' 邏輯鏈要 4 步');
  for(const c of t.companies){if(dir.get(c.code)!==c.name)bad.push(`${c.code} 名稱應為 ${dir.get(c.code)}，寫成 ${c.name}`);for(const k of ['role','type','evidence','unknown'])need(c[k],c.name+'.'+k);if(!['老玩家','轉型中','只是沾邊'].includes(c.type))bad.push(c.name+' 類型');if(!/^https:\/\//.test(c.source?.url||''))bad.push(c.name+' 沒有來源');if(c.stage!=null&&!(c.stage>=1&&c.stage<=5))bad.push(c.name+' 進度')}}
 for(const [i,p] of (d.social?.threads||[]).entries())if([...p].length>500)bad.push(`Threads 第 ${i+1} 則超過 500 字`);
 for(const [i,p] of (d.social?.x||[]).entries())if(xlen(p)>280)bad.push(`X 第 ${i+1} 則 ${xlen(p)}，超過 280`);
 if(bad.length){console.error(bad.join('\n'));process.exit(1)}console.log('內容檢查通過');
}
if(cmd==='check')check();
if(cmd==='social'){
 check();if(!out)throw Error('要給輸出資料夾');fs.mkdirSync(out,{recursive:true});
 const req=createRequire(import.meta.url);let pw;for(const m of ['playwright','playwright-core','/opt/npm-tools/node_modules/playwright'])try{pw=req(m);break}catch{}
 const e=v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),pct=v=>(v>0?'+':'')+Math.round(v)+'%';
 const css=(w,h)=>{const P=h>w;return `*{box-sizing:border-box;margin:0}body{width:${w}px;height:${h}px;background:#0e1a25;color:#f0f5f7;font-family:"Noto Sans CJK TC","Noto Sans TC",sans-serif;padding:${P?'76px 72px 60px':'64px 80px 48px'};display:flex;flex-direction:column}
 header,footer{display:flex;justify-content:space-between;font-size:${P?28:26}px;color:#a9bcc8}header b{color:#78e7c5}footer{margin-top:auto;padding-top:24px}
 main{flex:1;display:${P?'flex':'grid'};flex-direction:column;justify-content:center;grid-template-columns:1fr 1fr;gap:${P?52:80}px;align-items:${P?'stretch':'center'}}
 h1{font-size:${P?80:72}px;line-height:1.24;font-weight:900;text-wrap:balance}.sub{font-size:${P?35:31}px;line-height:1.6;color:#cfdae1;margin-top:26px}
 .num{display:inline-grid;place-items:center;width:76px;height:76px;border-radius:50%;background:#78e7c5;color:#0e1a25;font-size:42px;font-weight:900;margin-bottom:24px}
 ul{list-style:none;padding:0;font-size:${P?36:31}px;line-height:1.35}li{display:grid;grid-template-columns:1.5em 1fr auto;gap:12px;padding:${P?16:13}px 0;border-bottom:1px solid #2c4150}li b{color:#78e7c5}li em{font-style:normal;font-weight:700}
 .bars h2,.chain h2{font-size:${P?30:27}px;color:#a9bcc8;font-weight:500;margin-bottom:14px}.bar{display:grid;grid-template-columns:${P?230:205}px 1fr 110px;gap:16px;align-items:center;height:${P?66:56}px;font-size:${P?32:28}px}.bar i{position:relative;height:32px}.bar u{position:absolute;top:-12px;bottom:-12px;width:2px;background:#6f8797}.bar s{position:absolute;top:0;bottom:0;border-radius:3px}.bar em{font-style:normal;font-weight:800;text-align:right}
 svg text{fill:#a9bcc8;font-size:24px}`};
 const page1=(w,h,body)=>`<!doctype html><meta charset=utf-8><style>${css(w,h)}</style><header><b>◈ 產業星圖</b><span>每週題材雷達 ${e(d.date)}</span></header><main>${body}</main><footer><span>產業研究，不是投資建議</span><span>股價到 ${e(d.priceDate)}</span></footer>`;
 const plot=(W,H)=>{const pts=d.themes.map((t,i)=>({n:i+1,x:t.heat.r60,y:t.heat.r20})),m=d.market,f=(a,p)=>[Math.floor((Math.min(...a,0)-9)/10)*10,Math.ceil((Math.max(...a,0)+9)/10)*10],[x0,x1]=f([...pts.map(p=>p.x),m.r60]),[y0,y1]=f([...pts.map(p=>p.y),m.r20]),X=v=>70+(v-x0)/(x1-x0)*(W-90),Y=v=>H-62-(v-y0)/(y1-y0)*(H-82),tick=(a,b)=>{const o=[];for(let v=Math.ceil(a/20)*20;v<=b;v+=20)o.push(v);return o};
  return `<svg width="100%" viewBox="0 0 ${W} ${H}">${tick(x0,x1).map(v=>`<line x1="${X(v)}" x2="${X(v)}" y1="20" y2="${H-62}" stroke="${v?'#22384a':'#6f8797'}" stroke-width="2"/><text x="${X(v)}" y="${H-32}" text-anchor="middle">${v}%</text>`).join('')}${tick(y0,y1).map(v=>`<line x1="70" x2="${W-20}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v?'#22384a':'#6f8797'}" stroke-width="2"/><text x="60" y="${Y(v)+8}" text-anchor="end">${v}%</text>`).join('')}<text x="${W/2}" y="${H-3}" text-anchor="middle">橫軸：近 60 日漲幅　縱軸：近 20 日漲幅</text><circle cx="${X(m.r60)}" cy="${Y(m.r20)}" r="11" fill="none" stroke="#a9bcc8" stroke-width="3"/><text x="${X(m.r60)+20}" y="${Y(m.r20)-16}">全市場</text>${pts.map(p=>`<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="27" fill="#78e7c5"/><text x="${X(p.x)}" y="${Y(p.y)+11}" text-anchor="middle" style="fill:#0e1a25;font-size:31px;font-weight:900">${p.n}</text>`).join('')}</svg>`};
 const cover=P=>`<div><h1>${e(d.social.headline)}</h1>${P?'':`<ul style="margin-top:30px">${d.themes.map((t,i)=>`<li><b>${i+1}</b><span>${e(t.name)}</span><em></em></li>`).join('')}</ul>`}</div><div>${plot(P?936:700,P?460:590)}${P?`<ul style="margin-top:22px">${d.themes.map((t,i)=>`<li><b>${i+1}</b><span>${e(t.name)}</span><em>${pct(t.heat.r60)}</em></li>`).join('')}</ul>`:''}</div>`;
 const theme=(t,i)=>{const rows=[['近 60 日',t.heat.r60,1],['近 20 日',t.heat.r20,1],...(t.bench?[[t.bench.short+' 60 日',t.bench.r60]]:[]),['全市場 60 日',d.market.r60]],lo=Math.min(0,...rows.map(r=>r[1])),hi=Math.max(0,...rows.map(r=>r[1])),s=hi-lo,z=-lo/s*100;
  return `<div><div class="num">${i+1}</div><h1>${e(t.name)}</h1><p class="sub">${e(t.socialLine)}</p></div><div class="bars"><h2>漲幅中位數（${e(t.heat.label)}）</h2>${rows.map(([n,v,on])=>{const w=Math.abs(v)/s*100;return `<div class="bar"><span>${e(n)}</span><i><s style="left:${v<0?z-w:z}%;width:${w}%;background:${on?'#78e7c5':'#6f8797'}"></s><u style="left:${z}%"></u></i><em>${pct(v)}</em></div>`}).join('')}</div>`};
 const b=await pw.chromium.launch();
 for(const [n,w,h] of [['threads',1080,1350],['x',1600,900]]){const p=await b.newPage({viewport:{width:w,height:h}});const shots=[cover(h>w),...d.themes.map(theme)];
  for(const [i,s] of shots.entries()){await p.setContent(page1(w,h,s));await p.evaluate(()=>document.fonts.ready);const over=await p.evaluate(()=>document.documentElement.scrollHeight>innerHeight||document.documentElement.scrollWidth>innerWidth);if(over)throw Error(`${n} 第 ${i+1} 張文字超出畫面`);await p.screenshot({path:path.join(out,`${n}-${i+1}.png`)})}await p.close()}
 await b.close();
 const sec=(t,a)=>`===== ${t} =====\n\n`+a.map((p,i)=>`【第 ${i+1} 則，配圖 ${t==='X'?'x':'threads'}-${i+1}.png】\n${p}`).join('\n\n');
 fs.writeFileSync(path.join(out,'貼文.txt'),sec('Threads',d.social.threads)+'\n\n\n'+sec('X',d.social.x)+'\n');console.log('社群圖文已產生');
}
