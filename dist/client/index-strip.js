/* 排行榜分頁列和股票列表中間：加權、櫃買指數即時卡片（數字＋漲跌＋當日走勢小圖），
   做法仿券商 App。即時值每 5 秒（伺服器快取 4 秒），走勢每 20 秒更新（證交所每分鐘一點）；頁面在背景時不更新，省手機資源。點卡片開「大盤」。 */
(()=>{
 const css=`.index-strip{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:6px 0 8px}
.index-card{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;padding:8px 10px 4px;border-radius:12px;background:var(--card,rgba(127,127,127,.08));border:1px solid var(--edge,rgba(127,127,127,.2));min-width:0;overflow:hidden}
.index-card:focus-visible{outline:2px solid var(--accent,#3b82f6)}
.index-card .ic-name{font-size:13px;font-weight:600;color:var(--ink,inherit);white-space:nowrap}
.index-card .ic-code{font-size:11px;color:var(--sub,#8a8f98);margin-left:4px}
.index-card .ic-val{font-size:22px;font-weight:700;line-height:1.2;margin-top:2px;font-variant-numeric:tabular-nums;white-space:nowrap}
.index-card .ic-chg{font-size:12.5px;font-variant-numeric:tabular-nums;white-space:nowrap}
.index-card svg{display:block;width:100%;height:46px;margin-top:4px}
.index-card .ic-vol{font-size:11.5px;color:var(--sub,#8a8f98);white-space:nowrap;font-variant-numeric:tabular-nums;margin-top:1px;overflow:hidden;text-overflow:ellipsis}
.index-card .ic-vol b{font-weight:600}.index-card .ic-vol .vu{color:var(--rise,#d64550)}.index-card .ic-vol .vd{color:var(--fall,#2f9e6e)}
.index-card.up .ic-val,.index-card.up .ic-chg{color:var(--rise,#d64550)}
.index-card.down .ic-val,.index-card.down .ic-chg{color:var(--fall,#2f9e6e)}
@media (max-width:380px){.index-card .ic-val{font-size:19px}}`;
 const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
 const NAMES={TWSE:['加權指數','TSE'],TPEX:['櫃買指數','OTC']};
 const strip=document.createElement('div');strip.className='index-strip';strip.setAttribute('aria-label','大盤即時指數');
 strip.innerHTML=Object.entries(NAMES).map(([m,[n,c]])=>`<button type="button" class="index-card" data-index-card="${m}" aria-label="${n}，點開大盤"><div><span class="ic-name">${n}</span><span class="ic-code">${c}</span></div><span class="ic-val">—</span><span class="ic-chg">&nbsp;</span><span class="ic-vol">&nbsp;</span><svg viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true"></svg></button>`).join('');
 let live={},day={rows:{}},liveDate='';
 const fmt=(v,d=2)=>Number(v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
 function draw(){
  for(const m of Object.keys(NAMES)){
   const card=strip.querySelector(`[data-index-card="${m}"]`),b=live[m],r=day.rows?.[m],sameDay=b&&day.date===b.date;
   const ref=b?.reference??r?.ref,cur=b?.c??r?.pts?.at(-1)?.[1];
   let pts=(sameDay||!b?r?.pts:null)||[];
   if(b&&sameDay){const t=/^(\d{1,2}):(\d{2})/.exec(b.time||'');const tm=t?Number(t[1])*60+Number(t[2]):null;if(tm!=null){pts=pts.filter(p=>p[0]<tm).concat([[tm,b.c]])}}
   card.classList.toggle('up',cur>ref);card.classList.toggle('down',cur<ref);
   card.querySelector('.ic-val').textContent=Number.isFinite(cur)?fmt(cur):'—';
   const d=cur-ref,p=d/ref*100;
   card.querySelector('.ic-chg').textContent=Number.isFinite(d)&&ref?`${d>0?'▲':d<0?'▼':''}${fmt(Math.abs(d))} ${p>0?'+':''}${p.toFixed(2)}%`:' ';
   // 今日預估成交值（伺服器依過去幾天同一時間的量能比例推估）＋跟前一天比量增／量縮
   const tv=r?.turnover,vol=card.querySelector('.ic-vol');let vh='&nbsp;';
   if(tv&&day.date===(b?.date||day.date)&&Number.isFinite(tv.est)){const yi=(tv.est/100).toLocaleString('en-US',{maximumFractionDigits:0}),ch=tv.change;const tag=ch==null?'':Math.abs(ch)<0.03?`<b>量平</b>`:ch>0?`<b class="vu">量增 ${(ch*100).toFixed(0)}%</b>`:`<b class="vd">量縮 ${(Math.abs(ch)*100).toFixed(0)}%</b>`;vh=`${tv.closed?'成交':'預估量'} ${yi} 億　${tag}`}
   if(vol.innerHTML!==vh)vol.innerHTML=vh;vol.title=tv?`${tv.closed?'今日成交值':'今日預估成交值'}；比較：${tv.prevDate||'前一交易日'}（${tv.by||''}）；推估依據：${tv.basis||''}`:'';
   const svg=card.querySelector('svg');
   if(pts.length<2||!ref){svg.innerHTML='';continue}
   const x0=9*60,x1=13*60+30,vals=pts.map(p=>p[1]).concat([ref]),lo=Math.min(...vals),hi=Math.max(...vals),span=hi-lo||1;
   const X=t=>((Math.min(Math.max(t,x0),x1)-x0)/(x1-x0))*120,Y=v=>37-((v-lo)/span)*34;
   const line=pts.map((p,i)=>`${i?'L':'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(''),yr=Y(ref).toFixed(1),xa=X(pts[0][0]).toFixed(1),xb=X(pts.at(-1)[0]).toFixed(1);
   // 昨收虛線以上用紅色、以下用綠色（同一條線按位置切成兩色），面積填在線和昨收之間。
   const R='var(--rise,#d64550)',G='var(--fall,#2f9e6e)',area=`${line}L${xb} ${yr}L${xa} ${yr}Z`,ca='ica'+m,cb='icb'+m,ga='iga'+m,gb='igb'+m;
   svg.innerHTML=`<defs><clipPath id="${ca}"><rect x="0" y="0" width="120" height="${yr}"/></clipPath><clipPath id="${cb}"><rect x="0" y="${yr}" width="120" height="${(40-yr).toFixed(1)}"/></clipPath>
<linearGradient id="${ga}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${R}" stop-opacity=".35"/><stop offset="1" stop-color="${R}" stop-opacity=".05"/></linearGradient>
<linearGradient id="${gb}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${G}" stop-opacity=".35"/><stop offset="1" stop-color="${G}" stop-opacity=".05"/></linearGradient></defs>
<path d="${area}" fill="url(#${ga})" clip-path="url(#${ca})"/><path d="${area}" fill="url(#${gb})" clip-path="url(#${cb})"/>
<path d="${line}" fill="none" stroke="${R}" stroke-width="1.4" vector-effect="non-scaling-stroke" stroke-linejoin="round" clip-path="url(#${ca})"/>
<path d="${line}" fill="none" stroke="${G}" stroke-width="1.4" vector-effect="non-scaling-stroke" stroke-linejoin="round" clip-path="url(#${cb})"/>
<line x1="0" x2="120" y1="${yr}" y2="${yr}" stroke="var(--sub,#8a8f98)" stroke-width=".6" stroke-dasharray="2 2" vector-effect="non-scaling-stroke"/>`;
  }
 }
 // 盤中：每 5 秒更新數字；收盤後與假日：每 5 分鐘確認一次即可。
 const inSession=()=>{const n=new Date(Date.now()+8*3600e3),m=n.getUTCHours()*60+n.getUTCMinutes(),wd=n.getUTCDay();return wd>0&&wd<6&&m>=8*60+55&&m<=13*60+40};
 let lastDay=0,lastLive=0;
 async function tick(){
  if(document.hidden)return;const now=Date.now(),open=inSession();
  if(now-lastLive>=(open?5000:300000)){lastLive=now;try{const d=await fetch('/api/market-live',{cache:'no-store'}).then(r=>r.json());if(d?.rows&&Object.keys(d.rows).length){live=d.rows}}catch{}}
  if(now-lastDay>=(open?20000:600000)){lastDay=now;try{const d=await fetch('/api/index-intraday',{cache:'no-store'}).then(r=>r.json());if(d?.status==='ok'){day=d;if(typeof marketSetTurnover==='function')marketSetTurnover(d)}}catch{}}
  draw();
 }
 strip.addEventListener('click',e=>{const c=e.target.closest('[data-index-card]');if(!c)return;document.querySelector('[data-market-open]')?.click();setTimeout(()=>document.querySelector(`[data-overview-market="${c.dataset.indexCard}"]`)?.click(),60)});
 // 排行榜會整塊重畫；每次重畫後把同一個卡片放回「分頁列」下面、列表上面（不重建，不會閃）。
 const board=document.getElementById('momentumBoard');
 function place(){
  if(!board)return;const tab=board.querySelector('[data-momentum-mode]');const row=tab?.closest('.momentum-modes,.momentum-tabs,.momentum-toolbar,nav,div');
  let anchor=row;while(anchor&&anchor.parentElement&&anchor.parentElement!==board)anchor=anchor.parentElement;
  if(!anchor){if(strip.parentElement!==board)board.prepend(strip);return}
  if(anchor.nextElementSibling!==strip)anchor.after(strip);
 }
 if(board){let q=false;new MutationObserver(()=>{if(q)return;q=true;requestAnimationFrame(()=>{q=false;place()})}).observe(board,{childList:true});place()}
 tick();setInterval(tick,5000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){lastLive=0;tick()}});
})();
