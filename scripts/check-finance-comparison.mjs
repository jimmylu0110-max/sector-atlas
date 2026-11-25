import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const ctx=vm.createContext({document:{addEventListener(){},querySelector:()=>null},selectedCompany:null,esc:String,finite:Number.isFinite,decimal:(n,d)=>Number.isFinite(n)?n.toFixed(d):'—',quality:()=>45,chipScore:()=>100,technical:()=>90,companyProductReport:()=>''});
vm.runInContext(fs.readFileSync('dist/client/company-report.js','utf8'),ctx);
let score=ctx.companyReportScores({yahoo:'3189.TW'});assert.equal(score.total,null);assert.equal(score.coverage,90);assert.equal(score.subtotal,66);
vm.runInContext("companyNewsCache.set('3189.TW',{status:'ok',rows:[{title:'景碩上修獲利展望',date:'2026-10-02',source:'https://example.com/news',publisher:'測試媒體'}]})",ctx);
score=ctx.companyReportScores({yahoo:'3189.TW'});assert.equal(score.total,72);assert.equal(score.coverage,100);
const facts=[{category:'basic',good:true,head:'營收',body:'年增30%',critical:true,date:'2026-06-30'},{category:'basic',good:true,head:'毛利',body:'毛利26%',date:'2026-06-30'},{category:'basic',good:false,head:'估值',body:'182倍',date:'2026-06-30'}],html=ctx.groupedCompanyFactors(facts);
assert.equal((html.match(/data-factor-category="basic"/g)||[]).length,2);assert.equal((html.match(/factor-major/g)||[]).length,1,'Only important facts get a red dot');assert.ok(!ctx.classifyCompanyNews({title:'公司否認砍單消息'}));
const server=fs.readFileSync('dist/server/index.js','utf8'),sc=vm.createContext({});vm.runInContext(server.slice(server.indexOf('function rssText'),server.indexOf('async function companyNewsResponse')),sc);
const xml='<rss><item><title><![CDATA[景碩上修獲利 &amp; 展望]]></title><link>https://example.com/a</link><pubDate>Fri, 02 Oct 2026 08:00:00 GMT</pubDate><source url="https://example.com">媒體</source></item><item><title>別家公司消息</title><link>https://example.com/b</link><pubDate>Fri, 02 Oct 2026 08:00:00 GMT</pubDate></item></rss>';
const rows=sc.parseCompanyNews(xml,'景碩',Date.parse('2026-10-03'));assert.equal(rows.length,1);assert.equal(rows[0].publisher,'媒體');assert.equal(rows[0].title,'景碩上修獲利 & 展望');assert.equal(sc.parseCompanyNews(xml,'景碩',Date.parse('2026-12-03')).length,0);

console.log('40/30/20/10 weights, honest missing coverage, category consolidation, selective red dots and dated/source-backed RSS parsing passed.');

const handlers={},dragCtx=vm.createContext({selectedCompany:null,analysisDrag:null,analysisPending:false,analysisClickUntil:0,document:{addEventListener:(type,fn)=>handlers[type]=fn,elementFromPoint:()=>({closest:()=>({dataset:{analysisZone:'overlay'},classList:{add(){}}})}),querySelectorAll:()=>[],createElement:()=>({style:{},remove(){}}),body:{append(){}}},window:{addEventListener(){}},chooseAnalysisOverlay:id=>dragCtx.chosen=id,analysisDragLabel:()=>"營收"});
const dragSource=fs.readFileSync('dist/client/analysis-workspace.js','utf8');vm.runInContext(dragSource.slice(dragSource.indexOf('function analysisDropAt')),dragCtx);
const handle={dataset:{analysisDrag:'finance:revenue'},matches:()=>true,closest:()=>({}),setPointerCapture(){},hasPointerCapture:()=>false},target={closest:s=>s==='[data-analysis-drag]'?handle:s.includes('button')?{}:null};
const event={pointerType:'mouse',button:0,pointerId:1,clientX:10,clientY:10,target,preventDefault(){},stopImmediatePropagation(){}};
handlers.pointerdown(event);assert.ok(dragCtx.analysisDrag,'Expanded whole financial card starts a drag');handlers.pointermove({...event,clientX:40});handlers.pointerup({...event,clientX:40});assert.equal(dragCtx.chosen,'finance:revenue','Drop on stock plot adds financial overlay');assert.equal(dragCtx.analysisDrag,null);
console.log('Expanded card drag reaches chart overlay target and cleans pointer state.');
