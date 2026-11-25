import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const source=fs.readFileSync('dist/client/account-sync.js','utf8');
async function scenario(preferences,{owner='A',accountId='A',initial=['2330.TW'],pending,status=200}={}){
 const saved=new Map([['atlas-local-account-owner',owner]]);if(pending)saved.set('atlas-pending-preferences-v1',JSON.stringify({owner,entries:pending}));
 const symbols=new Set(initial),c=vm.createContext({localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},watchlistSymbols:symbols,saveWatchlist(){},setThemeLevel(){},rankingTwoRows:false,applyRankingLayout(){},renderMomentumBoard(){},selectedCompany:null,document:{hidden:false,documentElement:{dataset:{}},createElement:()=>({}),querySelector:()=>null,addEventListener(){}},window:{addEventListener(){}},setTimeout(){},setInterval(){},fetch:async()=>({ok:status===200,status,json:async()=>({preferences:{initialized:true,...preferences},accountId})})});
 vm.runInContext(source,c);await c.syncAccountPreferences();return {symbols,saved,c};
}
let r=await scenario({});assert.ok(r.symbols.has('2330.TW'),'Missing cloud key must preserve local stock');assert.equal(JSON.parse(r.saved.get('atlas-pending-preferences-v1')).entries[0][1],true);
r=await scenario({'watch:2330.TW':false});assert.equal(r.symbols.size,0,'Explicit deletion remains respected');assert.deepEqual(JSON.parse(r.saved.get('atlas-watchlist-last-sync-backup')).symbols,['2330.TW']);
r=await scenario({'watch:2330.TW':true},{initial:[],pending:[['watch:2330.TW',false]]});assert.equal(r.symbols.size,0,'Unsent deletion survives reload');
r=await scenario({},{accountId:'B'});assert.equal(r.symbols.size,0,'Different accounts must not inherit old watchlist');
r=await scenario({},{pending:[['watch:2330.TW',true]],status:401});assert.equal(JSON.parse(r.saved.get('atlas-pending-preferences-v1')).entries.length,1,'Temporary auth failure keeps unsent edits');
console.log('PASS: local-only preservation, explicit delete, reload, account isolation, temporary sign-out');
