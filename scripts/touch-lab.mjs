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
  async tap([x,y]){await send('touchStart',[[x,y]]);await wait(60);await send('touchEnd',[])},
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
 // 焦點實測分組：符合／差一點／剔除 的標題列撐滿寬度、各列保留產業；點標題不會打開個股，按在標題上滑得動（樣本 tests/fixtures/api/daily-tiers.json）
 async 'focus-trial-groups'(page,f,log){
  await page.evaluate(()=>document.querySelector('[data-momentum-mode="focus"]')?.click());
  await page.waitForSelector('tr.trial-group',{timeout:20000}).catch(()=>{});
  const info=await page.evaluate(()=>{const hs=[...document.querySelectorAll('tr.trial-group')],wrap=document.querySelector('.momentum-table-wrap');return {n:hs.length,titles:hs.map(h=>h.querySelector('b')?.textContent),full:hs.every(h=>h.getBoundingClientRect().width>=wrap.clientWidth*0.9),sector:[...document.querySelectorAll('tr[data-momentum-stock] .momentum-sector')].filter(e=>e.offsetHeight>0).length}});
  if(!info.n)throw new Error('焦點沒有出現分組標題');
  log(`分組 ${info.n} 組（${info.titles.join('、')}），標題撐滿寬度：${info.full}`,info.full&&info.titles[0]?.startsWith('符合')!==undefined);
  log(`各列產業有顯示：${info.sector} 列`,info.sector>0);
  await page.evaluate(()=>document.querySelectorAll('tr.trial-group')[1]?.scrollIntoView({block:'center'})||document.querySelector('tr.trial-group').scrollIntoView({block:'center'}));await f.wait(600);
  const sel='tr.trial-group:nth-of-type(n) td';const before=await page.evaluate(()=>typeof selectedCompany!=='undefined'?selectedCompany:null);
  const p=await page.evaluate(()=>{const h=[...document.querySelectorAll('tr.trial-group')].find(x=>{const r=x.getBoundingClientRect();return r.top>60&&r.bottom<innerHeight-80});const r=h.getBoundingClientRect();return [Math.round(r.left+40),Math.round(r.top+r.height/2)]});
  await f.tap(p);await f.wait(700);const after=await page.evaluate(()=>typeof selectedCompany!=='undefined'?selectedCompany:null);
  log(`點分組標題：個股${after===before?'沒被打開':'被打開了'}`,after===before);
  const y0=await page.evaluate(()=>scrollY+(document.querySelector('.momentum-table-wrap')?.scrollTop||0));await f.swipe(p,[p[0],p[1]-250],300);await f.wait(700);
  const y1=await page.evaluate(()=>scrollY+(document.querySelector('.momentum-table-wrap')?.scrollTop||0));log(`按在標題上往上滑：捲動 ${Math.round(y1-y0)}px`,y1-y0>40);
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
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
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
