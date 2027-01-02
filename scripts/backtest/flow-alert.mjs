// 「個股異常買賣」回測：法人單日／近 5 日異常大買、大賣之後的股價表現。
// 用法：node --max-old-space-size=6000 scripts/backtest/flow-alert.mjs （需要 /tmp/bt2020～2025，見 rule-a/README.md）
// 訊號＝收盤後才公布，所以隔天開盤買、第 N 個交易日收盤算；報酬已還原除權息，未扣成本。超額＝減同一天全部流動股平均。
import fs from 'node:fs';import {S,dates} from './theme/core.mjs';
const ROOT='/home/claude/sector-atlas/dist/client/',NS=[1,3,5,10,20,60];
const di=new Map(dates.map((d,i)=>[d,i])),F={};// code -> date -> [foreign,trust,dealer|null]
const put=(c,d,r)=>{(F[c]??=new Map()).set(d,r)};
for(const y of [2020,2021,2022,2023,2024,2025]){const j=JSON.parse(fs.readFileSync(`/tmp/bt${y}/flows.json`));for(const [d,o] of Object.entries(j))for(const [c,r] of Object.entries(o))put(c,d,r)}
const iso=d=>d.slice(0,4)+'-'+d.slice(4,6)+'-'+d.slice(6);
for(const f of fs.readdirSync(ROOT+'flows-history'))if(/^\d{4}\.json$/.test(f))for(const r of JSON.parse(fs.readFileSync(ROOT+'flows-history/'+f)).rows){const d=iso(r[0]),c=f.slice(0,4);if(d>'2025-12-05')put(c,d,[r[1]||0,r[2]||0,null])}
for(const f of fs.readdirSync(ROOT+'data/days').filter(f=>/^\d{4}-/.test(f))){const j=JSON.parse(fs.readFileSync(ROOT+'data/days/'+f));for(const [c,r] of Object.entries(j.flows||{}))put(c,j.date,[r[0]||0,r[1]||0,r[2]??null])}
const fdays=new Map();for(const m of Object.values(F))for(const d of m.keys())fdays.set(d,(fdays.get(d)||0)+1);
const bad=dates.filter(d=>d>='2020-01-01'&&(fdays.get(d)||0)<1000);console.log('法人資料不足的交易日',bad.length,bad.slice(0,10).join(' '));
const FT=process.env.FT==='1';
// 每天的比較基準：20 日均成交額 ≥ 3000 萬的普通股平均
const base=NS.map(()=>new Map());const rows=[];
const fwd=(a,i,n)=>{const e=a[i+1],x=a[i+n];return e&&x?x.c/e.o-1:null};
const avgAbs=(v,from,to)=>{let s=0,n=0;for(let k=from;k<to;k++){if(v[k]==null)return null;s+=Math.abs(v[k]);n++}return s/n};
for(const [c,{a}] of Object.entries(S)){if(/^00/.test(c))continue;const fm=F[c];if(!fm)continue;
 const full=a.map(b=>{const r=fm.get(b.date);return r?r[2]!=null:null});
 const mk=useD=>a.map(b=>{const r=fm.get(b.date);if(!r)return (fdays.get(b.date)||0)>1000?0:null;const n=r[0]+r[1]+(useD?(r[2]||0):0);return b.v>0?n*(b.t/b.v)/1e8:0});
 const vAll=mk(true),vFT=mk(false);
 for(let i=20;i<a.length-1;i++){const b=a[i];if(b.date<'2020-01-01'||!(b.t20>=3e7)||!(b.t>0))continue;
  const e=a[i+1];if(Date.parse(e.date)-Date.parse(b.date)>20*864e5)continue;
  const r=NS.map(n=>fwd(a,i,n));
  NS.forEach((n,k)=>{if(r[k]!=null){const m=base[k].get(b.date)||base[k].set(b.date,[0,0]).get(b.date);m[0]+=r[k];m[1]++}});
  const dealerOk=!FT&&!full.slice(i-20,i+1).includes(false),v=dealerOk?vAll:vFT;const p=avgAbs(v,i-20,i);if(p==null||v[i]==null)continue;
  const t=b.t/1e8,times=Math.abs(v[i])/Math.max(p,.05),share=Math.abs(v[i])/t;
  const day=Math.abs(v[i])>=1&&times>=4&&share>=.1;
  // 近 5 日：累計 vs 前面 20 個「5 日累計」的平均絕對值
  let w=null,wt=0,ws=0;if(i>=29){const sum=k=>v[k]+v[k-1]+v[k-2]+v[k-3]+v[k-4];w=sum(i);let q=0,ok=true;for(let k=i-24;k<=i-5;k++){if(k<4||v[k-4]==null){ok=false;break}q+=Math.abs(sum(k))}
   if(ok){let tt=0;for(let k=i-4;k<=i;k++)tt+=a[k].t/1e8;wt=Math.abs(w)/Math.max(q/20,.1);ws=Math.abs(w)/tt}}
  const week=w!=null&&Math.abs(w)>=2&&wt>=4&&ws>=.1;
  const chg=b.c/a[i-1].c-1,limit=e.o/b.c-1>=.095&&e.h===e.l;
  const x=fm.get(b.date)||[0,0,0],f=Math.abs(x[0]),tr=Math.abs(x[1]),de=Math.abs(x[2]||0);
  rows.push({c,d:b.date,i:di.get(b.date),day,week,s:day?Math.sign(v[i]):0,sw:week?Math.sign(w):0,times,share,wt,chg,limit,gap:e.o/b.c-1,r,up:b.m60!=null&&b.c>b.m60,t20:b.t20,lead:f>=tr&&f>=de?'外資':tr>=de?'投信':'自營',vr:b.t/b.t20,prev5:v[i-1]+v[i-2]+v[i-3]+v[i-4]+v[i-5]});
 }}
console.log('樣本（股票×日）',rows.length);
for(const x of rows)x.ex=x.r.map((r,k)=>{if(r==null)return null;const m=base[k].get(x.d);return r-m[0]/m[1]});
const med=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[s.length>>1]:NaN},mean=a=>a.reduce((s,x)=>s+x,0)/a.length,p=x=>(x*100).toFixed(2).padStart(6);
// t 值：先把同一個月的超額平均，再看月與月之間是否穩定
const tstat=(l,k)=>{const m=new Map();for(const x of l)if(x.ex[k]!=null){const q=x.d.slice(0,7);(m.get(q)||m.set(q,[]).get(q)).push(x.ex[k])}const a=[...m.values()].map(mean);const u=mean(a),sd=Math.sqrt(a.reduce((s,x)=>s+(x-u)**2,0)/(a.length-1));return u/sd*Math.sqrt(a.length)};
function show(name,l,ks=NS.map((_,k)=>k)){console.log(`\n■ ${name}：${l.length} 次`);for(const k of ks){const e=l.filter(x=>x.ex[k]!=null);if(e.length<20)continue;console.log(`  ${String(NS[k]).padStart(2)}日 報酬${p(mean(e.map(x=>x.r[k])))}% 上漲比例${p(mean(e.map(x=>x.r[k]>0?1:0)))}% | 超額${p(mean(e.map(x=>x.ex[k])))}% 中位${p(med(e.map(x=>x.ex[k])))}% 贏平均${p(mean(e.map(x=>x.ex[k]>0?1:0)))}% t=${tstat(e,k).toFixed(1)}`)}}
const ok=rows.filter(x=>!x.limit),B=ok.filter(x=>x.s>0),A=ok.filter(x=>x.s<0),WB=ok.filter(x=>x.sw>0),WA=ok.filter(x=>x.sw<0);
console.log('買不到（一字漲停）排除',rows.filter(x=>x.s>0&&x.limit).length);
show('全部流動股（基準）',ok);show('當日異常大買',B);show('當日異常大賣',A);show('5日異常大買',WB);show('5日異常大賣',WA);
// 對照組：同一天、當日漲跌幅最接近、成交放大程度相近，但法人沒有異常
function control(ev){const byD=new Map();for(const x of ok)if(!x.day&&!x.week)(byD.get(x.d)||byD.set(x.d,[]).get(x.d)).push(x);return ev.map(x=>{let best=null,bd=1e9;for(const y of byD.get(x.d)||[]){const q=Math.abs(y.chg-x.chg)*50+Math.abs(Math.log(y.vr/x.vr))+Math.abs(Math.log(y.t20/x.t20))*.3;if(q<bd&&y.c!==x.c){bd=q;best=y}}return best}).filter(Boolean)}
for(const [n,l] of [['當日大買',B],['當日大賣',A],['5日大買',WB],['5日大賣',WA]])show('對照組：'+n,control(l),[0,2,3,4,5]);
console.log('\n==== 逐年超額（5日／20日）');
for(const [n,l] of [['當日大買',B],['當日大賣',A],['5日大買',WB],['5日大賣',WA]])console.log(n,[2020,2021,2022,2023,2024,2025,2026].map(y=>{const q=l.filter(x=>x.d.startsWith(y));const g=k=>{const e=q.filter(x=>x.ex[k]!=null).map(x=>x.ex[k]);return p(mean(e)).trim()};return `${y}:${q.length}次 ${g(2)}/${g(4)}`}).join(' | '));
console.log('\n==== 細分（超額 5/10/20/60 日）');const line=(n,l)=>console.log(n.padEnd(22),String(l.length).padStart(6),[2,3,4,5].map(k=>{const e=l.filter(x=>x.ex[k]!=null);return e.length<50?'   -  ':p(mean(e.map(x=>x.ex[k])))+'(t'+tstat(e,k).toFixed(1)+')'}).join(' '));
for(const [n,l,tm] of [['當日買',B,'times'],['當日賣',A,'times'],['5日買',WB,'wt'],['5日賣',WA,'wt']]){for(const [m,f] of [['4-8倍',x=>x[tm]<8],['8倍+',x=>x[tm]>=8],['外資為主',x=>x.lead==='外資'],['投信為主',x=>x.lead==='投信'],['自營為主',x=>x.lead==='自營'],['季線上',x=>x.up],['季線下',x=>!x.up],['當日漲≥5%',x=>x.chg>=.05],['當日-2~5%',x=>x.chg<.05&&x.chg>-.02],['當日跌≥2%',x=>x.chg<=-.02],['日均額<3億',x=>x.t20<3e8],['日均額3-10億',x=>x.t20>=3e8&&x.t20<1e9],['日均額≥10億',x=>x.t20>=1e9],['隔日開高>3%',x=>x.gap>.03],['隔日開≤3%',x=>x.gap<=.03],['前5日同向',x=>x.prev5*(x.s||x.sw)>0],['前5日反向',x=>x.prev5*(x.s||x.sw)<=0]])line(n+' '+m,l.filter(f))}
line('當日買＋5日買',B.filter(x=>x.sw>0));line('當日賣＋5日賣',A.filter(x=>x.sw<0));
const g=new Map();for(const x of rows)if(x.day)g.set(x.d,(g.get(x.d)||0)+1);console.log('每天當日異常檔數中位',med([...g.values()]),'12/31',g.get('2026-12-31'));

// ==== 第二部分（MORE=1）：籌碼比技術早還是晚？和試驗 A／B 比較、產業層級
if(process.env.MORE){const {TR,groups}=await import('./theme/core.mjs');
 const key=new Map(rows.map(x=>[x.c+x.d,x]));
 // 1) 訊號前後走勢（超額，相對同日平均）
 const PW=[['前20日',-21,-1],['前5日',-6,-1],['當天',-1,0]],pb=PW.map(()=>new Map()),pr=x=>{const a=S[x.c].a,i=S[x.c].idx.get(x.d);return PW.map(([,f,t])=>i+f>=0?a[i+t].c/a[i+f].c-1:null)};
 for(const x of rows){x.p=pr(x);x.p.forEach((v,k)=>{if(v!=null){const m=pb[k].get(x.d)||pb[k].set(x.d,[0,0]).get(x.d);m[0]+=v;m[1]++}})}
 const pe=(l,k)=>mean(l.filter(x=>x.p[k]!=null).map(x=>x.p[k]-pb[k].get(x.d)[0]/pb[k].get(x.d)[1]));
 console.log('\n==== 訊號「之前」的超額');for(const [n,l] of [['當日大買',B],['當日大賣',A],['5日大買',WB],['5日大賣',WA]])console.log(n,PW.map((w,k)=>w[0]+p(pe(l,k))+'%').join('  '));
 // 2) 技術名次首次進前 50（前 20 天都不在）前後，異常大買落在哪一天
 const dset=new Map();for(const x of rows)if(x.day)dset.set(x.c+x.i,x.s);const EV=[],off=new Map(),offS=new Map();
 for(const [c,m] of TR){let last=-99;const ds=[...m.keys()].filter(d=>d>='2020-02-15').sort();for(const d of ds){const i=di.get(d);if(!(m.get(d)<=50))continue;if(i-last>20){const x=key.get(c+d);if(x&&!x.limit)EV.push(x)}last=i}}
 for(const x of EV)for(let k=-10;k<=10;k++){const s=dset.get(x.c+(x.i+k));if(s>0)off.set(k,(off.get(k)||0)+1);if(s<0)offS.set(k,(offS.get(k)||0)+1)}
 console.log('\n==== 技術名次「新進前 50」',EV.length,'次；各天出現異常大買的次數');console.log([...Array(21)].map((_,j)=>`${j-10}:${off.get(j-10)||0}`).join(' '));
 const had=(x,a,b)=>{for(let k=a;k<=b;k++)if(dset.get(x.c+(x.i+k))>0)return true;return false};
 show('技術新進前50',EV,[2,3,4,5]);show('技術新進前50，且當天或前5天有異常大買',EV.filter(x=>had(x,-5,0)),[2,3,4,5]);show('技術新進前50，沒有異常大買',EV.filter(x=>!had(x,-5,0)),[2,3,4,5]);
 const early=B.filter(x=>{const r=TR.get(x.c);if(!r)return false;for(let k=0;k<=20;k++){const d=dates[x.i-k];if(r.get(d)<=50)return false}return true});show('籌碼先到：異常大買時技術還沒進前50（近20日都沒有）',early,[2,3,4,5]);
 console.log('  其中之後20日內進前50的比例',p(mean(early.map(x=>{for(let k=1;k<=20;k++)if(TR.get(x.c)?.get(dates[x.i+k])<=50)return 1;return 0}))));
 // 3) 用同一把尺看 A、B 的買進訊號
 for(const q of ['a','b']){const f=`${process.env.VIZ||'/tmp/viz'}/trades-${q}.json`;if(!fs.existsSync(f)){console.log('缺',f);continue}const T=JSON.parse(fs.readFileSync(f)),l=T.map(t=>{const x=key.get(t.c+t.sig);return x&&{...x,ret:t.ret}}).filter(Boolean);
  show(`試驗 ${q.toUpperCase()} 回測的買進訊號（${T.length} 筆）`,l,[2,3,4,5]);
  for(const [n,g] of [['買前5天內有異常大買',x=>had(x,-5,0)],['沒有',x=>!had(x,-5,0)]]){const z=l.filter(g);console.log('   ',n,z.length,'筆 平均損益',mean(z.map(x=>x.ret)).toFixed(2)+'%','勝率',(mean(z.map(x=>x.ret>0?1:0))*100).toFixed(0)+'%')}}
 // 4) 模擬帳戶：同 A 的資金與出場，只把進場換成異常大買
 const M=S['0050'],m20=d=>{const b=M.a[M.idx.get(d)];return b&&b.c>b.m20},by=new Map();for(const x of rows)if(x.s>0||x.sw>0)(by.get(x.d)||by.set(x.d,[]).get(x.d)).push(x);
 function port({sig,hold,slots=10,mkt=true,up=false,sort=(x,y)=>y.times-x.times},from='2020-01-01',to='2026-12-24'){let cash=1,v=1,pk=1,mdd=0,n=0,win=0;const open=[];for(const d of dates.filter(d=>d>=from&&d<=to)){
   const px=t=>{const i=S[t.c].idx.get(d);if(i!=null)t.last=S[t.c].a[i].c;return t.last};
   for(let k=open.length-1;k>=0;k--){const t=open[k],{a,idx}=S[t.c],i=idx.get(d);if(i==null||i<=t.ei)continue;const b=a[i];let out=false;if(hold)out=i-t.ei>=hold-1;else{if(b.c<=t.e*.93||b.c<b.m60)out=true;if(t.pk>=t.e*1.1){let lo=1e9;for(let q=i-10;q<i;q++)lo=Math.min(lo,a[q].l);if(b.c<lo)out=true}t.pk=Math.max(t.pk,b.c)}if(out&&!(b.c<=a[i-1].c*.905&&b.c<=b.l+1e-9)){cash+=t.sh*b.c*(1-.004425);n++;if(b.c/t.e-1>.00585)win++;open.splice(k,1)}}
   v=cash+open.reduce((s,t)=>s+t.sh*px(t),0);pk=Math.max(pk,v);mdd=Math.min(mdd,v/pk-1);if(mkt&&!m20(d))continue;
   for(const x of (by.get(d)||[]).filter(x=>x[sig]>0&&(!up||x.up)).sort(sort)){if(open.length>=slots)break;if(x.limit||x.gap>.03||open.some(t=>t.c===x.c))continue;const i=S[x.c].idx.get(d),e=S[x.c].a[i+1];if(!e||e.date>to)continue;const amt=Math.min(v/slots,cash/1.001425);if(amt<v/slots*.5)break;cash-=amt*1.001425;open.push({c:x.c,ei:i+1,e:e.o,sh:amt/e.o,pk:0,last:e.o})}}
  return `總報酬 ${((v-1)*100).toFixed(0)}% 最大回落 ${(mdd*100).toFixed(0)}% ${n}筆 勝率${(win/n*100).toFixed(0)}%`}
 console.log('\n==== 模擬帳戶 2020～2026/12/24（10 檔，含成本）');
 for(const [n,o] of [['當日大買，A 的出場',{sig:'s'}],['當日大買，A 的出場，季線上',{sig:'s',up:true}],['當日大買，抱20日',{sig:'s',hold:20}],['當日大買，抱60日',{sig:'s',hold:60}],['5日大買，A 的出場',{sig:'sw'}],['5日大買，抱20日',{sig:'sw',hold:20}],['5日大買，抱60日',{sig:'sw',hold:60}],['當日大買，A的出場，改依金額佔比排',{sig:'s',sort:(x,y)=>y.share-x.share}],['當日大買，A的出場，改依成交額排',{sig:'s',sort:(x,y)=>y.t20-x.t20}]])console.log(n.padEnd(22,'　'),port(o));
 {const a=M.a.filter(b=>b.date>='2020-01-01'&&b.date<='2026-12-24'),p0=M.a.filter(b=>b.date<'2020-01-01').at(-1).c;let k=p0,m=0;for(const b of a){k=Math.max(k,b.c);m=Math.min(m,b.c/k-1)}console.log('0050 抱著不動',((a.at(-1).c/p0-1)*100).toFixed(0)+'%','最大回落',(m*100).toFixed(0)+'%')}
 // 5) 產業：成員合計，當日 ≥ 平常 3 倍且 ≥ 3 億
 const ev=[[],[]];const val=new Map();for(const x of rows)val.set(x.c+x.i,x);
 const gnet=groups.map(g=>{const o=new Float64Array(dates.length);for(const c of g.mem){const fm=F[c],s=S[c];if(!fm||!s)continue;for(const [d,r] of fm){const i=s.idx.get(d),k=di.get(d);if(i==null||k==null)continue;const b=s.a[i];if(b.v>0)o[k]+=(r[0]+r[1])*(b.t/b.v)/1e8}}return o});
 const res={買:[],賣:[],買5:[],賣5:[]};groups.forEach((g,gi)=>{const o=gnet[gi];for(let i=30;i<dates.length-1;i++){if(dates[i]<'2020-02-15')continue;const mem=g.mem.map(c=>val.get(c+i)).filter(Boolean);if(mem.length<3)continue;const ex=NS.map((_,k)=>{const e=mem.filter(x=>x.ex[k]!=null);return e.length?mean(e.map(x=>x.ex[k])):null}),r=NS.map((_,k)=>{const e=mem.filter(x=>x.r[k]!=null);return e.length?mean(e.map(x=>x.r[k])):null});
  let u=0;for(let k=i-20;k<i;k++)u+=Math.abs(o[k]);u/=20;if(Math.abs(o[i])>=3&&Math.abs(o[i])>=3*u)res[o[i]>0?'買':'賣'].push({d:dates[i],ex,r});
  const s5=k=>o[k]+o[k-1]+o[k-2]+o[k-3]+o[k-4];let u5=0;for(let k=i-24;k<=i-5;k++)u5+=Math.abs(s5(k));u5/=20;if(Math.abs(s5(i))>=6&&Math.abs(s5(i))>=3*u5)res[s5(i)>0?'買5':'賣5'].push({d:dates[i],ex,r})}});
 console.log('\n==== 產業',groups.length,'組');show('產業當日異常買',res.買);show('產業當日異常賣',res.賣);show('產業5日異常買',res.買5);show('產業5日異常賣',res.賣5);
}
