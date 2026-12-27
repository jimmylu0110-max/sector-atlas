// 把 A 或 B 的連續 7 年回測匯出成「逐筆看圖」用的資料：S=A|B OUT=<資料夾> node export-trades.mjs
import fs from 'node:fs';
const S=process.env.S,OUT=process.env.OUT,FROM='2020-01-01',TO='2026-12-24',PRE=80,POST=80;
const nm=new Map(JSON.parse(fs.readFileSync('/home/claude/sector-atlas/dist/client/stock-directory.json')).rows.map(r=>[r.symbol,r.name]));
const r4=x=>x==null?null:+Number(x).toPrecision(5),pc=x=>x==null?null:+(x*100).toFixed(1);let R,barsOf,curveB;
if(S==='A'){process.env.Y='all';process.env.MF5??='/tmp/mf5pos.json';const C=await import('./rule-a/core.mjs');R=C.portfolio({liq:3e7,fresh:10,extMax:15,stop:.07,trig:.10,lb:10,gap:.03,slots:10,mkt:'20'},FROM,TO);barsOf=c=>C.bars[c];curveB=C.bars['0050'];
 R.T=R.log.map(t=>{const f=t.sig;return {c:t.c,sig:t.d,ei:t.i+1,xi:t.j,entry:t.entry,px:t.px,ret:t.ret,why:t.why,buy:{rank:f.rank,tier:['領先','前段','預備'][f.tier-1],tdays:f.days,cr:f.cr<9000?f.cr:null,mf:f.mf,ext:+f.ext.toFixed(1),mk:f.m.src,mc:r4(f.m.c),mm:r4(f.m.m20)}}});
}else{const C=await import('./theme/core.mjs');R=C.run({slots:3,hot:5,heatKey:'h60',needUp:true,liq:5e7,support:.85,ext:.1,rank:'r120',stop:.12,exit:'ma60',trail:.2,mkt:'a60'},FROM,TO);barsOf=c=>C.S[c].a;curveB=C.S['0050'].a;
 R.T=R.log.map(t=>{const s=C.S[t.c],b=s.a[t.ei-1],hot=C.heat.get(t.sig).slice().sort((x,y)=>(y.h60??-9)-(x.h60??-9)).slice(0,5),k=hot.findIndex(h=>h.g.id===t.g),m=C.S['0050'].a[C.S['0050'].idx.get(t.sig)];return {c:t.c,sig:t.sig,ei:t.ei,xi:s.idx.get(t.out),entry:t.entry,px:t.px,ret:t.ret,why:t.why.replace('60日線','60日線'),buy:{theme:t.gname,hk:k+1,h60:pc(hot[k]?.h60),r120:pc(b.r120),rk:t.rk,nc:t.nc,ab:pc(b.ab60),ext:pc(b.c/b.m20-1),mk:'0050',mc:r4(m.c),mm:r4(m.m60)}}});}
const stop=S==='A'?.07:.12,out=[],years={};
R.T.sort((x,y)=>{const a=barsOf(x.c)[x.ei].date,b=barsOf(y.c)[y.ei].date;return a<b?-1:a>b?1:x.c<y.c?-1:1});
R.T.forEach((t,n)=>{const a=barsOf(t.c),i0=Math.max(0,t.ei-PRE),i1=Math.min(a.length-1,t.xi+POST),id=S+(n+1),ma=i=>{if(i<59)return null;let s=0;for(let k=i-59;k<=i;k++)s+=a[k].c;return s/60};
 const B=[];for(let i=i0;i<=i1;i++){const b=a[i];B.push([b.date.slice(2),r4(b.o),r4(b.h),r4(b.l),r4(b.c),r4(ma(i))])}
 // 觸發賣出的那天（A 若收盤鎖跌停，實際賣出會晚一天以上）
 let pk=0,tr=null,low=null,xs=t.xi;for(let k=t.ei;k<=t.xi;k++){const m=ma(k);let hit=null;if(a[k].c<=t.entry*(1-stop))hit='停損';else if(S==='A'&&pk>=t.entry*1.1){low=Math.min(...a.slice(Math.max(0,k-10),k).map(x=>x.l));if(a[k].c<low)hit='移動停利'}if(!hit&&m!=null&&a[k].c<m)hit='跌破60日線';if(S==='B'&&k===t.ei)hit=null;pk=Math.max(pk,a[k].c);if(hit){xs=k;tr=hit;break}}
 const hold=a.slice(t.ei,t.xi+1),hi=Math.max(...hold.map(b=>b.c)),lo=Math.min(...hold.map(b=>b.c)),aft=k=>a[t.xi+k]?pc(a[t.xi+k].c/t.px-1):null,y=a[t.ei].date.slice(0,4);
 out.push({id,s:S,y,c:t.c,n:nm.get(t.c)||t.c,sig:t.sig,in:a[t.ei].date,out:a[t.xi].date,e:r4(t.entry),x:r4(t.px),ret:pc(t.ret),days:t.xi-t.ei+1,why:t.why,buy:t.buy,gap:pc(t.entry/a[t.ei-1].c-1),sell:{d:a[xs].date,c:r4(a[xs].c),stop:r4(t.entry*(1-stop)),ma:r4(ma(xs)),low:t.why==='移動停利'?r4(low):null,late:xs!==t.xi,chk:tr===t.why||t.why==='持有中'},hi:pc(hi/t.entry-1),lo:pc(lo/t.entry-1),a20:aft(20),a60:aft(60),b:t.ei-i0,z:t.xi-i0});
 (years[y]??=[]).push({id,k:B})});
const nd=a=>'['+a.map(x=>JSON.stringify(x)).join(',\n')+']';
fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(`${OUT}/trades-${S.toLowerCase()}.json`,nd(out));for(const [y,a] of Object.entries(years))fs.writeFileSync(`${OUT}/bars-${S.toLowerCase()}-${y}.json`,nd(a));
const p0=curveB.filter(b=>b.date<FROM).at(-1).c,m=new Map(curveB.map(b=>[b.date,b.c/p0]));let lb=1;fs.writeFileSync(`${OUT}/equity-${S.toLowerCase()}.json`,nd(R.curve.map(([d,v])=>[d,+v.toFixed(4),+(lb=m.get(d)??lb).toFixed(4)])));
const w=out.filter(t=>t.ret>0),av=a=>(a.reduce((s,x)=>s+x,0)/a.length).toFixed(1);console.log(S,'總',R.eq,'回落',R.mdd,'筆',out.length,'勝',w.length,'抱',av(out.map(t=>t.days)),'賺均',av(w.map(t=>t.ret)),'賠均',av(out.filter(t=>t.ret<=0).map(t=>t.ret)),'原因不一致',out.filter(t=>!t.sell.chk).map(t=>t.id+t.c+t.why),'延後賣',out.filter(t=>t.sell.late).length);
const c={};for(const t of out)(c[t.why]??=[]).push(t.ret);for(const k in c)console.log(k,c[k].length,av(c[k]));console.log('賣後60天均',av(out.filter(t=>t.a60!=null).map(t=>t.a60)));console.log(out.slice().sort((x,y)=>y.ret-x.ret).slice(0,10).map(t=>t.n+t.c+' '+t.in+'~'+t.out+' '+t.ret+' '+t.days+'天').join('\n'));
