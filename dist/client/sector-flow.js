/* 錢流去哪：放在「產業排行」最上方，看三大法人的錢買賣了哪些題材。
   金額＝（外資＋投信＋自營商）買賣超股數 × 當天收盤價，單位億元，屬於估算；只用兩個市場都公布的日子。
   同一檔股票會算進多個題材（例：台積電），所以由同一檔撐起來的題材併成一列，並寫出是哪一檔。 */
let sectorFlowMode='day',sectorFlowMore=false,sectorFlowOpen=null,sectorFlowCache=null;
try{if(localStorage.getItem('atlas-sector-flow-v1')==='week')sectorFlowMode='week'}catch{}
function sectorFlowDates(){return Object.keys(flowDays).filter(d=>flowDays[d]?.markets?.TWSE==='ok'&&flowDays[d]?.markets?.TPEX==='ok').sort().slice(-5)}
function sectorFlowData(){
 const dates=sectorFlowDates();if(dates.length<5)return null;
 const days=dates.map(d=>flowDays[d]),c=sectorFlowCache;
 if(c&&Date.now()-c.at<20000&&c.days.every((d,i)=>d===days[i]))return c.data;
 const iso=dates.map(d=>d.slice(0,4)+'-'+d.slice(4,6)+'-'+d.slice(6)),amounts=new Map();let need=0,got=0;
 const amount=co=>{
  if(amounts.has(co.yahoo))return amounts.get(co.yahoo);
  const by=new Map((quotes[co.yahoo]?.bars||[]).slice(-12).map(b=>[b.date,b.c])),out=days.map((day,i)=>{
   const x=day.details?.[co.symbol],n=day.rows?.[co.symbol]??(x?(x.foreign||0)+(x.trust||0)+(x.dealer||0):null);if(!finite(n)||!n)return 0;
   need++;const close=by.get(iso[i]);if(!(close>0))return 0;got++;return n*close/1e8});
  amounts.set(co.yahoo,out);return out};
 const groups=chain.filter(g=>!g.external&&!g.referenceSegment).map(g=>({g,members:[...new Map(parseCompanies(g).filter(co=>co.market==='TW').map(co=>[co.yahoo,co])).values()]})).filter(x=>x.members.length>=3);
 // 官方大分類：多數成員已經在細分題材裡的（例：半導體）就不重複列
 const fine=new Set(groups.filter(x=>!/^official-/.test(x.g.id)).flatMap(x=>x.members.map(co=>co.yahoo)));
 const rows=groups.filter(x=>!/^official-/.test(x.g.id)||x.members.filter(co=>fine.has(co.yahoo)).length<=x.members.length/2).map(({g,members})=>{
  const list=members.map(co=>{const a=amount(co);return {co,day:a[4],week:a.reduce((s,v)=>s+v,0)}}),sum=k=>list.reduce((s,x)=>s+x[k],0);
  return {g,list,day:sum('day'),week:sum('week')}});
 const data=need&&got/need>=.9?{date:iso[4],from:iso[0],rows}:null;
 sectorFlowCache={at:Date.now(),days,data};return data;
}
// 一檔股票佔了題材裡一半以上的進出，就算「由這一檔帶動」
function sectorFlowSide(rows,key,sign){
 const out=[],byLead=new Map();
 for(const r of rows.filter(r=>sign*r[key]>=.05).sort((a,b)=>sign*(b[key]-a[key]))){
  const moves=r.list.filter(x=>x[key]).sort((a,b)=>Math.abs(b[key])-Math.abs(a[key])),gross=moves.reduce((s,x)=>s+Math.abs(x[key]),0),top=moves[0];
  const lead=top&&sign*top[key]>0&&Math.abs(top[key])>=gross*.5?top:null,same=lead&&byLead.get(lead.co.yahoo);
  const row={r,lead,moves,also:[],n:r.list.filter(x=>sign*x[key]>0).length};
  if(same){
   // 標題優先用主要產業，不用延伸題材（ref-）：台積電被賣，標題是「晶圓製造」，不是「玻璃基板」
   if(/^ref-/.test(same.r.g.id)&&!/^ref-/.test(r.g.id)){row.also=[same.r,...same.also];out[out.indexOf(same)]=row;byLead.set(lead.co.yahoo,row)}else same.also.push(r);
   continue}
  out.push(row);if(lead)byLead.set(lead.co.yahoo,row);
 }
 return out.sort((a,b)=>sign*(b.r[key]-a.r[key]));
}
const sectorFlowMoney=v=>{const n=Math.abs(v)>=10?Math.round(v):Math.round(v*10)/10;return `<b class="${v>0?'positive':'negative'}">${v>0?'+':'−'}${Math.abs(n).toLocaleString()} 億</b>`};
const sectorFlowName=g=>esc(g.name.replace('（官方分類）',''));
function sectorFlowTag(r){const prior=r.week-r.day;return r.day>0?(prior>0?['持續買超','buy']:['轉為買超','turn']):(prior<0?['持續賣超','sell']:['轉為賣超','turn'])}
function sectorFlowMarkup(){
 const d=sectorFlowData(),week=sectorFlowMode==='week',today=new Date(Date.now()+8*3600000).toISOString().slice(0,10),md=s=>Number(s.slice(5,7))+'/'+Number(s.slice(8));
 const head=`<div class="sf-top"><b>錢流去哪</b><span class="sf-modes"><button type="button" data-sf-mode="day" aria-pressed="${!week}" class="${week?'':'on'}">${d&&d.date!==today?md(d.date):'今日'}</button><button type="button" data-sf-mode="week" aria-pressed="${week}" class="${week?'on':''}">近 5 日</button></span></div>`;
 if(!d)return `<section class="sector-flow">${head}<p class="sf-note">法人資料載入中…</p></section>`;
 const key=week?'week':'day',limit=sectorFlowMore?8:3,sides=[['買最多',1],['賣最多',-1]].map(([t,s])=>[t,s,sectorFlowSide(d.rows,key,s)]),max=Math.max(...sides.flatMap(x=>x[2].slice(0,1).map(y=>Math.abs(y.r[key]))),.1);
 const row=(x,sign)=>{const {r,lead}=x,open=sectorFlowOpen===r.g.id,[tag,tone]=sectorFlowTag(r);
  const why=lead?`主要是${esc(lead.co.name)} ${sectorFlowMoney(lead[key])}`:`${x.n}/${r.list.length} 檔在${sign>0?'買':'賣'}`;
  const also=x.also.length?`<span class="sf-also">也帶動${sign>0?'':'（賣超）'}：${x.also.slice(0,3).map(a=>sectorFlowName(a.g)).join('、')}${x.also.length>3?` 等 ${x.also.length} 個題材`:''}</span>`:'';
  const detail=open?`<div class="sf-detail">${x.moves.slice(0,6).map(m=>`<button type="button" class="momentum-stock-link" data-company="${esc(m.co.yahoo)}">${esc(m.co.name)} ${sectorFlowMoney(m[key])}</button>`).join('')}<button type="button" class="sf-go" data-sector-open="${esc(r.g.id)}">看這個產業 ›</button></div>`:'';
  return `<div class="sf-row"><button type="button" class="sf-main" data-sf-row="${esc(r.g.id)}" aria-expanded="${open}"><span class="sf-l1"><b>${sectorFlowName(r.g)}</b>${sectorFlowMoney(r[key])}</span><span class="sf-l2"><span>${why}</span><i data-tone="${tone}">${tag}</i></span><em class="${sign>0?'buy':'sell'}" style="--w:${Math.max(2,Math.abs(r[key])/max*100).toFixed(0)}%"></em></button>${also}${detail}</div>`};
 return `<section class="sector-flow">${head}<div class="sf-cols">${sides.map(([t,s,list])=>`<div><h4>法人${t}</h4>${list.slice(0,limit).map(x=>row(x,s)).join('')||'<p class="sf-note">沒有</p>'}</div>`).join('')}</div><button type="button" class="sf-more" data-sf-more>${sectorFlowMore?'收合':'看更多題材'}</button><p class="sf-note">${week?`${md(d.from)}～${md(d.date)} 合計`:`${md(d.date)} 收盤後`} · 外資＋投信＋自營商，買賣超股數 × 收盤價估算，不含散戶。同一檔股票會算進多個題材。</p></section>`;
}
const sectorFlowRankBase=sectorRankMarkup;
sectorRankMarkup=function(...args){let flow='';try{flow=sectorFlowMarkup()}catch(e){console.warn('sector-flow',e)}return flow+sectorFlowRankBase(...args)};
momentumBoard.addEventListener('click',e=>{
 const m=e.target.closest('[data-sf-mode]');if(m){sectorFlowMode=m.dataset.sfMode;sectorFlowOpen=null;try{localStorage.setItem('atlas-sector-flow-v1',sectorFlowMode)}catch{}paintSectorRanking();return}
 if(e.target.closest('[data-sf-more]')){sectorFlowMore=!sectorFlowMore;paintSectorRanking();return}
 const r=e.target.closest('[data-sf-row]');if(r){sectorFlowOpen=sectorFlowOpen===r.dataset.sfRow?null:r.dataset.sfRow;paintSectorRanking()}
});
(()=>{const st=document.createElement('style');st.textContent=`
.sector-flow{border:1px solid var(--edge,rgba(120,140,150,.3));border-radius:12px;padding:10px 12px;margin:4px 2px 12px;font-size:13px;font-variant-numeric:tabular-nums}
.sf-top{display:flex;justify-content:space-between;align-items:center;gap:8px}.sf-top>b{font-size:16px}
.sf-modes{display:inline-flex;gap:4px}.sf-modes button{min-height:34px;padding:4px 12px;border-radius:8px;border:1px solid var(--edge,rgba(120,140,150,.4));background:none;color:inherit;font:inherit;cursor:pointer}
.sf-modes button.on{background:rgba(22,107,105,.16);font-weight:700}
.sf-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:0 24px}
.sf-cols h4{margin:10px 0 2px;font-size:12px;opacity:.75;font-weight:600}
.sf-row{border-top:1px solid var(--edge,rgba(120,140,150,.2));padding:2px 0 7px}
.sector-flow .sf-main{display:block;width:100%;min-height:44px;padding:6px 0 4px;background:none;border:0;color:inherit;font:inherit;text-align:left;cursor:pointer;white-space:normal}
.sf-l1,.sf-l2{display:flex;justify-content:space-between;align-items:baseline;gap:10px}.sf-l1{font-size:14px}.sf-l1>b:last-child{white-space:nowrap}
.sf-l2{font-size:12px;margin:2px 0 5px}.sf-l2>span{min-width:0}.sf-l2 i{font-style:normal;white-space:nowrap;padding:0 6px;border-radius:5px;background:rgba(120,140,150,.16)}
.sf-l2 i[data-tone=turn]{font-weight:700;outline:1px solid currentColor;outline-offset:-1px}
.sf-main em{display:block;height:5px;border-radius:3px;background:linear-gradient(90deg,var(--sf) var(--w),rgba(120,140,150,.16) var(--w))}.sf-main em.buy{--sf:#d6455d}.sf-main em.sell{--sf:#269d8e}
.sf-also{display:block;font-size:11.5px;opacity:.8;margin-top:3px}
.sf-detail{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.sector-flow .sf-detail button{min-height:36px;padding:4px 10px;border-radius:8px;border:1px solid var(--edge,rgba(120,140,150,.35));background:none;color:inherit;font:inherit;font-size:12.5px;cursor:pointer}
.sf-more{display:block;margin:6px auto 0;min-height:36px;padding:4px 16px;border-radius:8px}
.sf-note{font-size:11px;opacity:.65;margin:6px 0 0}`;document.head.append(st)})();
