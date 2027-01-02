// 手機／平板觸控測試台：在本機開網站，模擬真機規格（尺寸、解析度、手機版、觸控），
// 用 Chrome 的真觸控輸入（CDP Input.dispatchTouchEvent）做「點、快滑、長按拖曳」，
// 瀏覽器會照真機規則判斷捲動或取消拖曳（pointercancel），比在網頁裡送假事件準確。
// 用法：node scripts/touch-lab.mjs [情境名稱…]  （不給名稱＝全部跑）
// 產出：output/touch-lab/<裝置>-<情境>.webm 錄影、.png 截圖；全部通過才 exit 0。
import {createRequire} from 'node:module';
const req=createRequire(import.meta.url);let pw;for(const m of ['playwright','playwright-core','/opt/npm-tools/node_modules/playwright']){try{pw=req(m);break}catch{}}
if(!pw)throw new Error('需要 playwright（npm i playwright-core）');const {chromium,devices}=pw;
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';

const ROOT=path.resolve(process.env.TOUCH_LAB_ROOT||'dist/client'),OUT=path.resolve('output/touch-lab');fs.mkdirSync(OUT,{recursive:true});
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{let p=decodeURIComponent(new URL(req.url,'http://x').pathname);if(p==='/')p='/index.html';const f=path.join(ROOT,p);
 if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end()}res.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const BASE=`http://127.0.0.1:${server.address().port}/`;

// 伺服器 API 在本機沒有：有樣本就回樣本（tests/fixtures/api/<路徑>.json），沒有就回「暫無資料」，網頁照樣能操作介面。
const FIX=path.resolve('tests/fixtures/api');
async function mockApi(page){await page.route('**/api/**',async route=>{const u=new URL(route.request().url()),name=u.pathname.replace(/^\/api\//,'').replace(/\//g,'_'),f=path.join(FIX,name+'.json');
 if(fs.existsSync(f))return route.fulfill({status:200,contentType:'application/json',body:fs.readFileSync(f)});
 return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({status:'unavailable',note:'touch-lab mock'})})})}

const DEVICES={iphone:devices['iPhone 14'],ipad:devices['iPad Pro 11'],android:devices['Pixel 7']};

// ── 手指動作（真觸控輸入）──
function fingers(cdp){
 const send=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y])=>({x,y,radiusX:6,radiusY:6,force:1,id:1}))});
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 return {
  // 照真手指的節奏連點兩下：不等網頁回應（網頁忙的時候，手指也不會等它）
  async doubleTap([x,y],gap){const q=[];q.push(send('touchStart',[[x,y]]));await wait(50);q.push(send('touchEnd',[]));await wait(gap);q.push(send('touchStart',[[x,y]]));await wait(50);q.push(send('touchEnd',[]));await Promise.all(q)},
  async tap([x,y]){await send('touchStart',[[x,y]]);await wait(60);await send('touchEnd',[])},
  // 兩指縮放：從中心往外（spread>0 放大看細節）或往內；兩根手指 id 不同
  async pinch([cx,cy],from,to,ms=400,steps=16){const tp=d=>[{x:cx-d/2,y:cy,radiusX:6,radiusY:6,force:1,id:1},{x:cx+d/2,y:cy,radiusX:6,radiusY:6,force:1,id:2}];await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:tp(from)});for(let i=1;i<=steps;i++){await wait(ms/steps);await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:tp(from+(to-from)*i/steps)})}await wait(30);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})},
  // 快滑：一按就移動（像正常捲動）
  async swipe([x1,y1],[x2,y2],ms=250,steps=12){await send('touchStart',[[x1,y1]]);for(let i=1;i<=steps;i++){await wait(ms/steps);await send('touchMove',[[x1+(x2-x1)*i/steps,y1+(y2-y1)*i/steps]])}await wait(30);await send('touchEnd',[])},
  // 長按後拖曳：先按住不動 hold 毫秒，再慢慢移到目標，停一下再放開
  // dwell：拖到目的地後停多久（拖到邊緣時，那一排會跟著自動捲動）
  async holdDrag([x1,y1],[x2,y2],{hold=600,ms=700,steps=20,dwell=350}={}){await send('touchStart',[[x1,y1]]);await wait(hold);for(let i=1;i<=steps;i++){await wait(ms/steps);await send('touchMove',[[x1+(x2-x1)*i/steps,y1+(y2-y1)*i/steps]])}await wait(dwell);await send('touchEnd',[])},
  wait
 }
}
const center=async(page,sel,nth=0)=>page.evaluate(([s,n])=>{const el=document.querySelectorAll(s)[n];if(!el)return null;el.scrollIntoView({block:'center',inline:'nearest'});const r=el.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]},[sel,nth]);

// ── 情境 ──
const SCENARIOS={
 // 題材雷達：能上下滑、不會左右溢出、點「公司分工」會展開（內容用假資料，不含真實會員內容）
 async 'radar'(page,f,log){
  const co=(code,name,r60)=>({code,name,role:'測試分工',type:'轉型中',stage:3,evidence:'測試說明',unknown:'測試',source:{url:'https://example.com',date:'2027-01-02'},r60,r20:5});
  const t=n=>({name:n,oneLine:'測試用的一句話說明，長度接近真實內容，用來確認手機換行正常。',heat:{label:'剛開始',r20:20,r60:10},bench:{name:'對照族群',r60:-12},verdict:{label:'先觀察',reason:'測試理由'},chain:['需求','卡關','受惠','營收'].map(k=>({k,v:'測試步驟說明文字'})),risk:{main:'測試',invalid:'測試'},companies:[co('1111','甲公司',30),co('2222','乙公司',-8)]});
  await page.route('**/api/radar**',r=>r.fulfill({contentType:'application/json',body:JSON.stringify({access:true,owner:false,issues:[{date:'2027-01-02',status:'published'}],current:{date:'2027-01-02',status:'published'},issue:{date:'2027-01-02',priceDate:'2026-12-31',revenueMonth:'2026 年 11 月',market:{r20:0,r60:-13},themes:[t('題材甲'),t('題材乙')]}})}));
  await page.goto(BASE+'radar.html');await page.waitForSelector('.rd-theme');await f.wait(400);
  log('沒有左右溢出',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const w=page.viewportSize();await f.swipe([w.width/2,w.height*.7],[w.width/2,w.height*.7-300],300);await f.wait(800);
  log('向上滑會捲動',await page.evaluate(()=>scrollY)>50);
  const c=await center(page,'.rd-cos summary');await f.wait(300);await f.tap(await center(page,'.rd-cos summary')||c);await f.wait(500);
  log('點公司分工會展開',await page.evaluate(()=>document.querySelector('.rd-cos').open));
 },
 // 欄位設定：長按拖曳可排序、快滑只捲動不排序
 async 'column-settings'(page,f,log){
  await page.evaluate(()=>{[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='欄位設定')?.click()});await f.wait(800);
  const S='.ranking-options-dialog .frame-strip[data-strip="fields"]';
  const order=()=>page.evaluate(s=>[...document.querySelector(s).querySelectorAll('[data-frame]')].map(x=>x.dataset.frame),S);
  if(!(await page.$(S)))throw new Error('找不到欄位設定的欄位列');
  const before=await order();
  // 先把那一排捲到最左、整排捲進畫面，再一次量兩個方塊的位置（量完不再捲動，手指才不會按錯方塊）
  const [a,b]=await page.evaluate(s=>{const st=document.querySelector(s);st.scrollLeft=0;st.scrollIntoView({block:'center'});const bx=[...st.querySelectorAll('.frame-box')],c=el=>{const r=el.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]};const sr=st.getBoundingClientRect(),first=st.querySelector('.frame-box[data-frame]');const r=first.getBoundingClientRect();return [c(first),[sr.right-14,r.top+r.height/2]]},S);
  log(`手指按在「${await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.closest('[data-frame]')?.dataset.frame||'（不是方塊）',a)}」，拖到「${await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.closest('[data-frame]')?.dataset.frame||'（不是方塊）',b)}」`,true);
  await f.holdDrag(a,b,{dwell:1200});await f.wait(500);
  const afterDrag=await order();
  const moved=afterDrag.indexOf(before[0])>=1;log(`長按拖曳：${before.slice(0,4).join(',')} → ${afterDrag.slice(0,4).join(',')}`,moved);
  const sl0=await page.evaluate(s=>document.querySelector(s).scrollLeft,S),c=await center(page,S+' .frame-box',1);
  await f.swipe(c,[c[0]-160,c[1]],200);await f.wait(500);
  const sl1=await page.evaluate(s=>document.querySelector(s).scrollLeft,S),afterSwipe=await order();
  log(`快滑捲動：捲動 ${Math.round(sl1-sl0)}px，順序${JSON.stringify(afterSwipe)===JSON.stringify(afterDrag)?'沒變':'被改了'}`,sl1!==sl0&&JSON.stringify(afterSwipe)===JSON.stringify(afterDrag));
  const c2=await center(page,S+' .frame-box',1);const editsBefore=await page.evaluate(()=>document.querySelector('.ranking-options-dialog [aria-pressed="true"],.ranking-options-dialog .frame-active')?.outerHTML||'');
  await f.tap(c2);await f.wait(400);const tapOk=await page.evaluate(()=>!!document.querySelector('.ranking-options-dialog[open]'));log('點一下不會關掉設定',tapOk);
 },
 // 產業地圖疊圖標籤：點名稱＝選取該板塊（同在地圖上點），點 × 只移除那條線
 async 'overlay-chip'(page,f,log){
  await page.evaluate(()=>{[...document.querySelectorAll('button,a')].find(b=>b.textContent.trim()==='產業地圖')?.click()});await f.wait(1500);
  await page.waitForSelector('.ind-ov-go',{timeout:15000}).catch(()=>{});
  const chips=await page.evaluate(()=>[...document.querySelectorAll('.ind-ov-go')].map(b=>b.dataset.ovSelect));
  if(chips.length<2)throw new Error('疊圖標籤少於 2 個：'+chips.length);
  const target=chips[1];const p=await center(page,`.ind-ov-go[data-ov-select="${target}"]`);
  await f.tap(p);await f.wait(1200);
  const act=await page.evaluate(()=>typeof active!=='undefined'?active:null);
  log(`點標籤「${target}」→ 地圖選到「${act}」`,act===target);
  const x=await center(page,`.ind-ov-x[data-ov-remove="${chips[0]}"]`);await f.tap(x);await f.wait(900);
  const after=await page.evaluate(()=>[...document.querySelectorAll('.ind-ov-go')].map(b=>b.dataset.ovSelect));const act2=await page.evaluate(()=>active);
  log(`點 × 移除「${chips[0]}」：剩 ${after.length} 條，選取${act2===act?'不變':'被改了'}`,!after.includes(chips[0])&&act2===act);
 },
 // 試驗分頁：分組（摘要、持有中、明天要買、等大盤、最近賣出）、每檔停損停利列；切到焦點不殘留；免費版鎖住（樣本 tests/fixtures/trial-portfolio.json）
 // 綜合評分含主力：排行榜點綜合評分 → 明細有「主力買賣」一列、占比 15%、點開有近 5 日說明；合計與排行榜數字相同
 // 自選星號：點下去 0.2 秒內就要變 ★，背景重畫後仍是 ★；再點一次變回 ☆
 // K 線縮放：兩指縮放與滑鼠滾輪，每次重畫要夠快（手機 < 16ms 一格），縮放後根數真的有變
 // 大盤 K 線：兩指縮放、單指左右拖動，每次重畫要夠快；停手後籌碼圖跟著對齊
 async 'market-kline'(page,f,log){
  await f.wait(3000);const tOpen=Date.now();await page.evaluate(()=>document.querySelector('[data-market-open]')?.click());
  await page.waitForSelector('.market-dialog .trade-chart svg',{timeout:20000});const openMs=Date.now()-tOpen;log(`打開大盤到 K 線出現：${openMs} ms`,openMs<1500);await f.wait(2500);
  const setup=()=>page.evaluate(()=>{window.__rt=[];if(!window.__wrapped){const o=window.renderTradeChart;window.renderTradeChart=id=>{const a=performance.now();o(id);window.__rt.push(performance.now()-a)};window.__wrapped=1}});
  await setup();
  const r=await page.evaluate(()=>{const el=document.querySelector('.market-dialog .trade-chart');el.scrollIntoView({block:'center'});const b=el.getBoundingClientRect();return [Math.round(b.left+b.width/2),Math.round(b.top+b.height/2),Math.round(b.width)]});
  const cnt=()=>page.evaluate(()=>{const id=document.querySelector('.market-dialog .trade-chart').dataset.tradeChart;const s=tradeChartStore.get(id);return {count:s.count,end:s.start}});
  const prof=process.env.KPROF?await page.context().newCDPSession(page):null;if(prof){await prof.send('Profiler.enable');await prof.send('Profiler.setSamplingInterval',{interval:200});await prof.send('Profiler.start')}
  const c0=await cnt();await f.pinch([r[0],r[1]],60,Math.min(r[2]-40,300),500,20);await f.wait(400);const c1=await cnt();
  const st=()=>page.evaluate(()=>{const a=window.__rt.slice().sort((x,y)=>x-y);return {n:a.length,med:a[a.length>>1]||0,max:a.at(-1)||0}});
  const m1=await st();log(`大盤兩指放大：根數 ${c0.count}→${c1.count}，重畫 ${m1.n} 次，中位 ${m1.med.toFixed(1)}ms、最慢 ${m1.max.toFixed(1)}ms`,c1.count<c0.count&&m1.med<12);
  await setup();await f.swipe([r[0]-100,r[1]],[r[0]+120,r[1]],500,20);await f.wait(400);const c2=await cnt();const m2=await st();
  log(`大盤左右拖動：結尾 ${c1.end}→${c2.end}，重畫 ${m2.n} 次，中位 ${m2.med.toFixed(1)}ms、最慢 ${m2.max.toFixed(1)}ms`,c2.end!==c1.end&&m2.med<12);
  if(prof){const {profile}=await prof.send('Profiler.stop');const self=new Map(),byId=new Map(profile.nodes.map(n=>[n.id,n]));const dt=profile.timeDeltas;profile.samples.forEach((id,i)=>{const n=byId.get(id);const k=n.callFrame.functionName+' '+n.callFrame.url.split('/').pop().split('?')[0]+':'+n.callFrame.lineNumber;self.set(k,(self.get(k)||0)+(dt[i]||0))});console.log([...self].sort((a,b)=>b[1]-a[1]).slice(0,18).map(([k,v])=>(v/1000).toFixed(0)+'ms '+k).join('\n'))}
  const vol=await page.evaluate(()=>document.querySelector('.market-dialog .volume-head b')?.textContent||'');log(`大盤的量是成交金額（億），不是股數：${vol}`,/^成交金額 [\d,]{3,7} 億(（盤中.*）)?$/.test(vol));
  // 量的橫線要拉到右邊並寫出金額；盤中（只有累計值）也要有
  const vline=()=>page.evaluate(()=>{const d=document.querySelector('.market-dialog'),svg=d.querySelector('.volume-chart'),l=svg?.querySelector('.volume-cursor-line'),b=l?.getBoundingClientRect(),s=svg?.getBoundingClientRect(),t=svg?.querySelector('.volume-cursor text'),m=svg?.mobileLabelLayer?.querySelector('.mobile-volume-label'),e=m||t,r=e?.getBoundingClientRect();return {line:b?Math.round((b.right-s.left)/s.width*100):0,text:e?.textContent||'',vis:!!e&&getComputedStyle(e).visibility!=='hidden'&&r.width>0&&r.right<=innerWidth+1,gap:r&&b?Math.round(Math.abs(r.top+r.height/2-b.top)):99,head:d.querySelector('.volume-head b')?.textContent||''}});
  const okLine=v=>v.line>=88&&v.vis&&/^[\d,]+億$/.test(v.text)&&v.gap<=9;
  const v1=await vline();log(`量的橫線到右邊（${v1.line}%）並寫「${v1.text}」，離線 ${v1.gap}px`,okLine(v1));
  await page.evaluate(()=>{const b=marketOverview.TWSE.bars.at(-1),d='2099-01-02';marketApplyBars('TWSE',[{date:d,o:b.c,h:b.c,l:b.c,c:b.c}]);marketSetTurnover({date:d,rows:{TWSE:{turnover:{value:395110,est:507984,closed:false}}}});const s=tradeChartStore.get(document.querySelector('.market-dialog .trade-chart').dataset.tradeChart);s.cursor=null;s.start=s.all.length-s.count;renderTradeChart(s.id||document.querySelector('.market-dialog .trade-chart').dataset.tradeChart)});await f.wait(900);
  const v2=await vline();log(`盤中也有橫線：「${v2.text}」，標題「${v2.head}」`,okLine(v2)&&v2.text==='3,951億'&&v2.head.includes('預估全日 5,080 億'));
  await page.evaluate(()=>document.querySelector('.market-dialog .volume-chart')?.scrollIntoView({block:'center'}));await page.screenshot({path:'output/touch-lab/market-vol-'+page.viewportSize().width+'.png'});
  const chips=await page.evaluate(()=>!!document.querySelector('.market-dialog [data-market-chip="flows"]'));
  log(`停手後籌碼圖仍在：${chips}`,chips);
 },
 async 'kline-zoom'(page,f,log){
  await f.wait(3000);
  await page.evaluate(()=>{const i=document.querySelector('input[type=search],.topbar input');i.focus();i.value='2330';i.dispatchEvent(new Event('input',{bubbles:true}))});await f.wait(500);await page.keyboard.press('Enter');
  await page.waitForSelector('.trade-chart svg',{timeout:20000});await f.wait(2500);
  await page.evaluate(()=>{const el=document.querySelector('.trade-chart');el.scrollIntoView({block:'center'});window.__rt=[];const o=window.renderTradeChart;window.renderTradeChart=id=>{const a=performance.now();o(id);window.__rt.push(performance.now()-a)};window.__lt=[];new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lt.push(Math.round(e.duration))}).observe({type:'longtask',buffered:false})});
  await f.wait(600);
  const before=await page.evaluate(()=>tradeChartStore.get(document.querySelector('.trade-chart').dataset.tradeChart).count);
  const r=await page.evaluate(()=>{const b=document.querySelector('.trade-chart').getBoundingClientRect();return [Math.round(b.left+b.width/2),Math.round(b.top+b.height/2),Math.round(b.width)]});
  const prof=process.env.KPROF?await page.context().newCDPSession(page):null;if(prof){await prof.send('Profiler.enable');await prof.send('Profiler.setSamplingInterval',{interval:200});await prof.send('Profiler.start')}
  const t0=Date.now();await f.pinch([r[0],r[1]],60,Math.min(r[2]-40,300),500,20);await f.wait(400);const pinchMs=Date.now()-t0;
  if(prof){const {profile}=await prof.send('Profiler.stop');const self=new Map(),byId=new Map(profile.nodes.map(n=>[n.id,n]));const dt=profile.timeDeltas;profile.samples.forEach((id,i)=>{const n=byId.get(id);const k=n.callFrame.functionName+' '+n.callFrame.url.split('/').pop()+':'+n.callFrame.lineNumber;self.set(k,(self.get(k)||0)+(dt[i]||0))});console.log([...self].sort((a,b)=>b[1]-a[1]).slice(0,25).map(([k,v])=>(v/1000).toFixed(0)+'ms '+k).join('\n'));const par=new Map();for(const n of profile.nodes)for(const c of n.children||[])par.set(c,n.id);const callers=new Map();profile.samples.forEach((id,i)=>{let n=byId.get(id);if(!/uniqCompanies|getBoundingClientRect/.test(n.callFrame.functionName))return;const chain=[];let x=par.get(n.id);for(let k=0;k<4&&x;k++){const m=byId.get(x);chain.push(m.callFrame.functionName+':'+m.callFrame.url.split('/').pop().split('?')[0]+':'+m.callFrame.lineNumber);x=par.get(x)}const key=n.callFrame.functionName+' <- '+chain.join(' <- ');callers.set(key,(callers.get(key)||0)+(dt[i]||0))});console.log('CALLERS\n'+[...callers].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([k,v])=>(v/1000).toFixed(0)+'ms '+k).join('\n'))}
  const after=await page.evaluate(()=>tradeChartStore.get(document.querySelector('.trade-chart').dataset.tradeChart).count);
  const m=await page.evaluate(()=>{const a=window.__rt.slice().sort((x,y)=>x-y);return {n:a.length,med:a[a.length>>1]||0,max:a.at(-1)||0,lt:window.__lt.slice(0,10)}});
  log(`兩指放大：根數 ${before}→${after}，重畫 ${m.n} 次，每次中位 ${m.med.toFixed(1)}ms、最慢 ${m.max.toFixed(1)}ms，長任務 ${JSON.stringify(m.lt)}`,after<before&&m.n>=5&&m.med<16);
  const lab=await page.evaluate(()=>{const mob=matchMedia('(max-width:600px), (min-width:601px) and (max-width:1100px) and (orientation:portrait) and (pointer:coarse)').matches;const svg=document.querySelector('.stock-terminal .market-chart');return {mob,layer:!!svg?.mobileLabelLayer?.isConnected,n:svg?.mobileLabelLayer?.children.length||0}});
  log(`停手後文字標籤有重排：${lab.mob?`標籤 ${lab.n} 個`:'（非手機版，不需要）'}`,!lab.mob||lab.layer&&lab.n>0);
  await page.evaluate(()=>{window.__rt=[];window.__lt=[]});
  for(let i=0;i<8;i++){await page.mouse.move(r[0],r[1]);await page.mouse.wheel(0,120);await f.wait(30)}await f.wait(400);
  const m2=await page.evaluate(()=>{const a=window.__rt.slice().sort((x,y)=>x-y);return {n:a.length,med:a[a.length>>1]||0,max:a.at(-1)||0,lt:window.__lt.slice(0,10),count:tradeChartStore.get(document.querySelector('.trade-chart').dataset.tradeChart).count}});
  log(`滾輪縮小：根數→${m2.count}，重畫 ${m2.n} 次，中位 ${m2.med.toFixed(1)}ms、最慢 ${m2.max.toFixed(1)}ms，長任務 ${JSON.stringify(m2.lt)}`,m2.count>after&&m2.med<16);
 },
 async 'watch-star'(page,f,log){
  await f.wait(3000);
  // 等排行榜資料載完、表格 1.5 秒內不再重畫，再挑星號（不然挑到的那列可能被新資料擠出名單）
  await page.evaluate(()=>new Promise(r=>{let last=performance.now();const t0=last;const mo=new MutationObserver(()=>last=performance.now());mo.observe(document.querySelector('#momentumBoard'),{subtree:true,childList:true});const t=()=>{const n=performance.now();if(n-last>1500||n-t0>20000){mo.disconnect();r()}else setTimeout(t,200)};setTimeout(t,200)}));
  const sel=await page.evaluate(()=>{const b=[...document.querySelectorAll('#momentumBoard .momentum-star')].slice(0,8).find(x=>x.textContent.trim()==='☆'&&x.getBoundingClientRect().width>0);if(!b)return null;b.scrollIntoView({block:'center'});return b.dataset.watchToggle});
  if(!sel)throw new Error('找不到可點的 ☆');
  const q=`#momentumBoard .momentum-star[data-watch-toggle="${sel}"]`;
  const watchFor=want=>page.evaluate(([q,want])=>new Promise(res=>{const a=performance.now();const tick=()=>{const t=document.querySelector(q)?.textContent.trim();if(t===want)return res(Math.round(performance.now()-a));if(performance.now()-a>3000)return res(9999);requestAnimationFrame(tick)};tick()}),[q,want]);
  // 等表格穩定（1 秒內沒有重畫），並確認手指位置上真的是那顆星
  const ready=async()=>{for(let i=0;i<10;i++){if(!(await page.evaluate(q=>!!document.querySelector(q),q))){await f.wait(500);continue}await page.evaluate(()=>new Promise(r=>{let last=performance.now();const mo=new MutationObserver(()=>last=performance.now());mo.observe(document.querySelector('#momentumBoard'),{subtree:true,childList:true});const t=()=>performance.now()-last>1000||performance.now()-last<0?(mo.disconnect(),r()):setTimeout(t,100);setTimeout(t,100)}));const xy=await center(page,q);if(!xy){await f.wait(500);continue}await f.wait(300);const ok=await page.evaluate(([x,y,q])=>document.elementFromPoint(x,y)===document.querySelector(q),[xy[0],xy[1],q]);if(ok)return xy}const dbg=await page.evaluate(q=>{const el=document.querySelector(q);const sym=q.match(/"([^"]+)"/)[1];if(!el)return 'no star; mode='+momentumMode+' rows='+document.querySelectorAll('#momentumBoard tr[data-momentum-stock]').length+' row='+!!document.querySelector(`#momentumBoard tr[data-momentum-stock="${sym}"]`)+' stars='+document.querySelectorAll('#momentumBoard .momentum-star').length+' anyStar='+!!document.querySelector(`[data-watch-toggle="${sym}"]`)+' cls='+(document.querySelector(`[data-watch-toggle="${sym}"]`)?.className||'')+' hidden='+document.querySelector('#momentumBoard')?.offsetParent;el.scrollIntoView({block:'center'});const r=el.getBoundingClientRect();const e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return JSON.stringify({r:[r.left,r.top,r.width,r.height].map(Math.round),at:(e?.outerHTML||'').slice(0,160),n:document.querySelectorAll(q).length,txt:el.textContent,chain:(()=>{const out=[];let x=el;while(x&&x!==document.body){const cs=getComputedStyle(x);if(cs.display==='none'||x.hidden||cs.visibility==='hidden'||cs.contentVisibility==='hidden')out.push(x.tagName+'.'+x.className+':'+cs.display+'/'+cs.contentVisibility+'/'+x.hidden);x=x.parentElement}return out.join(' < ')})(),mode:momentumMode})},q);throw new Error('星號一直被蓋住或位置在跳 '+dbg)};
  let xy=await ready();const p1=watchFor('★');await f.tap(xy);const ms1=await p1;
  log(`加入自選：${ms1} ms 變 ★`,ms1<200);
  await f.wait(1500);const still=await page.evaluate(q=>document.querySelector(q)?.textContent.trim(),q);
  const saved=await page.evaluate(s=>JSON.parse(localStorage.getItem('sector-atlas-watchlist')||'[]').includes(s),sel);
  log(`重畫後仍是 ★、已存進自選：${still}／${saved}`,still==='★'&&saved);
  xy=await ready();const hitEl=await page.evaluate(([x,y,q])=>{const e=document.elementFromPoint(x,y);return (e?.outerHTML||'').slice(0,120)+' | same:'+(e===document.querySelector(q))+' | count:'+document.querySelectorAll(q).length},[xy[0],xy[1],q]);const p2=watchFor('☆');await f.tap(xy);const ms2=await p2;
  log(`移出自選：${ms2} ms 變 ☆`,ms2<200);
  await f.wait(1200);const gone=await page.evaluate(s=>!JSON.parse(localStorage.getItem('sector-atlas-watchlist')||'[]').includes(s),sel);
  const mode=await page.evaluate(()=>momentumMode);
  log(`移出後清單已更新、沒有誤切畫面（${mode}）`,gone&&mode!=='trial');
 },
 async 'score-mainforce'(page,f,log){
  await f.wait(13000); // 手機版排行榜最多 12 秒重畫一次，等第一輪資料穩定再比
  const pos=await page.evaluate(()=>{const b=[...document.querySelectorAll('#momentumBoard .score-value-button[data-score-detail]')].find(x=>x.querySelector('.rank-score-parts')&&x.getBoundingClientRect().width>0&&/\d/.test(x.textContent)&&typeof mainForcePct!=='undefined'&&mainForcePct.has(x.dataset.scoreDetail));if(!b)return null;b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return {xy:[Math.round(r.left+r.width/2),Math.round(r.top+r.height/2)],sym:b.dataset.scoreDetail,shown:parseFloat(b.textContent)}});
  if(!pos)throw new Error('排行榜找不到有主力分的綜合評分按鈕');
  await f.tap(pos.xy);await f.wait(1200);
  const d=await page.evaluate(()=>{const dlg=document.querySelector('dialog[open]');if(!dlg)return null;const row=dlg.querySelector('tr.sd-row[data-sd-key="mainForce"]');const total=parseFloat(dlg.querySelector('.sd-head strong')?.textContent);return {row:!!row,text:row?.textContent||'',total}});
  log(`明細有主力買賣：${d?.row}（${(d?.text||'').replace(/\s+/g,' ').slice(0,60)}）`,!!d?.row&&/15%/.test(d.text)&&/\d/.test(d.text));
  log(`明細合計 ${d?.total} 與排行榜 ${pos.shown} 相同`,d&&Math.abs(d.total-pos.shown)<0.06);
  const rp=await center(page,'dialog[open] tr.sd-row[data-sd-key="mainForce"]');if(rp){await f.tap(rp);await f.wait(800)}
  const det=await page.evaluate(()=>document.querySelector('dialog[open] tr.sd-detail')?.textContent||'');
  log(`點開主力列有說明：${det.includes('近 5 日主力買賣超')}`,det.includes('近 5 日主力買賣超')&&det.includes('百分位'));
  const w=await page.evaluate(()=>[...document.querySelectorAll('dialog[open] [data-sd-weight]')].map(i=>i.dataset.sdWeight+'='+i.value).join(','));
  log(`權重預設：${w}`,w==='tech=34,chips=20,continuity=14,holders=17,mainForce=15');
  await page.evaluate(()=>document.querySelector('dialog[open]')?.close());
 },
 // 試驗 A／B 切換：手指點「B 題材趨勢 3 檔」→ 換成 B 的持股、題材與 12% 停損；點 A 換回來；重新整理記得上次選的帳戶
 async 'trial-b'(page,f,log){
  const fx=k=>fs.readFileSync(path.resolve('tests/fixtures/trial-portfolio'+k+'.json')),B=JSON.parse(fx('-b'));
  await page.route('**/data/trial/portfolio*.json*',r=>r.fulfill({status:200,contentType:'application/json',body:fx(r.request().url().includes('portfolio-b')?'-b':'')}));
  await page.reload({waitUntil:'domcontentloaded'});await f.wait(3000);
  const tapSel=async sel=>{const p=await page.evaluate(sel=>{const b=[...document.querySelectorAll(sel)].find(x=>x.getBoundingClientRect().width>0);if(!b)return null;b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return [Math.round(r.left+r.width/2),Math.round(r.top+r.height/2),Math.round(r.height)]},sel);if(p){await f.wait(300);await f.tap(p);await f.wait(2000)}return p};
  await tapSel('[data-momentum-mode="trial"]');await f.wait(2000);
  const info=()=>page.evaluate(()=>({text:document.querySelector('#momentumBoard tr.tp-group')?.textContent||document.querySelector('.tp-empty')?.textContent||'',on:document.querySelector('.tp-acct .on')?.dataset.tpAcct,rows:[...document.querySelectorAll('#momentumBoard tr[data-momentum-stock]')].map(t=>t.dataset.momentumStock),why:[...document.querySelectorAll('#momentumBoard tr.tp-why')].map(t=>t.textContent),sub:document.querySelector('.momentum-title-line small')?.textContent}));
  const a=await info();const hit=await tapSel('[data-tp-acct="B"]');if(!hit)throw new Error('沒有 A／B 切換鈕');
  const b=await info();log(`點 B：選到 ${b.on}，按鈕高 ${hit[2]}px，標題列「${b.sub}」`,a.on==='A'&&b.on==='B'&&hit[2]>=32&&b.text.includes('規則 B')&&b.sub.includes('／3'));
  const want=[...B.holdings,...B.orders,...B.closed.slice(-10)].map(x=>x.symbol),miss=[...new Set(want)].filter(x=>!b.rows.includes(x));
  log(`B 的股票都有列出 ${b.rows.length} 檔，漏 ${miss.join()||'無'}`,miss.length===0&&b.rows.length>=3);
  const hold=b.why.filter(t=>t.includes('持有第'));log(`B 持有 ${hold.length} 檔：有題材、停損、60 日線，沒有移動停利`,hold.length===B.holdings.length&&hold.every(t=>t.includes('題材：')&&t.includes('停損')&&t.includes('60 日線')&&!t.includes('移動停利')));
  const tot=await page.evaluate(()=>{const e=document.querySelector('.tp-total'),n=t=>Number((t||'').replace(/−/g,'-').replace(/[^\d.-]/g,''));if(!e)return null;const d=e.querySelector('.tp-total-d').textContent,m=d.match(/總資產 ([\d,]+) 元（起始 ([\d,]+)）/),cb=[...e.querySelectorAll('.tp-cells b')].map(x=>n(x.textContent)),i=[cb[2],cb[1]],cash=n((e.querySelector('.tp-cells small')?.textContent||'').split('現金')[1]);return {held:cb[0],cash,pct:n(e.querySelector('.tp-total-v').textContent),gain:n(e.querySelector('.tp-total-m').textContent),total:n(m?.[1]),cap:n(m?.[2]),open:i[0],done:i[1],size:parseFloat(getComputedStyle(e.querySelector('.tp-total-v')).fontSize)}});
  log(`目前總報酬 ${tot?.pct}%（${tot?.gain} 元）：等於總資產減起始，也等於未賣出＋已賣出`,!!tot&&tot.size>=20&&Math.abs(tot.total-tot.cap-tot.gain)<=1&&Math.abs(tot.open+tot.done-tot.gain)<=2&&Math.abs(tot.gain/tot.cap*100-tot.pct)<0.06);
  log(`持倉金額 ${tot?.held}＋現金 ${tot?.cash}＝總資產 ${tot?.total}`,!!tot&&Math.abs(tot.held+tot.cash-tot.total)<=2);
  const noWhy=b.why.filter(t=>!/為什麼買：題材「.+」當時第 \d 熱.*檔合格股中第 \d+.*站在 60 日線上/.test(t)||/undefined|NaN/.test(t));log(`B 每檔都寫了為什麼買（${b.why.length} 檔，漏 ${noWhy.length}）`,b.why.length>=3&&!noWhy.length);
  log(`B 有列熱門題材`,b.text.includes('最熱題材'));
  const wide=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);log(`沒有撐寬頁面（${wide}px）`,wide<=1);
  await page.evaluate(()=>document.querySelector('.tp-acct')?.scrollIntoView({block:'start'}));await f.wait(400);await page.screenshot({path:'output/touch-lab/trial-b-'+page.viewportSize().width+'.png'});
  const muts=await page.evaluate(async()=>{let n=0;const mo=new MutationObserver(m=>n+=m.length);mo.observe(document.querySelector('#momentumBoard'),{subtree:true,childList:true});await new Promise(r=>setTimeout(r,3000));mo.disconnect();return n});log(`畫面穩定（3 秒內 DOM 變動 ${muts} 次）`,muts<20);
  await page.reload({waitUntil:'domcontentloaded'});await f.wait(3000);await tapSel('[data-momentum-mode="trial"]');await f.wait(1500);const c=await info();log(`重新整理後仍是 ${c.on}`,c.on==='B');
  await tapSel('[data-tp-acct="A"]');const d=await info();log(`點 A 換回：${d.on}`,d.on==='A'&&d.text.includes('規則 A')&&JSON.stringify(d.rows)===JSON.stringify(a.rows));
  // 目前真實狀態：空手、等大盤
  const real=fs.readFileSync(path.join(ROOT,'data/trial/portfolio-b.json'));await page.unroute('**/data/trial/portfolio*.json*');await page.route('**/data/trial/portfolio*.json*',r=>r.fulfill({status:200,contentType:'application/json',body:r.request().url().includes('portfolio-b')?real:fx('')}));
  await page.reload({waitUntil:'domcontentloaded'});await f.wait(3000);await tapSel('[data-momentum-mode="trial"]');await tapSel('[data-tp-acct="B"]');const e=await info();
  await page.evaluate(()=>document.querySelector('.tp-acct')?.scrollIntoView({block:'start'}));await f.wait(400);await page.screenshot({path:'output/touch-lab/trial-b-real-'+page.viewportSize().width+'.png'});
  if(JSON.parse(real).waiting?.length)log(`等大盤的也寫了為什麼選它`,e.why.length>0&&e.why.every(t=>t.includes('為什麼選它')&&!/undefined|NaN/.test(t)));
  log(`實際的 B 帳戶顯示正常（${e.rows.length} 檔）`,e.on==='B'&&e.text.includes('規則 B')&&e.text.includes('0050'));
  await page.unroute('**/data/trial/portfolio*.json*');const realA=fs.readFileSync(path.join(ROOT,'data/trial/portfolio.json'));await page.route('**/data/trial/portfolio*.json*',r=>r.fulfill({status:200,contentType:'application/json',body:r.request().url().includes('portfolio-b')?real:realA}));
  await page.reload({waitUntil:'domcontentloaded'});await f.wait(3000);await tapSel('[data-momentum-mode="trial"]');await tapSel('[data-tp-acct="A"]');await page.evaluate(()=>document.querySelector('.tp-acct')?.scrollIntoView({block:'start'}));await f.wait(400);await page.screenshot({path:'output/touch-lab/trial-a-real-'+page.viewportSize().width+'.png'});
  {const A=JSON.parse(realA),sum=A.closed.reduce((t,c)=>t+c.ret*c.cost*1.001425,0),got=await page.evaluate(()=>({done:Number((document.querySelectorAll('.tp-cells b')[1]?.textContent||'').replace(/−/g,'-').replace(/[^\d.-]/g,'')),hold:[...document.querySelectorAll('tr.tp-w-hold')].every(t=>/持倉金額 [\d,]+ 元（買進 [\d,]+ 元）· 未實現 [+−]?[\d,]+ 元/.test(t.textContent)),closed:[...document.querySelectorAll('tr.tp-w-closed')].every(t=>/%，[+−]?[\d,]+ 元/.test(t.textContent)),wide:document.documentElement.scrollWidth-innerWidth,clip:[...document.querySelectorAll('.tp-cells>span,.tp-lg')].filter(x=>x.scrollWidth>x.clientWidth+1||x.getBoundingClientRect().right>document.querySelector('.tp-total').getBoundingClientRect().right+1).length}));log(`A 已實現 ${got.done} 元＝每筆賣出加總 ${Math.round(sum)}；持股、賣出都有金額；無截字`,Math.abs(got.done-sum)<=1&&got.hold&&got.closed&&got.wide<=1&&!got.clip)}
  await page.unroute('**/data/trial/portfolio*.json*');
 },
 async 'trial-tab'(page,f,log){
  const fx=fs.readFileSync(path.resolve('tests/fixtures/trial-portfolio.json'));
  await page.route('**/data/trial/portfolio.json*',r=>r.fulfill({status:200,contentType:'application/json',body:fx}));
  await page.reload({waitUntil:'domcontentloaded'});await f.wait(3000);
  const tapMode=async m=>{const p=await page.evaluate(m=>{const b=[...document.querySelectorAll(`[data-momentum-mode="${m}"]`)].find(x=>x.getBoundingClientRect().width>0);if(!b)return null;b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return [Math.round(r.left+r.width/2),Math.round(r.top+r.height/2)]},m);if(p){await f.tap(p);await f.wait(2000)}return !!p};
  const has=await tapMode('trial');if(!has)throw new Error('沒有「試驗」按鈕');await f.wait(2500);
  const info=await page.evaluate(()=>{const heads=[...document.querySelectorAll('#momentumBoard tr.tp-group')].map(h=>[...h.querySelectorAll('td>b')].map(b=>b.textContent).join('|'));const rows=[...document.querySelectorAll('#momentumBoard tr[data-momentum-stock]')].map(t=>t.dataset.momentumStock);const why=[...document.querySelectorAll('#momentumBoard tr.tp-why')].map(t=>t.textContent);const w=document.querySelector('#momentumBoard tr.tp-group');return {mode:momentumMode,title:document.querySelector('.momentum-title-line h2')?.textContent,heads,rows,why,full:w?w.getBoundingClientRect().width>=document.querySelector('.momentum-table-wrap').clientWidth*.9:false}});
  const okHeads=['試驗帳戶・規則 A|持有中','開盤','符合但等大盤','最近賣出'].every(h=>info.heads.some(x=>x.includes(h.split('|').at(-1))));
  log(`試驗分頁：標題「${info.title}」，分組 ${info.heads.length} 組（${info.heads.join('、')}），撐滿寬度 ${info.full}`,info.mode==='trial'&&okHeads&&info.full);
  const holdWhy=info.why.filter(t=>t.includes('持有第'));const holdOk=holdWhy.length===2&&holdWhy.every(t=>t.includes('停損')&&t.includes('移動停利')&&/持有第 \d+ 天/.test(t));
  log(`持有 2 檔：每檔都有持有天數、停損、移動停利 ${holdOk}`,holdOk);
  log(`每檔下面都有說明：${info.why.length}／${info.rows.length}`,info.why.length===info.rows.length);
  const orderWhy=info.why.filter(t=>/預定第|候補第/.test(t));const live=orderWhy.filter(t=>/買進|不追|沒用到|才買/.test(t));
  log(`買進清單 ${orderWhy.length} 檔都標了預定／候補與開盤結果：${live.length===orderWhy.length}（${orderWhy.map(t=>t.match(/✅[^·]*|⏭[^，]*|沒用到|才買/)?.[0]||'?').join('、')}）`,orderWhy.length>=2&&live.length===orderWhy.length);
  const pie=await page.evaluate(async()=>{const p=document.querySelector('#momentumBoard .tp-pie');const segs=p?p.querySelectorAll('svg path,svg circle').length:0,lg=p?[...p.querySelectorAll('.tp-lg')].map(x=>x.textContent):[];const cols=new Set([...p?.querySelectorAll('.tp-lg')||[]].map(x=>Math.round(x.getBoundingClientRect().left))).size,rEdge=new Set([...p?.querySelectorAll('.tp-lg-s')||[]].map(x=>Math.round(x.getBoundingClientRect().right))).size;const g=[...document.querySelectorAll('#momentumBoard tr.tp-group')].map(h=>h.className);
   let n=0;const mo=new MutationObserver(m=>n+=m.length);mo.observe(document.querySelector('#momentumBoard'),{subtree:true,childList:true});await new Promise(r=>setTimeout(r,3000));mo.disconnect();
   return {segs,lg,cols,rEdge,buy:g.some(c=>c.includes('tp-g-buy')),miss:g.some(c=>c.includes('tp-g-miss')),order:g.some(c=>c.includes('tp-g-order')),muts:n}});
  await page.evaluate(()=>document.querySelector('#momentumBoard .tp-pie')?.scrollIntoView({block:'start'}));await f.wait(400);await page.screenshot({path:'output/touch-lab/trial-member-'+page.viewportSize().width+'.png'});
  log(`持倉圓餅圖：${pie.segs} 塊（${pie.lg.join('、')}）`,pie.segs>=2&&pie.lg.some(t=>t.includes('現金')));
  log(`圖例對齊：${pie.cols} 欄、占比數字右緣 ${pie.rEdge} 種位置`,pie.cols>=1&&pie.rEdge===pie.cols);
  log(`買／沒買分組：已買進 ${pie.buy}、沒買 ${pie.miss}、待開盤 ${pie.order}`,(pie.buy||pie.order)&&!(pie.order&&pie.buy));
  log(`畫面穩定（3 秒內 DOM 變動 ${pie.muts} 次）`,pie.muts<20);
  await tapMode('focus');await f.wait(2000);
  const leak=await page.evaluate(()=>document.querySelectorAll('#momentumBoard tr.tp-group,#momentumBoard tr.tp-why,.tp-empty').length);
  log(`切到焦點：殘留試驗列 ${leak}`,leak===0);
  await page.route('**/api/member',r=>r.fulfill({status:401,contentType:'application/json',body:'{"status":"sign_in_required"}'}));
  await page.evaluate(()=>{try{localStorage.removeItem('atlas-member-ok')}catch{}});await page.reload({waitUntil:'domcontentloaded'});await f.wait(3000);
  await tapMode('trial');await f.wait(2000);
  const lock=await page.evaluate(()=>{const c=document.querySelector('.pw-lock[data-pw=focus]');return {card:!!c&&c.getBoundingClientRect().height>0,text:c?.textContent.slice(0,14),rows:[...document.querySelectorAll('#momentumBoard tr')].filter(e=>e.getBoundingClientRect().height>0).length}});
  log(`免費版試驗：鎖住「${lock.text}」，看得到的列 ${lock.rows}`,lock.card&&lock.rows===0&&/試驗/.test(lock.text||''));
  await page.unroute('**/api/member');await page.unroute('**/data/trial/portfolio.json*');
 },
 // 免費版：焦點整個鎖住（看得到鎖住說明，看不到任何股票列）；不會誤擋到一般排行
 async 'focus-locked-free'(page,f,log){
  await page.route('**/api/member',r=>r.fulfill({status:401,contentType:'application/json',body:'{"status":"sign_in_required"}'}));
  await page.evaluate(()=>{try{localStorage.removeItem('atlas-member-ok')}catch{}});await page.reload({waitUntil:'domcontentloaded'});await f.wait(3000);
  const tapMode=async m=>{const p=await page.evaluate(m=>{const b=[...document.querySelectorAll(`[data-momentum-mode="${m}"]`)].find(x=>x.getBoundingClientRect().width>0);if(!b)return null;b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return [Math.round(r.left+r.width/2),Math.round(r.top+r.height/2)]},m);if(p){await f.tap(p);await f.wait(2000)}};
  await tapMode('focus');await f.wait(2000);
  const st=await page.evaluate(()=>{const vis=e=>e&&e.getBoundingClientRect().height>0;return {card:vis(document.querySelector('.pw-lock[data-pw=focus]')),rows:[...document.querySelectorAll('#momentumBoard tr[data-momentum-stock],#momentumBoard tr.trial-group')].filter(vis).length}});
  log(`免費版焦點：鎖住說明 ${st.card}，看得到的股票／分組列 ${st.rows}`,st.card&&st.rows===0);
  await tapMode('rank');await f.wait(1500);
  const st2=await page.evaluate(()=>({card:!!document.querySelector('.pw-lock[data-pw=focus]'),rows:[...document.querySelectorAll('#momentumBoard tr[data-momentum-stock]')].filter(e=>e.getBoundingClientRect().height>0).length}));
  log(`切回排行：焦點鎖住卡片已移除 ${!st2.card}，前 20 名照常顯示 ${st2.rows} 列`,!st2.card&&st2.rows>0&&st2.rows<=20);
  await page.unroute('**/api/member');
 },
 // 焦點實測分組：符合／差一點／剔除 的標題列撐滿寬度、各列保留產業；點標題不會打開個股，按在標題上滑得動（樣本 tests/fixtures/api/daily-tiers.json）
 async 'focus-trial-groups'(page,f,log){
  await page.evaluate(()=>document.querySelector('[data-momentum-mode="focus"]')?.click());
  await page.waitForSelector('tr.trial-group',{timeout:20000}).catch(()=>{});
  const info=await page.evaluate(()=>{const hs=[...document.querySelectorAll('tr.trial-group')],wrap=document.querySelector('.momentum-table-wrap');return {n:hs.length,titles:hs.map(h=>h.querySelector('b')?.textContent),full:hs.every(h=>h.getBoundingClientRect().width>=wrap.clientWidth*0.9),sector:[...document.querySelectorAll('tr[data-momentum-stock] .momentum-sector')].filter(e=>e.offsetHeight>0).length}});
  if(!info.n)throw new Error('焦點沒有出現分組標題');
  log(`分組 ${info.n} 組（${info.titles.join('、')}），標題撐滿寬度：${info.full}`,info.full&&/^(符合|準備名單|差一點|剔除)/.test(info.titles[0]||'')&&new Set(info.titles).size===info.titles.length);
  log(`各列產業有顯示：${info.sector} 列`,info.sector>0);
  const why=await page.evaluate(()=>{let g='',miss=0,n=0;for(const tr of document.querySelectorAll('#momentumBoard tr')){if(tr.classList.contains('trial-group')){g=tr.className;continue}if(!tr.dataset.momentumStock||/trial-g-pass/.test(g))continue;n++;const nx=tr.nextElementSibling;if(!nx?.classList.contains('trial-why')||!nx.textContent.trim())miss++}const w=document.querySelector('tr.trial-why');return {n,miss,full:w?w.getBoundingClientRect().width>=document.querySelector('.momentum-table-wrap').clientWidth*.9:false}});
  log(`差一點／剔除 ${why.n} 檔，每檔下面都有自己的原因：${why.miss===0}，原因列撐滿寬度：${why.full}`,why.n>0&&why.miss===0&&why.full);
  await page.evaluate(()=>document.querySelectorAll('tr.trial-group')[1]?.scrollIntoView({block:'center'})||document.querySelector('tr.trial-group').scrollIntoView({block:'center'}));await f.wait(600);
  const sel='tr.trial-group:nth-of-type(n) td';const before=await page.evaluate(()=>typeof selectedCompany!=='undefined'?selectedCompany:null);
  const p=await page.evaluate(()=>{const hs=[...document.querySelectorAll('tr.trial-group')],h=hs[1]||hs[0];h.scrollIntoView({block:'center'});const r=h.getBoundingClientRect();return [Math.round(r.left+40),Math.round(r.top+Math.min(18,r.height/2))]});await f.wait(400);
  await f.tap(p);await f.wait(700);const after=await page.evaluate(()=>typeof selectedCompany!=='undefined'?selectedCompany:null);
  log(`點分組標題：個股${after===before?'沒被打開':'被打開了'}`,after===before);
  const y0=await page.evaluate(()=>scrollY+(document.querySelector('.momentum-table-wrap')?.scrollTop||0));await f.swipe(p,[p[0],p[1]-250],300);await f.wait(700);
  const y1=await page.evaluate(()=>scrollY+(document.querySelector('.momentum-table-wrap')?.scrollTop||0));log(`按在標題上往上滑：捲動 ${Math.round(y1-y0)}px`,y1-y0>40);
  // 排序按鈕可能同時存在隱藏的複本（版面切換用），只點看得到的那顆
  const chipAt=k=>page.evaluate(k=>{const b=[...document.querySelectorAll(`[data-trial-sort="${k}"]`)].find(x=>{const r=x.getBoundingClientRect();return r.width>0&&r.height>0});if(!b){window.__miss=JSON.stringify({heads:document.querySelectorAll('tr.trial-group').length,chips:document.querySelectorAll('[data-trial-sort]').length,rows:document.querySelectorAll('#momentumBoard tr[data-momentum-stock]').length,mode:momentumMode,ls:localStorage.getItem('atlas-focus-trial-sort'),first:document.querySelector('#momentumBoard tbody tr')?.className,hid:(()=>{let e=document.querySelector('[data-trial-sort]'),out=[];while(e){const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden'||e.hidden)out.push(e.tagName+'.'+e.className+'#'+e.id+':'+cs.display);e=e.parentElement}return out})(),hdr:(()=>{const h=document.querySelector('tr.trial-group');const r=h.getBoundingClientRect();return [r.width,r.height,h.style.cssText.slice(0,80),h.isConnected]})()});return null}b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return [Math.round(r.left+r.width/2),Math.round(r.top+r.height/2)]},k);
  // 點「每日波動」排序：同組內依波動由小到大，再點一次反過來；分組順序不變、不會打開個股
  await page.evaluate(()=>document.querySelector('tr.trial-group').scrollIntoView({block:'start'}));await f.wait(500);
  const groupsOf=()=>page.evaluate(()=>{const out=[];let g=null;for(const tr of document.querySelectorAll('#momentumBoard tr')){if(tr.classList.contains('trial-group')){g={t:tr.querySelector('b')?.textContent,s:[]};out.push(g)}else if(g&&tr.dataset.momentumStock)g.s.push(tr.dataset.momentumStock)}return out});
  if(process.env.TL_DEBUG)await page.evaluate(()=>{window.__ck=[];const t0=Date.now();for(const ev of ['pointerdown','pointerup','click'])window.addEventListener(ev,e=>__ck.push((Date.now()-t0)+' '+ev+':'+(e.target.closest?.('[data-trial-sort]')?'chip':(e.target.className||e.target.tagName)).toString().slice(0,40)+' '+Math.round(e.clientX)+','+Math.round(e.clientY)),true);const sd=setMobileDestination;setMobileDestination=function(d,...a){__ck.push((Date.now()-t0)+' DEST '+d+' '+new Error().stack.split('\n').slice(2,5).join('|').slice(0,300));return sd(d,...a)};window.__mut=[];const mo=new MutationObserver(rs=>{for(const r of rs)__mut.push((r.target.id||r.target.tagName)+' '+r.attributeName+'='+String(r.target.getAttribute(r.attributeName)).slice(0,80)+' @'+(new Error().stack.split('\n').slice(2,4).join('|')))});mo.observe(document.documentElement,{attributes:true,attributeFilter:['class','hidden','style','data-view','data-mobile-view']});mo.observe(document.body,{attributes:true,attributeFilter:['class','hidden','data-view','data-mobile-view']});const b=document.getElementById('momentumBoard');mo.observe(b,{attributes:true});let p=b.parentElement;while(p&&p!==document.body){mo.observe(p,{attributes:true,attributeFilter:['class','hidden','style']});p=p.parentElement}});
  const g0=await groupsOf(),sel0=await page.evaluate(()=>typeof selectedCompany!=='undefined'?selectedCompany:null);
  await f.tap(await chipAt('vol'));await f.wait(1200);
  const g1=await groupsOf();const vols=await page.evaluate(g=>g.map(s=>{const co=companyForSymbol(s);return focusTrialPriceStats((quoteFor(co)?.bars||[]).filter(b=>String(b.date).slice(0,10)<=dailyTiers.asOf))?.atr}),g1[0].s);
  const asc=vols.every((v,i)=>i===0||v>=vols[i-1]-1e-9),same=g1.map(g=>g.t).join()===g0.map(g=>g.t).join();
  log(`點「每日波動」：第一組 ${vols.map(v=>v?.toFixed(1)).join(' ≤ ')}，由小到大 ${asc}，分組順序不變 ${same}`,asc&&same);
  if(process.env.TL_DEBUG)await page.evaluate(()=>{window.__ev=[];for(const ev of ['pointerdown','pointerup','pointercancel','touchstart','touchend','click'])window.addEventListener(ev,e=>__ev.push(ev+':'+(e.target.dataset?.trialSort??e.target.tagName)),true)});
  await f.wait(300);const c2=await chipAt('vol');if(!c2)console.log('miss2',await page.evaluate(()=>JSON.stringify(window.__ck)),await page.evaluate(()=>JSON.stringify((window.__mut||[]).slice(-12))));await f.tap(c2);await f.wait(1200);
  if(process.env.TL_DEBUG)console.log('ev',c2,await page.evaluate(()=>__ev.join(' ')));
  const g2=await groupsOf();const vols2=await page.evaluate(g=>g.map(s=>{const co=companyForSymbol(s);return focusTrialPriceStats((quoteFor(co)?.bars||[]).filter(b=>String(b.date).slice(0,10)<=dailyTiers.asOf))?.atr}),g2[0].s);
  if(process.env.TL_DEBUG)console.log('dbg',await page.evaluate(()=>({ls:localStorage.getItem('atlas-focus-trial-sort'),chip:document.querySelector('[data-trial-sort="vol"]')?.textContent,pos:(()=>{const r=document.querySelector('[data-trial-sort="vol"]').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})(),order:[...document.querySelectorAll('#momentumBoard tr[data-momentum-stock]')].slice(0,4).map(t=>t.dataset.momentumStock)})));
  const desc=vols2.every((v,i)=>i===0||v<=vols2[i-1]+1e-9),sel1=await page.evaluate(()=>typeof selectedCompany!=='undefined'?selectedCompany:null);
  log(`再點一次：由大到小 ${desc}，個股${sel1===sel0?'沒被打開':'被打開了'}`,desc&&sel1===sel0);
  await f.wait(300);const c3=await chipAt('');if(!c3)console.log('miss',await page.evaluate(()=>window.__miss),await page.evaluate(()=>JSON.stringify((window.__mut||[]).slice(-12))));await f.tap(c3);await f.wait(1000);
  const g3=await groupsOf(),ranks=await page.evaluate(g=>g.map(x=>dailyTiers.rows[x]?.t?.rank),g3[0].s),inRank=ranks.every((r,k)=>k===0||r>=ranks[k-1]);log(`點「恢復名次排序」：組內依技術名次 ${ranks.join(' ≤ ')}：${inRank}`,inRank);
  // 切到「排行」再切回「焦點」（用手指點）：排行裡不能殘留焦點的分組列；切回焦點時表格裡只能有焦點名單的股票
  const tapMode=async m=>{const p=await page.evaluate(m=>{const b=[...document.querySelectorAll(`[data-momentum-mode="${m}"]`)].find(x=>x.getBoundingClientRect().width>0);if(!b)return null;b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return [Math.round(r.left+r.width/2),Math.round(r.top+r.height/2)]},m);if(p){await f.tap(p);await f.wait(1500)}return !!p};
  await tapMode('rank');await f.wait(1500);
  const leak=await page.evaluate(()=>({mode:momentumMode,extra:document.querySelectorAll('#momentumBoard tr.trial-group,#momentumBoard tr.trial-why').length}));
  log(`切到「${leak.mode}」：殘留焦點分組列 ${leak.extra} 列`,leak.mode!=='focus'&&leak.extra===0);
  await tapMode('focus');await f.wait(2500);
  const back=await page.evaluate(()=>{const rows=[...document.querySelectorAll('#momentumBoard tr[data-momentum-stock]')];return {mode:momentumMode,rows:rows.length,heads:document.querySelectorAll('#momentumBoard tr.trial-group').length,firstIsHead:document.querySelector('#momentumBoard tbody tr')?.classList.contains('trial-group')}});
  log(`切回焦點：${back.rows} 檔、分組 ${back.heads} 組、第一列是分組標題 ${back.firstIsHead}`,back.mode==='focus'&&back.heads>0&&back.firstIsHead);
 },
 // 個股新聞與公告：標籤、公司已澄清、公告重點；手指點公告展開完整說明、點「全部顯示」切換、按在新聞上滑得動、不左右溢出；上方「新聞」視窗打得開
 async 'news-panel'(page,f,log){
  const day=n=>new Date(Date.now()+8*3600e3-n*864e5).toISOString().slice(0,10),D=day(1),long='說明內容'.repeat(130),id=D+'171500公告本公司董事會決議買回庫藏股';
  const ann=[{id:D+'102100澄清媒體報導',date:D,time:'10:21',title:'澄清媒體報導',detail:'1.事實發生日:115/12/28 2.公司名稱:智易科技股份有限公司 5.傳播媒體名稱:經濟日報B1版 6.報導內容:法人預估2027年營收成長幅度可望遠高於近年的個位數成長。 7.發生緣由:該項報導係媒體、法人之臆測推估，本公司並未提供財務性預測，特此澄清。 8.因應措施:無 9.其他應敘明事項:無'},
   {id,date:D,time:'17:15',title:'公告本公司董事會決議買回庫藏股',more:1,detail:'x'.repeat(400)}];
  const full={['3596:'+id]:'1.董事會決議日期:115/12/28 2.買回股份目的:轉讓股份予員工 3.買回股份種類:普通股 4.買回股份總金額上限(元):1,083,471,000 5.預定買回之期間:115/12/29~116/02/26 6.預定買回之數量(股):3,000,000 7.買回區間價格(元):150.00~300.00，公司股價低於區間價格下限，將繼續買回 8.買回方式:自集中交易市場買回 13.說明:'+long+'結尾記號'};
  const n=(title,publisher,d)=>({title,publisher,source:'https://news.example/'+encodeURIComponent(title).slice(0,40),date:day(d),time:Date.now()-d*864e5});
  const news=[n('智易強攻企業級網通 2027營運添柴火 - 經濟日報','經濟日報',1),n('智易11月營收47.12億元年增8.66% - 鉅亨網','鉅亨網',6),n('智易11月營收47.12億元 年增8.66%｜新聞快訊 - 永豐金證券','永豐金證券',6),n('智易(3596) 個股概覽 | 個股 - 股市 - CMoney','CMoney',2),n('智易明年EPS預估15元 法人目標價上看250元 - 工商時報','工商時報',3)];
  await page.route('**/api/announcements?*',r=>r.fulfill({json:{status:'ok',rows:ann}}));await page.route('**/api/company-news?*',r=>r.fulfill({json:{status:'ok',rows:news,searchVersion:3,fetchedAt:new Date().toISOString()}}));await page.route('**/data/news/full/96.json',r=>r.fulfill({json:full}));
  await page.evaluate(()=>{newsPanelCache.clear();selectedCompany='3596.TW';active=(chain.find(c=>c.id==='network')||{}).id;renderPanel({userAction:true})});
  await page.waitForFunction(()=>document.querySelector('.stock-news-panel .nq-clar'),null,{timeout:20000});await f.wait(600);
  const r=await page.evaluate(()=>{const p=document.querySelector('.stock-news-panel');return {items:[...p.querySelectorAll('.news-cols>div:last-child li')].map(x=>x.innerText.replace(/\s+/g,' ')),pts:[...p.querySelectorAll('.nq-points')].map(x=>x.innerText.replace(/\s+/g,' ')).join('｜'),over:p.scrollWidth-p.clientWidth}});
  log(`整理後剩 ${r.items.length} 則：${r.items.join('／')}`,r.items.length===3&&r.items.some(x=>/添柴火.*公司已澄清/.test(x))&&r.items.some(x=>/預測/.test(x)&&/目標價/.test(x))&&r.items.some(x=>/事實/.test(x)&&/另有 1 則/.test(x)));
  log(`公告重點：${r.pts}`,/轉讓股份予員工/.test(r.pts)&&/最多約 9 億元/.test(r.pts)&&/3,000 張/.test(r.pts));
  log(`面板沒有左右溢出（${r.over}px）`,r.over<=1);
  const pre=await page.evaluate(()=>[...document.querySelectorAll('.stock-news-panel .news-list details')].map(d=>d.open));log(`公告一開始都是收起的 ${pre}`,pre.length===2&&!pre.some(Boolean));
  await f.tap(await center(page,'.stock-news-panel .news-list details summary',1));await f.wait(500);
  const open=await page.evaluate(()=>{const d=document.querySelectorAll('.stock-news-panel .news-list details')[1];return d.open&&d.innerText.includes('結尾記號')});log(`點公告標題：展開完整說明（超過 400 字的也有） ${open}`,open);
  await f.wait(2000);const still=await page.evaluate(()=>document.querySelectorAll('.stock-news-panel .news-list details')[1]?.open);log(`2 秒後仍保持展開 ${still}`,!!still);
  await f.tap(await center(page,'[data-news-all]'));await f.wait(700);const c1=await page.evaluate(()=>document.querySelectorAll('.stock-news-panel .news-cols>div:last-child li').length);
  await f.tap(await center(page,'[data-news-all]'));await f.wait(700);const c2=await page.evaluate(()=>document.querySelectorAll('.stock-news-panel .news-cols>div:last-child li').length);log(`點「全部顯示」${c1} 則、再點回到 ${c2} 則`,c1===5&&c2===3);
  const p=await center(page,'.stock-news-panel .news-cols>div:last-child li a'),pos=()=>page.evaluate(()=>document.querySelector('.stock-news-panel').getBoundingClientRect().top);const y0=await pos();await f.swipe(p,[p[0],p[1]-200],250);await f.wait(700);const y1=await pos();log(`按在新聞上往上滑：畫面移動 ${Math.round(y0-y1)}px`,y0-y1>50);
  await page.evaluate(()=>scrollTo(0,0));await f.wait(400);await f.tap(await center(page,'[data-macro-news]'));await f.wait(1200);const m=await page.evaluate(()=>({open:!!document.querySelector('.macro-news-dialog[open]'),n:document.querySelectorAll('.mn-list li').length,k:document.querySelectorAll('.mn-list .nq-tag').length}));log(`上方「新聞」：${m.n} 則、有標籤 ${m.k} 則`,m.open&&m.n>5&&m.k>0);
  await page.evaluate(()=>document.querySelector('.macro-news-dialog').close());await page.evaluate(()=>document.querySelector('.stock-news-panel').scrollIntoView({block:'start'}));await f.wait(400);
  const one=await page.evaluate(()=>[...document.querySelectorAll('.stock-news-panel .news-list details')].map(d=>d.open));log(`只有點過的那則展開 ${one}`,!one[0]&&one[1]);
  await page.evaluate(()=>{for(const d of document.querySelectorAll('.stock-news-panel .news-list details'))d.open=false});await f.wait(200);
 },
 // 首頁只載精簡資料：開站不可下載整包歷史；手指點排行榜第一檔後，融資、月營收、大戶歷史要補齊
 async 'stock-history'(page,f,log){
  await f.wait(6000);const big=await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>new URL(r.name).pathname).filter(p=>/^\/(margin-history|monthly-revenue|institutional-history|ownership-history|snapshot|market-universe)[^/]*\.json$/.test(p)));log(`開站沒有下載整包歷史：${big.join(' ')||'無'}`,!big.length);
  const pick=await page.evaluate(()=>{const r=document.querySelector('#momentumBoard tr[data-momentum-stock]');r.scrollIntoView({block:'center'});const b=r.querySelector('td:nth-child(2) button,td button,td')?.getBoundingClientRect();return {sym:r.dataset.momentumStock,xy:[Math.round(b.left+Math.min(b.width/2,60)),Math.round(b.top+b.height/2)]}});
  await f.tap(pick.xy);await f.wait(120);await f.tap(pick.xy);await f.wait(6000);
  const d=await page.evaluate(()=>{const c=analysisCompany();if(!c)return null;const own=ownership.series?.[c.symbol]||[];return {sym:c.yahoo,g:marginHistory.get(c.symbol)?.rows?.length||0,m:monthlyRevenueCache[c.symbol]?.length||0,o:own.length,fl:companyFlow(c,'foreign').length}});
  log(`點 ${pick.sym} 打開個股 ${d?.sym}：融資 ${d?.g} 日、月營收 ${d?.m} 月、大戶 ${d?.o} 週、法人 ${d?.fl} 日`,!!d&&d.sym===pick.sym&&d.g>100&&d.m>=12&&d.o>=50&&d.fl>=90);
  const t=await page.evaluate(()=>[...document.querySelectorAll('.financial-update-line')].map(x=>x.textContent).join('|'));log(`財報狀態文字：${t}`,!/待更新/.test(t)||/最新應為/.test(t));
 },
 // 錢流去哪（產業排行最上方）：金額要和每日原始檔獨立算的一樣，切換、展開、更多都能點
 async 'sector-flow'(page,f,log){
  const D='dist/client/data/days/',files=fs.readdirSync(D).filter(x=>/^\d{4}-\d\d-\d\d\.json$/.test(x)).sort();
  await f.wait(5000);await f.tap(await center(page,'[data-momentum-mode="sector"]'));await f.wait(2500);
  const web=await page.evaluate(()=>{const d=sectorFlowData();return d&&{date:d.date,rows:d.rows.map(r=>({n:r.g.name,day:r.day,week:r.week,m:r.list.map(x=>x.co.yahoo)}))}});
  if(!web){log('有法人金額資料',false);return}
  const last=files.map(x=>x.slice(0,10)).filter(x=>x<=web.date).slice(-5).map(x=>JSON.parse(fs.readFileSync(D+x+'.json')));
  const val=(d,y)=>{const x=d.flows[y.split('.')[0]],q=d.quotes[y];return Array.isArray(x)&&q?((x[0]||0)+(x[1]||0)+(x[2]||0))*q[3]/1e8:0};
  let worst=0,name='';for(const r of web.rows){const w=last.map(d=>r.m.reduce((t,y)=>t+val(d,y),0)),e=Math.max(Math.abs(w[4]-r.day),Math.abs(w.reduce((a,b)=>a+b,0)-r.week));if(e>worst){worst=e;name=r.n}}
  log(`${web.date} 共 ${web.rows.length} 個題材，和原始檔最大差 ${worst.toFixed(3)} 億（${name}）`,web.date===last.at(-1).date&&web.rows.length>50&&worst<.05);
  const view=()=>page.evaluate(()=>{const s=document.querySelector('.sector-flow'),b=s.getBoundingClientRect();return {rows:s.querySelectorAll('.sf-row').length,on:s.querySelector('.sf-modes .on')?.textContent,first:s.querySelector('.sf-l1')?.textContent,det:s.querySelectorAll('.sf-detail button').length,over:[...s.querySelectorAll('*')].filter(x=>x.getBoundingClientRect().right>b.right+1).length,wide:b.right-innerWidth,text:s.innerText}});
  const v=await view();log(`買賣各 3 個、沒有超出畫面：${v.rows} 列，第一名 ${v.first}`,v.rows===6&&!v.over&&v.wide<=1);
  await page.evaluate(()=>document.querySelector('.sector-flow').scrollIntoView({block:'start'}));await page.screenshot({path:'output/touch-lab/sector-flow-'+page.viewportSize().width+'.png'});
  await f.tap(await center(page,'[data-sf-row]'));await f.wait(700);const o=await view();log(`點題材展開個股：${o.det} 個按鈕`,o.det>=3);await page.screenshot({path:'output/touch-lab/sector-flow-open-'+page.viewportSize().width+'.png'});
  await f.tap(await center(page,'[data-sf-mode="week"]'));await f.wait(700);const w=await view();log(`切到近 5 日：${w.on}，第一名 ${w.first}`,w.on==='近 5 日'&&w.first!==v.first);
  await f.tap(await center(page,'[data-sf-more]'));await f.wait(700);const m=await view();log(`看更多：${m.rows} 列`,m.rows>6&&!m.over);
  const lead=await page.evaluate(()=>['day','week'].map(k=>[1,-1].map(s=>{const l=sectorFlowSide(sectorFlowData().rows,k,s).filter(x=>x.lead).map(x=>x.lead.co.yahoo);return l.length-new Set(l).size})).flat().reduce((a,b)=>a+b,0));log('同一檔帶動的題材只列一次',lead===0);
  const ts=await page.evaluate(()=>['day','week'].flatMap(k=>[1,-1].flatMap(g=>sectorFlowSide(sectorFlowData().rows,k,g).filter(x=>x.lead?.co.symbol==='2330').map(x=>x.r.g.name))));log(`台積電帶動時標題是本業：${ts.join('、')||'今天不是主因'}`,ts.every(x=>x==='晶圓製造'));
  // 異常買賣：用原始檔獨立算一次，名單與倍數要一樣
  const al=await page.evaluate(()=>[...sectorFlowData().alerts.values()].map(x=>({y:x.co.yahoo,v:x.v,t:x.times})).sort((a,b)=>a.y<b.y?-1:1)),uni=await page.evaluate(()=>uniqCompanies().filter(c=>c.market==='TW').map(c=>c.yahoo));
  const hist=files.map(x=>x.slice(0,10)).filter(x=>x<=web.date).slice(-21).map(x=>JSON.parse(fs.readFileSync(D+x+'.json'))),td=hist.at(-1),want=[];
  for(const y of uni){const q=td.quotes[y],v=val(td,y);if(!q||Math.abs(v)<1)continue;const u=hist.slice(0,-1).reduce((t,d)=>t+Math.abs(val(d,y)),0)/20,t=Math.abs(v)/Math.max(u,.05);if(t>=4&&Math.abs(v)*1e8/(q[4]*q[3])>=.1)want.push({y,v,t})}
  want.sort((a,b)=>a.y<b.y?-1:1);log(`異常買賣 ${al.length} 檔，和原始檔獨立算的 ${want.length} 檔一致`,al.length===want.length&&al.length>0&&al.every((x,i)=>x.y===want[i].y&&Math.abs(x.v-want[i].v)<.01&&Math.abs(x.t-want[i].t)<.02));
  if(await page.evaluate(()=>!!document.querySelector('[data-sf-alert-more]'))){await f.tap(await center(page,'[data-sf-alert-more]'));await f.wait(600);const q=await page.evaluate(()=>document.querySelectorAll('.sf-alert').length);log(`看全部異常：${q} 檔`,q===al.length);await f.tap(await center(page,'[data-sf-alert-more]'));await f.wait(500)}
  await page.evaluate(()=>document.querySelector('.sf-alerts').scrollIntoView({block:'start'}));await f.wait(300);await page.screenshot({path:'output/touch-lab/flow-alert-'+page.viewportSize().width+'.png'});log('異常清單沒有超出畫面',!(await view()).over);
  const tag=await page.evaluate(y=>{const co=uniqCompanies().find(c=>c.yahoo===y);return stockFlowAlertTag(co).replace(/<[^>]+>/g,'')+'|'+stockFlowAlertTag({yahoo:'x'})},al[0]?.y);log(`排行榜標籤：${tag}`,/法人異常大[買賣] [\d.]+ 倍(以上)?\|$/.test(tag));
  await f.tap(await center(page,'[data-sf-row]'));await f.wait(600);await f.tap(await center(page,'.sf-go'));await f.wait(1500);const go=await page.evaluate(()=>active);log(`「看這個產業」打開 ${go}`,!!go);
 },
 // 連點兩下打開個股：慢一點、頁面忙、名單剛好重畫、點在評分格子，都要成功；點一下、滑動、點星號不能誤開
 async 'double-open'(page,f,log){
  await f.wait(5000);
  const spot=(i,kind)=>page.evaluate(([i,kind])=>{const r=[...document.querySelectorAll('#momentumBoard tr[data-momentum-stock]')][i];r.scrollIntoView({block:'center'});const wrap=r.closest('.momentum-table-wrap'),sd=r.querySelector('[data-score-detail]');wrap.scrollLeft=0;if(kind==='score')wrap.scrollLeft=sd.getBoundingClientRect().left-innerWidth*.65;const el=kind==='score'?sd:kind==='star'?r.querySelector('[data-watch-toggle]'):(r.querySelector('.momentum-stock-link')||r.querySelector('td:nth-child(2)'));const b=el.getBoundingClientRect();return {sym:r.dataset.momentumStock,xy:[Math.round(b.left+Math.min(b.width/2,50)),Math.round(b.top+b.height/2)]}},[i,kind]);
  const back=async()=>{await page.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());selectedCompany=null;setMobileDestination('ranking');renderPanel({userAction:true})});await f.wait(900)};
  const opened=()=>page.evaluate(()=>({sym:selectedCompany,dlg:document.querySelectorAll('dialog[open]').length}));
  await back();
  for(const [name,i,kind,gap,extra] of [['快',0,'name',90],['正常',1,'name',200],['慢一點',2,'name',300],['點在評分上',1,'score',200],['名單同時重畫',2,'name',200,'redraw'],['頁面忙',0,'name',200,'busy']]){
   const s=await spot(i,kind);await f.wait(500);const s2=await spot(i,kind);if(extra)await page.evaluate(x=>{addEventListener('pointerup',()=>setTimeout(()=>{if(x==='redraw')for(const r of document.querySelectorAll('#momentumBoard tr[data-momentum-stock]'))r.replaceWith(r.cloneNode(true));else{const t=performance.now();while(performance.now()-t<900);}},x==='redraw'?120:10),{once:true})},extra);
   await f.doubleTap(s2.xy,gap);await f.wait(1800);const o=await opened();log(`連點兩下（${name}）：${s2.sym} → ${o.sym||'沒打開'}`,o.sym===s2.sym&&!o.dlg);await back()}
  const sc=await spot(1,'score');await f.wait(400);await f.tap(sc.xy);await f.wait(1200);const o0=await opened();log(`評分格點一下仍開明細：${o0.dlg} 個視窗`,o0.dlg===1&&!o0.sym);await back();
  const a=await spot(1,'name');await f.wait(400);await f.tap(a.xy);await f.wait(1500);const o1=await opened();log(`點一下不會打開個股：${o1.sym||'沒打開'}`,!o1.sym);await back();
  const b=await spot(1,'name');await f.wait(400);await f.tap(b.xy);await f.wait(900);await back();const c=await spot(1,'name');await f.tap(c.xy);await f.wait(1300);const o2=await opened();log(`隔很久的兩下不算連點：${o2.sym||'沒打開'}`,!o2.sym);await back();
  const st=await spot(2,'star');await f.wait(400);await f.tap(st.xy);await f.wait(150);await f.tap(st.xy);await f.wait(1300);const o3=await opened();log(`連點星號不會打開個股：${o3.sym||'沒打開'}`,!o3.sym);
 },
 // 排行榜上下滑動：不跳動、不卡住
 async 'ranking-scroll'(page,f,log){
  const box=await page.evaluate(()=>{const w=document.querySelector('.momentum-table-wrap')||document.scrollingElement;const r=(w.getBoundingClientRect?w.getBoundingClientRect():{left:0,top:0,width:innerWidth,height:innerHeight});return [r.left+Math.min(r.width,innerWidth)/2,Math.min(innerHeight-80,r.top+r.height/2)]});
  const y0=await page.evaluate(()=>scrollY+(document.querySelector('.momentum-table-wrap')?.scrollTop||0));
  await f.swipe(box,[box[0],box[1]-300],300);await f.wait(800);
  const y1=await page.evaluate(()=>scrollY+(document.querySelector('.momentum-table-wrap')?.scrollTop||0));
  log(`向上滑 300px：畫面捲動 ${Math.round(y1-y0)}px`,y1-y0>50);
 }
};

const want=process.argv.slice(2).filter(a=>!a.startsWith('--')),only=process.argv.find(a=>a.startsWith('--device='))?.slice(9);
const browser=await chromium.launch({executablePath:fs.existsSync('/usr/bin/google-chrome')?'/usr/bin/google-chrome':undefined,args:['--no-sandbox']});
let fails=0;const lines=[];
for(const [dname,dev] of Object.entries(DEVICES)){if(only&&only!==dname)continue;
 for(const [sname,run] of Object.entries(SCENARIOS)){if(want.length&&!want.includes(sname))continue;
  const ctx=await browser.newContext({...dev,recordVideo:{dir:OUT,size:dev.viewport},locale:'zh-TW',timezoneId:'Asia/Taipei'});
  const page=await ctx.newPage();await mockApi(page);const errs=[];page.on('pageerror',e=>errs.push(e.message));
  await page.goto(BASE,{waitUntil:'domcontentloaded'});await page.waitForTimeout(2500);
  const cdp=await ctx.newCDPSession(page),f=fingers(cdp);
  const log=(msg,ok)=>{lines.push(`${ok?'✅':'❌'} [${dname}] ${sname}：${msg}`);if(!ok)fails++};
  try{await run(page,f,log)}catch(e){log('執行失敗：'+e.message,false)}
  await page.screenshot({path:path.join(OUT,`${dname}-${sname}.png`)});
  const v=page.video();await ctx.close();if(v){try{fs.renameSync(await v.path(),path.join(OUT,`${dname}-${sname}.webm`))}catch{}}
  if(errs.length)lines.push(`   （網頁錯誤 ${errs.length} 個，第一個：${errs[0].slice(0,120)}）`);
 }}
await browser.close();server.close();
console.log(lines.join('\n'));console.log(fails?`\n❌ ${fails} 項沒通過`:'\n✅ 全部通過');process.exit(fails?1:0);
