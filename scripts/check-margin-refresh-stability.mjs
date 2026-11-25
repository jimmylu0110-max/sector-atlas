import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const src=fs.readFileSync('dist/client/technical-workspace.js','utf8');let paints=0,hover=false,timer;
const c=vm.createContext({marginHistory:new Map(),localStorage:{setItem(){}},analysisCompany:()=>({symbol:'2330'}),document:{querySelector:s=>s.includes('inspection-active')?hover:null},setTimeout:fn=>{timer=fn;return 1},clearTimeout(){},refreshAnalysisWorkspace(){paints++}});
vm.runInContext(src.slice(src.indexOf('function mergeMarginRows'),src.indexOf('try{for(let i=0;i<localStorage.length')),c);
const batch=value=>({rows:{2330:[{date:'2026-11-06',value}]}});
c.applyMarginBatch(batch(25));c.flushMarginPaint();assert.equal(paints,1);
c.applyMarginBatch(batch(25));c.flushMarginPaint();assert.equal(paints,1,'Unchanged polling does not redraw');
c.applyMarginBatch(batch(10),true);assert.equal(c.marginHistory.get('2330').rows[0].value,25,'Old seed cannot overwrite live data');
hover=true;c.applyMarginBatch(batch(30));c.flushMarginPaint();assert.equal(paints,1,'Inspection keeps DOM stable while fresh data is stored');hover=false;c.flushMarginPaint();assert.equal(paints,2);
let now=1e9,fetches=0,fail=true;class Clock extends Date{static now(){return now}}
Object.assign(c,{Date:Clock,AbortSignal,fetch:async()=>{fetches++;if(fail)throw Error('offline');return {ok:true,json:async()=>({rows:[{date:'2026-11-05',value:20}],status:'ok'})}}});
vm.runInContext(src.slice(src.indexOf('function loadMarginHistory'),src.indexOf('setInterval(',src.indexOf('function loadMarginHistory'))),c);
const co={symbol:'2330',market:'TW'},flush=()=>new Promise(r=>setImmediate(r));c.loadMarginHistory(co);await flush();assert.equal(fetches,1);assert.equal(c.marginHistory.get('2330').rows[0].value,30);now+=30001;fail=false;c.loadMarginHistory(co);await flush();assert.equal(fetches,2,'Failure retries after 30 seconds even with preserved old data');assert.equal(c.marginHistory.get('2330').rows.at(-1).value,30);
console.log('Passed: unchanged polls, seed precedence, inspection deferral, retained history and 30-second failure retries.');
