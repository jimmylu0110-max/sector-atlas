let active=null,selectedCompany=null,market='TW',query='',metric='r20',quotes=(()=>{try{const seed=JSON.parse(document.getElementById('rankingBootstrap')?.textContent||'{}').quotes||{};for(const [symbol,q]of Object.entries(readSavedMarket('quotes'))){const old=seed[symbol];if(!old||(q.date||'')>(old.date||'')||q.date===old.date&&(q.asOf||0)>=(old.asOf||0))seed[symbol]={...old,...q,bars:q.bars||old?.bars||[]}}return seed}catch{return {}}})(),lastUpdate=null;
const productViewState=new Map();
const palette=['#67e8bf','#91b8ff','#f5bd7d','#bb9cff'];

function visibleCompanies(group){return parseCompanies(group).filter(c=>market==='all'||c.market===market)}
function quoteFor(c){const q=quotes[c.yahoo];if(!q)return null;return quotes[c.yahoo]=tradingQuoteOnly(c.yahoo,q)}
function groupStats(group){
  const rows=visibleCompanies(group).map(c=>quoteFor(c)).filter(Boolean);
  return {count:rows.length,r1:mean(rows.map(q=>q.r1)),r5:mean(rows.map(q=>q.r5)),r20:mean(rows.map(q=>q.r20)),rvol:mean(rows.map(q=>q.rvol))};
}
function related(id){return new Set([id,...edges.filter(e=>e[0]===id||e[1]===id).flatMap(e=>e.slice(0,2))])}
function tone(v){return v==null?'neutral':v>=0?'positive':'negative'}
function momentumLabel(v){if(v==null)return '等待行情';if(v>=15)return '強勢領漲';if(v>=5)return '多頭';if(v>-5)return '整理';if(v>-15)return '轉弱';return '弱勢'}

function drawMap(){
  const rel=related(active);
  $('#lanes').innerHTML=['01 原料與設備','02 製程與零組件','03 關鍵模組','04 系統與基建','05 服務與應用'].map((s,i)=>`<div class="lane" style="top:${i*196+12}px"><span>${s}</span></div>`).join('');
  $('#cards').innerHTML=(typeof currentMapGroups==='function'?currentMapGroups():chain.filter(c=>!c.external)).map(c=>{
    const stats=groupStats(c),r=stats.r20,hit=!query||[c.name,c.products,c.companies].join(' ').toLowerCase().includes(query),lift=Math.max(-18,Math.min(32,(r||0)*1.3));
    const leaders=visibleCompanies(c).map(co=>({co,q:quoteFor(co)})).sort((a,b)=>(b.q?.r20??-999)-(a.q?.r20??-999)).slice(0,3);
    return `<button class="chaincard ${c.id===active?'selected':''} ${(active&&!rel.has(c.id))||!hit?'dim':''}" data-chain="${c.id}" style="left:calc(${c.col*25}% + 8px);top:${c.row*196+40}px;--accent:${palette[c.col]};--lift:${lift}px" aria-pressed="${c.id===active}">
      <span class="cardtop"><b>${c.name}</b><em class="${tone(r)}">${signed(r)}</em></span>
      <span class="products">${c.products}</span>
      <span class="leaders">${leaders.map(x=>`${x.co.symbol} <i class="${tone(x.q?.r20)}">${signed(x.q?.r20,0)}</i>`).join(' · ')||'行情載入中'}</span>
      <span class="momentum"><i class="${tone(r)}"></i>${momentumLabel(r)}<small>${stats.count?`${stats.count} 檔`:'—'}</small></span>
    </button>`;
  }).join('');
  requestAnimationFrame(drawLinks);
}

function drawLinks(){
  const map=$('#map'),width=map.clientWidth,compact=mapFocus&&matchMedia('(max-width:600px), (min-width:601px) and (max-width:1100px) and (orientation:portrait) and (pointer:coarse)').matches,height=compact?Math.ceil(chain.length/2)*90+16:1020;$('#links').setAttribute('viewBox',`0 0 ${width} ${height}`);$('#links').style.height=height+'px';
  $('#links').innerHTML='<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10Z" fill="#6fcdb4"/></marker></defs>'+edges.map(([a,b,label])=>{
    const s=chain.find(c=>c.id===a),t=chain.find(c=>c.id===b),hot=a===active||b===active,same=s.row===t.row;
    if(compact){const si=chain.findIndex(c=>c.id===a),ti=chain.findIndex(c=>c.id===b),x1=(si%2+.5)*width/2,x2=(ti%2+.5)*width/2,y1=Math.floor(si/2)*90+50,y2=Math.floor(ti/2)*90+50,mid=(y1+y2)/2;const d=`M${x1},${y1} C${x1},${mid} ${x2},${mid} ${x2},${y2}`;return `<g opacity="${hot?1:active?.08:.28}"><path d="${d}" stroke="${hot?'#79e4c3':'#506978'}" stroke-width="${hot?2:1}" fill="none" marker-end="url(#arrow)"/>${hot?`<text x="${(x1+x2)/2}" y="${mid-5}" text-anchor="middle">${label}</text>`:''}</g>`}
    let x1=(s.col+.5)*width/4,x2=(t.col+.5)*width/4,y1=s.row*196+192,y2=t.row*196+40;
    if(same){x1=(s.col+1)*width/4-8;x2=t.col*width/4+8;y1=y2=s.row*196+94}
    const d=same?`M${x1},${y1} L${x2},${y2}`:`M${x1},${y1} C${x1},${y1+28} ${x2},${y2-28} ${x2},${y2}`;
    return `<g opacity="${hot?1:active?.08:.3}"><path d="${d}" stroke="${hot?'#79e4c3':'#506978'}" stroke-width="${hot?2:1}" fill="none" marker-end="url(#arrow)"/>${hot?`<text x="${(x1+x2)/2}" y="${s.row*196+225}" text-anchor="middle">${label}</text>`:''}</g>`;
  }).join('');
}

function renderRanks(){
  const ranked=chain.map(c=>({c,s:groupStats(c)})).filter(x=>x.s.count).sort((a,b)=>(b.s[metric]??-999)-(a.s[metric]??-999));
  if(!ranked.length){$('#groupRanks').innerHTML='<div class="loading-note">行情載入中，產業結構仍可先探索。</div>';return}
  $('#groupRanks').innerHTML=ranked.map((x,i)=>`<button data-chain="${x.c.id}" class="rank-card ${active===x.c.id?'active':''}"><span class="ranknum">${String(i+1).padStart(2,'0')}</span><span><b>${x.c.name}</b><small>${x.s.count} 檔 · 量比 ${x.s.rvol?.toFixed(2)??'—'}×</small></span><strong class="${tone(x.s[metric])}">${signed(x.s[metric])}</strong></button>`).join('');
}

function sourceImage(c){return `/api/product-image?url=${encodeURIComponent(c.page||'')}&q=${encodeURIComponent(c.query||c.products)}`}
function productViewer(c){
  const state=productViewState.get(c.id)||{pitch:-7,yaw:-16,roll:0,scale:1};
  return `<section class="product-lab" data-product-viewer="${c.id}" tabindex="0" aria-label="${c.label} 互動式 3D 產品展台">
    <div class="product-lab-head"><span><i></i> INTERACTIVE PRODUCT</span><button type="button" data-view-reset aria-label="重設產品視角">重設視角</button></div>
    <div class="product-scene" style="--pitch:${state.pitch}deg;--yaw:${state.yaw}deg;--roll:${state.roll}deg;--product-scale:${state.scale}">
      <div class="product-rig">
        <div class="orbit orbit-a"></div><div class="orbit orbit-b"></div><div class="product-shadow"></div>
        <div class="product-slab slab-back"></div><div class="product-slab slab-mid"></div>
        <figure class="product-face"><img src="${sourceImage(c)}" alt="${c.label}" draggable="false"><figcaption>${c.label}</figcaption></figure>
        <div class="product-callout callout-a"><small>產品</small><b>${c.products.split(' · ')[0]}</b></div>
        <div class="product-callout callout-b"><small>關鍵規格</small><b>${c.moat||c.metrics}</b></div>
        <div class="product-callout callout-c"><small>追蹤</small><b>${c.metrics}</b></div>
      </div>
    </div>
    <div class="product-controls"><span class="desktop-help">拖曳旋轉 · 滾輪縮放</span><span class="touch-help">單指旋轉 · 雙指縮放／扭轉</span><output data-view-angle>${Math.round(state.yaw)}° / ${state.scale.toFixed(1)}×</output></div>
    <a class="product-source" href="${c.page}" target="_blank" rel="noopener">查看官方產品頁 ↗</a>
  </section>`;
}

function initProductViewer(){
  const stage=$('[data-product-viewer]');if(!stage)return;
  const id=stage.dataset.productViewer,scene=stage.querySelector('.product-scene'),out=stage.querySelector('[data-view-angle]');
  const view={...(productViewState.get(id)||{pitch:-7,yaw:-16,roll:0,scale:1})},points=new Map();let gesture=null;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const paint=()=>{scene.style.setProperty('--pitch',`${view.pitch}deg`);scene.style.setProperty('--yaw',`${view.yaw}deg`);scene.style.setProperty('--roll',`${view.roll}deg`);scene.style.setProperty('--product-scale',view.scale);out.value=`${Math.round(view.yaw)}° / ${view.scale.toFixed(1)}×`;productViewState.set(id,{...view})};
  const snapshot=()=>{const p=[...points.values()];if(p.length<2)return null;const dx=p[1].x-p[0].x,dy=p[1].y-p[0].y;return{distance:Math.hypot(dx,dy),angle:Math.atan2(dy,dx),cx:(p[0].x+p[1].x)/2,cy:(p[0].y+p[1].y)/2,pitch:view.pitch,yaw:view.yaw,roll:view.roll,scale:view.scale}};
  stage.addEventListener('pointerdown',e=>{if(e.target.closest('a,button'))return;stage.setPointerCapture(e.pointerId);points.set(e.pointerId,{x:e.clientX,y:e.clientY});if(points.size===2)gesture=snapshot();stage.classList.add('is-grabbing')});
  stage.addEventListener('pointermove',e=>{const p=points.get(e.pointerId);if(!p)return;e.preventDefault();const old={x:p.x,y:p.y};p.x=e.clientX;p.y=e.clientY;
    if(points.size===1){view.yaw+=(p.x-old.x)*.42;view.pitch=clamp(view.pitch-(p.y-old.y)*.34,-48,48)}
    else if(points.size>=2){const now=snapshot();if(!gesture||!now)return;view.scale=clamp(gesture.scale*(now.distance/Math.max(30,gesture.distance)),.72,1.8);view.roll=gesture.roll+(now.angle-gesture.angle)*180/Math.PI;view.yaw=gesture.yaw+(now.cx-gesture.cx)*.24;view.pitch=clamp(gesture.pitch-(now.cy-gesture.cy)*.2,-48,48)}paint()});
  const release=e=>{points.delete(e.pointerId);if(points.size<2)gesture=null;if(!points.size)stage.classList.remove('is-grabbing')};
  stage.addEventListener('pointerup',release);stage.addEventListener('pointercancel',release);
  stage.addEventListener('wheel',e=>{e.preventDefault();view.scale=clamp(view.scale-e.deltaY*.001,.72,1.8);paint()},{passive:false});
  stage.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-'].includes(e.key))return;e.preventDefault();if(e.key==='ArrowLeft')view.yaw-=6;if(e.key==='ArrowRight')view.yaw+=6;if(e.key==='ArrowUp')view.pitch=clamp(view.pitch-5,-48,48);if(e.key==='ArrowDown')view.pitch=clamp(view.pitch+5,-48,48);if(e.key==='+')view.scale=clamp(view.scale+.1,.72,1.8);if(e.key==='-')view.scale=clamp(view.scale-.1,.72,1.8);paint()});
  stage.querySelector('[data-view-reset]').onclick=()=>{Object.assign(view,{pitch:-7,yaw:-16,roll:0,scale:1});paint()};paint();
}
function renderOverview(){
  const ranked=chain.map(c=>({c,s:groupStats(c)})).filter(x=>x.s.count).sort((a,b)=>(b.s.r20??-999)-(a.s.r20??-999));
  const best=ranked[0],weak=ranked.at(-1);
  $('#panel').innerHTML=`<div class="paneltop"><span>MARKET OVERVIEW</span><span class="tag">一頁整合</span></div><h2 class="panel-title">先看產業位置，再看股價是否確認。</h2>
    <div class="overview-grid"><div><label>20日最強族群</label><b>${best?.c.name||'等待行情'}</b><strong class="positive">${signed(best?.s.r20)}</strong></div><div><label>20日最弱族群</label><b>${weak?.c.name||'等待行情'}</b><strong class="negative">${signed(weak?.s.r20)}</strong></div></div>
    <div class="insight"><strong>怎麼用這張圖</strong><p>由上往下找供應鏈位置；卡片高度與顏色看20日動能；點進產業後比較整包族群與個股，最後再核對產品、需求指標與風險。</p></div>
    <div class="analysisblock"><h3>行情判讀</h3><p>族群報酬採目前收錄公司等權平均。單一大漲股不會完全蓋過整個族群，也不等於整條產業鏈同步轉強。</p><h3>資料狀態</h3><p>價格與日線由公開市場資料取得並定時更新；台股與美股可能延遲，籌碼與財報仍需依原始揭露日期判讀。</p></div>`;
}

function renderIndustry(c){
  const upstream=edges.filter(e=>e[1]===c.id),downstream=edges.filter(e=>e[0]===c.id),stats=groupStats(c);
  const rows=visibleCompanies(c).map(co=>({co,q:quoteFor(co)})).sort((a,b)=>(b.q?.r20??-999)-(a.q?.r20??-999));
  $('#panel').innerHTML=`<div class="paneltop"><span>INDUSTRY INTELLIGENCE</span><span class="tag ${tone(stats.r20)}">20日 ${signed(stats.r20)}</span></div>
    <h2 class="panel-title">${c.name}</h2><p class="business">${c.products}</p>
    ${productViewer(c)}
    <div class="metrics"><div><label>1日</label><b class="${tone(stats.r1)}">${signed(stats.r1)}</b></div><div><label>5日</label><b class="${tone(stats.r5)}">${signed(stats.r5)}</b></div><div><label>20日</label><b class="${tone(stats.r20)}">${signed(stats.r20)}</b></div><div><label>相對成交量</label><b>${stats.rvol?.toFixed(2)??'—'}×</b></div></div>
    <div class="analysisblock"><h3>產品到底在做什麼</h3><p>${c.role}</p></div>
    <div class="connections">${[['誰供應它',upstream,0],['它供應誰',downstream,1]].map(([label,list,index])=>`<h3>${label}</h3><div>${list.map(e=>`<button data-jump="${e[index]}">${chain.find(n=>n.id===e[index]).name}<small>${e[2]}</small></button>`).join('')||'<span class="sub">本圖範圍之外</span>'}</div>`).join('')}</div>
    <div class="insight"><strong>需求如何傳導</strong><p>${c.demand}</p></div>
    <div class="analysisblock"><h3>最值得追蹤的數字</h3><p>${c.metrics}</p><h3>容易看錯的地方</h3><p>${c.risk}</p></div>
    <div class="table-title"><h3>族群公司表現</h3><span>${rows.filter(x=>x.q).length}/${rows.length} 檔有行情</span></div>
    <div class="company-table"><div class="tr head"><span>公司</span><span>1日</span><span>5日</span><span>20日</span></div>${rows.map(({co,q})=>`<button class="tr" data-company="${co.yahoo}"><span><b>${co.name}</b><small>${co.symbol}</small></span><em class="${tone(q?.r1)}">${signed(q?.r1)}</em><em class="${tone(q?.r5)}">${signed(q?.r5)}</em><em class="${tone(q?.r20)}">${signed(q?.r20)}</em></button>`).join('')}</div>
    <details><summary>資料與圖片說明</summary><p>報酬以可取得的交易日收盤價計算；族群為目前收錄公司等權平均。產品展台以官方產品圖建立互動式分層視覺，並非原廠工程 3D 模型；若頁面沒有可用圖片，改用 Wikimedia Commons 搜尋結果或示意圖。</p></details>`;
  initProductViewer();
}

function renderCompany(co){
  const q=quoteFor(co),group=chain.find(c=>c.id===co.groupId),peers=visibleCompanies(group).map(x=>({co:x,q:quoteFor(x)})).filter(x=>x.q).sort((a,b)=>(b.q.r20??-999)-(a.q.r20??-999)),rank=peers.findIndex(x=>x.co.yahoo===co.yahoo)+1;
  $('#panel').innerHTML=`<button class="back" data-back="${group.id}">← 回到${group.name}</button><div class="paneltop"><span>COMPANY MOMENTUM</span><span class="tag">${co.market==='TW'?'台股':'美股'}</span></div>
    <div class="company-head"><div class="avatar">${co.symbol.slice(0,4)}</div><div><h2>${co.name}</h2><p>${co.symbol} · ${group.name}</p></div></div>
    <div class="price-row"><strong>${money(q?.price,q?.currency)}</strong><span class="${tone(q?.r1)}">${signed(q?.r1)} 今日</span></div>
    <div class="metrics"><div><label>5日</label><b class="${tone(q?.r5)}">${signed(q?.r5)}</b></div><div><label>20日</label><b class="${tone(q?.r20)}">${signed(q?.r20)}</b></div><div><label>60日</label><b class="${tone(q?.r60)}">${signed(q?.r60)}</b></div><div><label>量比</label><b>${q?.rvol?.toFixed(2)??'—'}×</b></div></div>
    ${sparkline(q?.series,q?.r20>=0?'#78e7c5':'#ff8092')}
    <div class="insight"><strong>${rank?`族群20日動能第 ${rank}/${peers.length}`:'行情尚未取得'} · ${momentumLabel(q?.r20)}</strong><p>${co.name} 的20日報酬為 ${signed(q?.r20)}，${q?.r20!=null&&groupStats(group).r20!=null?`${q.r20>=groupStats(group).r20?'領先':'落後'}族群平均 ${Math.abs(q.r20-groupStats(group).r20).toFixed(1)} 個百分點。`:''}這是價格確認，不代表基本面已同步改善。</p></div>
    <div class="analysisblock"><h3>它在產業鏈的位置</h3><p>${group.role}</p><h3>接下來核對</h3><p>${group.metrics}；並確認「${group.name}」業務的實際營收占比，避免只因題材相同就視為純同業。</p></div>
    <div class="table-title"><h3>同族群排序</h3><span>20日報酬</span></div><div class="peer-list">${peers.map((x,i)=>`<button data-company="${x.co.yahoo}" class="${x.co.yahoo===co.yahoo?'active':''}"><span>${i+1}. ${x.co.name}<small>${x.co.symbol}</small></span><b class="${tone(x.q.r20)}">${signed(x.q.r20)}</b></button>`).join('')}</div>
    <p class="footnote">更新：${q?.asOf?new Date(q.asOf*1000).toLocaleString('zh-TW',{hour12:false}):'等待行情'}。盤中價格與交易所正式收盤可能不同。</p>`;
}

function renderPanel(){
  if(selectedCompany){const co=companyForSymbol(selectedCompany,active);if(co)return renderCompany(co)}
  if(active)return renderIndustry(chain.find(c=>c.id===active));renderOverview();
}
function renderAll(){drawMap();renderRanks();renderPanel()}
function chooseChain(id){active=id;selectedCompany=null;renderAll()}
let preferredMapZoom=null;
try{const value=Number(localStorage.getItem('atlas-map-zoom-v1'));if(Number.isFinite(value)&&value>=.12&&value<=2.2)preferredMapZoom=value}catch{}
function rememberMapZoom(){preferredMapZoom=mapZoom;try{localStorage.setItem('atlas-map-zoom-v1',String(mapZoom))}catch{}}
let mapZoom=preferredMapZoom??1,mapFocus=false,mapCompactLayout=false,pinchDistance=0,pinchStartZoom=1,suppressMapClickUntil=0,mapTiltX=5,mapTiltY=0,mapPanX=0,mapPanY=0;const mapPointers=new Map();
function applyMapLayout(){const map=$('#map'),view=$('#viewport');if(!map||!view)return;map.style.zoom='1';const compact=mapFocus&&matchMedia('(max-width:600px), (min-width:601px) and (max-width:1100px) and (orientation:portrait) and (pointer:coarse)').matches;mapCompactLayout=compact;
 if(compact){const width=view.clientWidth,height=Math.ceil(chain.length/2)*90+16;map.style.width=width+'px';map.style.minWidth='0';map.style.height=height+'px';$('#links').style.height=height+'px';$('#links').setAttribute('viewBox',`0 0 ${width} ${height}`);$('#lanes').style.display='none';chain.forEach((c,i)=>{const el=$(`#cards [data-chain="${c.id}"]`);if(!el)return;el.style.left=`calc(${i%2?50:0}% + 6px)`;el.style.top=(Math.floor(i/2)*90+8)+'px';el.style.width='calc(50% - 12px)';el.style.height='82px'});
 }else{map.style.removeProperty('width');map.style.removeProperty('min-width');map.style.removeProperty('height');$('#links').style.removeProperty('height');$('#links').setAttribute('viewBox',`0 0 ${map.clientWidth} 1020`);$('#lanes').style.removeProperty('display');chain.forEach(c=>{const el=$(`#cards [data-chain="${c.id}"]`);if(!el)return;el.style.left=`calc(${c.col*25}% + 8px)`;el.style.top=(c.row*196+40)+'px';el.style.removeProperty('width');el.style.removeProperty('height')})}drawLinks();applyMapTransform();}
function applyMapTransform(){const map=$('#map');if(!map)return;map.style.transformOrigin='50% 0';map.style.transform=$('#viewport').dataset.view==='spatial'?`translate(${mapPanX}px,${mapPanY}px) rotateX(${mapTiltX}deg) rotateY(${mapTiltY}deg) rotateZ(-.45deg) scale(${mapZoom})`:`translate(${mapPanX}px,${mapPanY}px) scale(${mapZoom})`;$('#viewport').dataset.fit=mapZoom<=1?'true':'false';$('#mapZoomValue').textContent=Math.round(mapZoom*100)+'%';const slider=$('#mapZoomRange');if(slider)slider.value=String(Math.round(mapZoom*100))}
function fitIndustryMap(force=false){const map=$('#map'),view=$('#viewport');if(!map||!view)return;const w=map.clientWidth||view.clientWidth,h=map.offsetHeight||1020,toolbarSpace=mapFocus?70:18;mapZoom=!force&&preferredMapZoom!==null?preferredMapZoom:Math.max(.12,Math.min(1,(view.clientWidth-18)/w,(view.clientHeight-toolbarSpace)/h));mapPanX=0;mapPanY=0;applyMapTransform()}
function toggleMapFocus(force=!mapFocus){mapFocus=force;document.body.classList.toggle('map-focus',mapFocus);$('#mapFocus').textContent=mapFocus?'退出':'全螢幕';$('#mapFocus').setAttribute('aria-label',mapFocus?'離開全螢幕產業地圖':'全螢幕顯示產業地圖');if(!mapFocus)mapZoom=1;mapPanX=0;mapPanY=0;applyMapLayout();fitIndustryMap()}
$('#mapFit').onclick=()=>{applyMapLayout();fitIndustryMap(true);rememberMapZoom()};$('#mapZoomIn').onclick=()=>{mapZoom=Math.min(2.2,mapZoom*1.18);rememberMapZoom();applyMapTransform()};$('#mapZoomOut').onclick=()=>{mapZoom=Math.max(.12,mapZoom/1.18);rememberMapZoom();applyMapTransform()};$('#mapZoomRange').addEventListener('input',e=>{mapZoom=Math.max(.12,Math.min(2.2,Number(e.target.value)/100));rememberMapZoom();applyMapTransform()});$('#mapFocus').onclick=()=>toggleMapFocus();
const mapView=$('#viewport');let pinchOrigin=0,panStart=null,mousePan=null;mapView.style.touchAction='none';
mapView.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0||e.target.closest('.map-tools,input,a'))return;e.preventDefault();mousePan={id:e.pointerId,x:e.clientX,y:e.clientY,panX:mapPanX,panY:mapPanY,dragged:false,limitX:Math.max(mapView.clientWidth,$('#map').offsetWidth*mapZoom)*2,limitY:Math.max(mapView.clientHeight,$('#map').offsetHeight*mapZoom)*2};},{passive:false});
window.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||!mousePan||e.pointerId!==mousePan.id)return;if(e.buttons===0){finishMousePan(e);return}const dx=e.clientX-mousePan.x,dy=e.clientY-mousePan.y;if(!mousePan.dragged&&Math.abs(dx)+Math.abs(dy)>4){mousePan.dragged=true;mapView.classList.add('mouse-panning');try{mapView.setPointerCapture(e.pointerId)}catch{}}if(!mousePan.dragged)return;e.preventDefault();suppressMapClickUntil=Date.now()+350;const {limitX,limitY}=mousePan;mapPanX=Math.max(-limitX,Math.min(limitX,mousePan.panX+dx));mapPanY=Math.max(-limitY,Math.min(limitY,mousePan.panY+dy));applyMapTransform();},{passive:false});
function finishMousePan(e){if(!mousePan||e.pointerId!==mousePan.id)return;try{if(mapView.hasPointerCapture(e.pointerId))mapView.releasePointerCapture(e.pointerId)}catch{}mousePan=null;mapView.classList.remove('mouse-panning')}
for(const type of ['pointerup','pointercancel'])window.addEventListener(type,finishMousePan);
mapView.addEventListener('dragstart',e=>e.preventDefault());mapView.addEventListener('lostpointercapture',e=>finishMousePan(e));window.addEventListener('blur',()=>{if(mousePan)finishMousePan({pointerId:mousePan.id});mapPointers.clear();panStart=null});
mapView.addEventListener('wheel',e=>{if(e.target.closest('.map-tools'))return;e.preventDefault();mapZoom=Math.max(.12,Math.min(2.2,mapZoom*Math.exp(-e.deltaY*.001)));rememberMapZoom();applyMapTransform()},{passive:false});/* 手機／平板手勢：雙指縮放以「兩指中間」為中心（手指下的內容不會滑走），同時可雙指拖動；單指拖動平移。
   畫面更新併入每一幀一次，縮放比例在手指放開後才存檔，避免卡頓。 */
let pinch=null,mapFrame=0;
function scheduleMapTransform(){if(mapFrame)return;mapFrame=requestAnimationFrame(()=>{mapFrame=0;applyMapTransform()})}
function mapOrigin(){const map=$('#map'),v=mapView.getBoundingClientRect();return {x:v.left+map.offsetLeft-mapView.scrollLeft+map.offsetWidth/2,y:v.top+map.offsetTop-mapView.scrollTop}}
function clampMapPan(){const map=$('#map'),lx=Math.max(mapView.clientWidth,map.offsetWidth*mapZoom)*.9,ly=Math.max(mapView.clientHeight,map.offsetHeight*mapZoom)*.9;mapPanX=Math.max(-lx,Math.min(lx,mapPanX));mapPanY=Math.max(-ly,Math.min(ly,mapPanY))}
function startPinch(){const p=[...mapPointers.values()];pinchDistance=Math.max(1,Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y));pinchStartZoom=mapZoom;pinch={z0:mapZoom,px:mapPanX,py:mapPanY,mx:(p[0].x+p[1].x)/2,my:(p[0].y+p[1].y)/2,o:mapOrigin()};panStart=null}
mapView.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'||e.target.closest('.map-tools'))return;mapPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});try{mapView.setPointerCapture(e.pointerId)}catch{}if(mapPointers.size===2)startPinch();else if(mapPointers.size===1){pinch=null;panStart={x:e.clientX,y:e.clientY,panX:mapPanX,panY:mapPanY,dragged:false}}},{passive:false});
mapView.addEventListener('pointermove',e=>{if(e.pointerType!=='touch'||!mapPointers.has(e.pointerId))return;mapPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(mapPointers.size>=2&&pinch){e.preventDefault();const p=[...mapPointers.values()],d=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y),mx=(p[0].x+p[1].x)/2,my=(p[0].y+p[1].y)/2;
  const z=Math.max(.12,Math.min(2.2,pinch.z0*d/Math.max(1,pinchDistance))),k=z/pinch.z0;
  if(Math.abs(d-pinchDistance)>2||Math.hypot(mx-pinch.mx,my-pinch.my)>2)suppressMapClickUntil=Date.now()+350;
  mapZoom=z;mapPanX=mx-pinch.o.x-k*(pinch.mx-pinch.o.x-pinch.px);mapPanY=my-pinch.o.y-k*(pinch.my-pinch.o.y-pinch.py);clampMapPan();scheduleMapTransform();return}
 if(panStart){const dx=e.clientX-panStart.x,dy=e.clientY-panStart.y;if(Math.abs(dx)+Math.abs(dy)>8)panStart.dragged=true;if(panStart.dragged){e.preventDefault();suppressMapClickUntil=Date.now()+350;mapPanX=panStart.panX+dx;mapPanY=panStart.panY+dy;clampMapPan();scheduleMapTransform()}}},{passive:false});
for(const type of ['pointerup','pointercancel'])mapView.addEventListener(type,e=>{if(!mapPointers.has(e.pointerId))return;mapPointers.delete(e.pointerId);if(mapPointers.size<2){if(pinch){pinch=null;rememberMapZoom()}pinchDistance=0}if(!mapPointers.size)panStart=null;else if(mapPointers.size===1){const p=[...mapPointers.values()][0];panStart={x:p.x,y:p.y,panX:mapPanX,panY:mapPanY,dragged:true}}else if(mapPointers.size>=2)startPinch()});
mapView.addEventListener('click',e=>{if(Date.now()<suppressMapClickUntil){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation()}},true);
let mapLayoutWidth=innerWidth;window.addEventListener('resize',()=>{if(Math.abs(innerWidth-mapLayoutWidth)<8)return;mapLayoutWidth=innerWidth;if(mapFocus||matchMedia('(max-width:600px), (min-width:601px) and (max-width:1100px) and (orientation:portrait) and (pointer:coarse)').matches){applyMapLayout();fitIndustryMap()}});

async function loadQuotes(force=false){
  const cache=localStorage.getItem('atlas-quotes-v2');
  if(!force&&cache){try{const parsed=JSON.parse(cache);if(Date.now()-parsed.saved<30*60*1000){mergeQuoteObservations(parsed.quotes||{});lastUpdate=parsed.saved;renderAll()}}catch{}}
  $('#dataStatus').textContent='正在更新行情…';$('#refresh').classList.add('spinning');
  try{
    const symbols=uniqCompanies().map(c=>c.yahoo).join(',');
    const res=await fetch(`/api/quotes?symbols=${encodeURIComponent(symbols)}`);if(!res.ok)throw new Error('quote request failed');
    const data=await res.json();mergeQuoteObservations(data.quotes||{});lastUpdate=Date.now();scheduleMarketCheckpoint();
    const ok=Object.keys(data.quotes||{}).length;$('#dataStatus').textContent=`${ok} 檔已更新 · ${new Date().toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit'})}`;
  }catch(e){$('#dataStatus').textContent=Object.keys(quotes).length?'行情更新失敗 · 顯示快取':'行情暫時無法取得';}
  finally{$('#refresh').classList.remove('spinning');renderAll()}
}

document.addEventListener('click',e=>{
  const chainBtn=e.target.closest('[data-chain]');if(chainBtn){return chooseChain(chainBtn.dataset.chain)}
  const companyBtn=e.target.closest('[data-company]');if(companyBtn){if(mapFocus)toggleMapFocus(false);selectedCompany=companyBtn.dataset.company;renderPanel();return}
  const jump=e.target.closest('[data-jump]');if(jump)return chooseChain(jump.dataset.jump);
  const back=e.target.closest('[data-back]');if(back)return chooseChain(back.dataset.back);
  const marketBtn=e.target.closest('[data-market]');if(marketBtn){market=marketBtn.dataset.market;$$('[data-market]').forEach(b=>b.classList.toggle('active',b===marketBtn));renderAll();return}
  const metricBtn=e.target.closest('[data-metric]');if(metricBtn){metric=metricBtn.dataset.metric;$$('[data-metric]').forEach(b=>b.classList.toggle('active',b===metricBtn));renderRanks()}
});
$('#refresh').onclick=()=>loadQuotes(true);
$('#spatial').onclick=()=>{const flat=$('#viewport').dataset.view==='flat';$('#viewport').dataset.view=flat?'spatial':'flat';$('#spatial').classList.toggle('active',flat);$('#spatial').textContent=flat?'立體視角':'正視視角';applyMapTransform();setTimeout(drawLinks,220)};
$('#search').oninput=e=>{query=e.target.value.trim().toLowerCase();const found=chain.filter(c=>[c.name,c.products,c.companies].join(' ').toLowerCase().includes(query));$('#results').innerHTML=query?(found.length?found.map(c=>`<button data-chain="${c.id}">${c.name}</button>`).join(''):'<span>找不到符合項目</span>'):'';drawMap()};
document.addEventListener('keydown',e=>{if(e.key==='/'&&e.target.tagName!=='INPUT'){e.preventDefault();$('#search').focus()}if(e.key==='Escape'){if(mapFocus){toggleMapFocus(false);return}$('#search').value='';query='';$('#results').innerHTML='';drawMap()}});
new ResizeObserver(drawLinks).observe($('#map'));
$('#viewport').dataset.view='spatial';$('#spatial').classList.add('active');$('#spatial').textContent='立體視角';renderAll();applyMapTransform();if(matchMedia('(max-width:600px), (min-width:601px) and (max-width:1100px) and (orientation:portrait) and (pointer:coarse)').matches)fitIndustryMap();setInterval(()=>loadQuotes(true),120000);
