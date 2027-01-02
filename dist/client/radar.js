/* 每週題材雷達：資料由 /api/radar 提供，圖表全部依資料即時畫出，每週換資料就會自動更新。 */
(()=>{
 const root=document.getElementById('radar');
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const link=s=>s&&/^https:\/\//.test(s.url||'')?`<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.date||'來源')}</a>`:'';
 const pct=v=>Number.isFinite(v)?(v>0?'+':'')+Math.round(v)+'%':'—',cls=v=>v>0?'up':v<0?'down':'';
 const STAGES=['研發','送樣','認證','小量出貨','量產'];
 const lock=signedIn=>`<section class="rd-lock"><h1>每週題材雷達</h1><p>每週整理 2 到 4 個可能成形的題材：需求從哪來、每家公司負責什麼、轉型走到哪一步，以及什麼情況代表邏輯不成立。</p><p><b>這是訂閱會員內容。</b>第一次訂閱 NT$29 可以用兩週，之後每月 NT$299，可隨時取消。</p><div><a class="rd-btn" href="/account.html">${signedIn?'開始訂閱':'登入並訂閱'}</a><a class="rd-btn ghost" href="/plans.html">看方案內容</a></div></section>`;
 /* 位置圖：橫軸 60 日、縱軸 20 日，越右上代表市場反映越多 */
 function scatter(d){
  const pts=d.themes.map((t,i)=>({n:i+1,x:t.heat.r60,y:t.heat.r20})),mk=d.market,small=innerWidth<760,W=small?400:640,H=small?330:380,L=46,R=12,T=34,B=46;
  const xs=[...pts.map(p=>p.x),mk.r60,0],ys=[...pts.map(p=>p.y),mk.r20,0],pad=8;
  const x0=Math.floor((Math.min(...xs)-pad)/10)*10,x1=Math.ceil((Math.max(...xs)+pad)/10)*10,y0=Math.floor((Math.min(...ys)-pad)/10)*10,y1=Math.ceil((Math.max(...ys)+pad)/10)*10;
  const X=v=>L+(v-x0)/(x1-x0)*(W-L-R),Y=v=>H-B-(v-y0)/(y1-y0)*(H-T-B);
  const ticks=(a,b)=>{const s=b-a>70?20:10,o=[];for(let v=Math.ceil(a/s)*s;v<=b;v+=s)o.push(v);return o};
  return `<figure class="rd-fig"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="各題材近 60 日與 20 日漲幅位置圖"><g class="grid">${ticks(x0,x1).map(v=>`<line x1="${X(v)}" x2="${X(v)}" y1="${T}" y2="${H-B}" class="${v===0?'zero':''}"/><text x="${X(v)}" y="${H-B+18}" text-anchor="middle">${v}%</text>`).join('')}${ticks(y0,y1).map(v=>`<line x1="${L}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}" class="${v===0?'zero':''}"/><text x="${L-8}" y="${Y(v)+4}" text-anchor="end">${v}%</text>`).join('')}<text x="${(L+W-R)/2}" y="${H-6}" text-anchor="middle">橫軸：近 60 日漲幅中位數</text><text x="0" y="16">縱軸：近 20 日漲幅中位數</text></g><circle class="mkt" cx="${X(mk.r60)}" cy="${Y(mk.r20)}" r="6"/><text class="mktl" x="${X(mk.r60)+12}" y="${Y(mk.r20)-9}">全市場</text>${pts.map(p=>`<circle class="pt" cx="${X(p.x)}" cy="${Y(p.y)}" r="15"/><text class="ptn" x="${X(p.x)}" y="${Y(p.y)+5}" text-anchor="middle">${p.n}</text>`).join('')}</svg><figcaption>越靠右上，市場反映得越多。數字對應下方題材。</figcaption></figure>`;
 }
 function bars(t,mk){
  const rows=t.companies.filter(c=>Number.isFinite(c.r60)).map(c=>({n:c.name,v:c.r60})).sort((a,b)=>b.v-a.v);
  if(t.bench)rows.push({n:t.bench.name,v:t.bench.r60,b:1});rows.push({n:'全市場',v:mk.r60,b:1});
  const lo=Math.min(0,...rows.map(r=>r.v)),hi=Math.max(0,...rows.map(r=>r.v)),s=hi-lo||1,z=-lo/s*100;
  return `<div class="rd-bars"><h4>近 60 日漲幅</h4>${rows.map(r=>{const w=Math.abs(r.v)/s*100;return `<div class="rd-bar${r.b?' bench':''}"><span>${esc(r.n)}</span><i><b class="${cls(r.v)}" style="left:${r.v<0?z-w:z}%;width:${w}%"></b><u style="left:${z}%"></u></i><em>${pct(r.v)}</em></div>`}).join('')}</div>`;
 }
 const ladder=s=>Number.isInteger(s)&&s>=1&&s<=5?`<div class="rd-stage" role="img" aria-label="進度：${STAGES[s-1]}">${STAGES.map((n,i)=>`<span class="${i<s?'on':''}${i===s-1?' now':''}">${n}</span>`).join('')}</div>`:'<p class="rd-na">進度：查不到可靠說法</p>';
 const company=c=>`<article class="rd-co"><header><b>${esc(c.name)}</b><small>${esc(c.code)}</small><mark class="${c.type==='轉型中'?'turn':''}">${esc(c.type)}</mark></header><p class="role">${esc(c.role)}</p>${c.from?`<p><span>原本</span>${esc(c.from)}</p>`:''}${c.type==='轉型中'||c.stage?ladder(c.stage):''}<p><span>新業務占比</span>${esc(c.share||'查不到')}</p><p><span>${esc(c.kind||'事實')}</span>${esc(c.evidence)} ${link(c.source)}</p><p><span>還沒證實</span>${esc(c.unknown)}</p></article>`;
 const theme=(t,i,mk)=>`<section class="rd-theme" id="t${i+1}"><div class="rd-th"><i>${i+1}</i><div><h2>${esc(t.name)}</h2><p>${esc(t.oneLine)}</p></div></div>
 <p class="rd-verdict"><b>${esc(t.verdict.label)}</b>${esc(t.verdict.reason)}</p>
 <ol class="rd-chain">${t.chain.map(s=>`<li><small>${esc(s.k)}</small>${esc(s.v)}</li>`).join('')}</ol>
 <div class="rd-two">${bars(t,mk)}<div class="rd-risk"><h4>這個邏輯最可能錯在哪</h4><p>${esc(t.risk.main)} ${link(t.risk.source)}</p><h4>看到這些就代表不成立</h4><p>${esc(t.risk.invalid)}</p></div></div>
 <details class="rd-cos"><summary>公司分工與轉型進度（${t.companies.length} 家）</summary><div>${t.companies.map(company).join('')}</div></details></section>`;
 function view(r){
  const d=r.issue;if(!d)return '<section class="rd-lock"><h1>每週題材雷達</h1><p>第一期正在準備，發布後會出現在這裡。</p></section>';
  const draft=r.current.status!=='published';
  const tools=r.owner?`<div class="rd-owner"><span>${draft?'草稿：只有你看得到。':'已發布：訂閱會員看得到。'}</span><button type="button" data-set="${draft?'published':'draft'}">${draft?'發布給會員':'收回成草稿'}</button></div>`:'';
  const pick=r.issues.length>1?`<label class="rd-pick">期數<select>${r.issues.map(x=>`<option value="${esc(x.date)}"${x.date===r.current.date?' selected':''}>${esc(x.date)}${x.status==='published'?'':'（草稿）'}</option>`).join('')}</select></label>`:'';
  return `${tools}<div class="rd-head"><div><h1>每週題材雷達</h1><p>${esc(d.date)} 出刊，股價到 ${esc(d.priceDate)}，營收到 ${esc(d.revenueMonth)}</p></div>${pick}</div>
  <div class="rd-over">${scatter(d)}<ol class="rd-list">${d.themes.map((t,i)=>`<li><a href="#t${i+1}"><i>${i+1}</i><span><b>${esc(t.name)}</b><small>${esc(t.heat.label)}，${esc(t.verdict.label)}</small></span><em class="${cls(t.heat.r60)}">${pct(t.heat.r60)}</em></a></li>`).join('')}</ol></div>
  ${d.themes.map((t,i)=>theme(t,i,d.market)).join('')}
  ${d.watch?.length?`<section class="rd-watch"><h2>還沒成形，繼續追</h2>${d.watch.map(w=>`<p><b>${esc(w.name)} ${esc(w.code)}</b> ${esc(w.text)} ${link(w.source)}</p>`).join('')}</section>`:''}`;
 }
 async function load(date){
  try{const q=date?'?date='+encodeURIComponent(date):'',res=await fetch('/api/radar'+q,{credentials:'include',cache:'no-store'});if(!res.ok)throw Error(res.status);const r=await res.json();
   root.innerHTML=r.access?view(r):lock(r.signedIn);
   root.querySelector('.rd-pick select')?.addEventListener('change',e=>load(e.target.value));
   root.querySelector('[data-set]')?.addEventListener('click',async e=>{const b=e.currentTarget;b.disabled=true;const x=await fetch('/api/radar/publish',{method:'POST',credentials:'include',headers:{'content-type':'application/json'},body:JSON.stringify({date:r.current.date,status:b.dataset.set})}).catch(()=>null);if(x?.ok)load(r.current.date);else{b.disabled=false;b.textContent='沒有成功，再按一次'}});
  }catch{root.innerHTML='<section class="rd-lock"><h1>每週題材雷達</h1><p>現在讀不到內容，請稍後重新整理。</p></section>'}
 }
 load(new URLSearchParams(location.search).get('date'));
})();
