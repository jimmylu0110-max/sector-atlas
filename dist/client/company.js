const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const otc=new Set(['6488','3081','4979','3324','3093','3131','3680','6274','3529','5347','3163','3363','3260','8299']);
const importedStocks=new Map();
const officialStockIdentity=new Map((typeof fullMarketDirectory!=='undefined'?fullMarketDirectory:[]).map(row=>[row.symbol,row]));
const officialIndustryNames={'01':'水泥','02':'食品','03':'塑膠','04':'紡織','05':'電機機械','06':'電器電纜','08':'玻璃陶瓷','09':'造紙','10':'鋼鐵','11':'橡膠','12':'汽車','14':'建材營造','15':'航運','16':'觀光餐旅','17':'金融保險','18':'貿易百貨','20':'其他','21':'化學','22':'生技醫療','23':'油電燃氣','24':'半導體','25':'電腦及週邊設備','26':'光電','27':'通信網路','28':'電子零組件','29':'電子通路','30':'資訊服務','31':'其他電子','32':'文化創意','33':'農業科技','34':'電子商務','35':'綠能環保','36':'數位雲端','37':'運動休閒','38':'居家生活'};
function registerImportedStock(row,persist=true){
 if(!row||!/^\d{4}$/.test(row.symbol)||!['TWSE','TPEx'].includes(row.exchange)||typeof row.name!=='string'||!row.name.trim()||row.name.length>40||/[<>|"'`]/.test(row.name))return null;
 const yahoo=row.symbol+(row.exchange==='TPEx'?'.TWO':'.TW'),existing=chain.filter(g=>!g.external).flatMap(parseCompanies).find(c=>c.symbol===row.symbol);if(existing)return existing;
 const industry=/^\d{2}$/.test(row.industry||'')?row.industry:'00',id='official-'+industry,name=officialIndustryNames[industry]||'產業 '+industry;
 let group=chain.find(g=>g.id===id);if(!group){group={id,name:name+'（官方分類）',external:true,row:5,col:0,products:'上市櫃公司',role:'依交易所官方產業分類收錄；細部產品與上下游位置仍需公司資料確認。',demand:'',moat:'',metrics:'',risk:'',companies:''};chain.push(group)}
 const co={symbol:row.symbol,name:row.name.trim(),exchange:row.exchange,industry,market:'TW',yahoo,groupId:id,groupName:group.name,source:row.exchange==='TPEx'?'https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap03_O':'https://openapi.twse.com.tw/v1/opendata/t187ap03_L',sourceDate:String(row.sourceDate||'')};
 importedStocks.set(yahoo,co);group.companies=[...importedStocks.values()].filter(c=>c.groupId===id).map(c=>c.symbol+' '+c.name).join('|');
 if(persist)try{localStorage.setItem('atlas-imported-stocks-v1',JSON.stringify([...importedStocks.values()]))}catch{}
 return co;
}
function listedMarket(symbol){return /\.(KS|KQ)$/.test(symbol)?'KR':/\.T$/.test(symbol)?'JP':/\.PA$/.test(symbol)?'FR':/^\d{4}$/.test(symbol)?'TW':'US'}
function marketLabel(co){return {TW:'台股',US:'美股',KR:'韓股',JP:'日股',FR:'法股'}[co.market]||'海外股票'}
function marketTimeZone(co){return {TW:'Asia/Taipei',US:'America/New_York',KR:'Asia/Seoul',JP:'Asia/Tokyo',FR:'Europe/Paris'}[co.market]||'UTC'}
function isListedSymbol(symbol){return /^\d{4}$|^[A-Z][A-Z0-9-]*$|^\d{6}\.(KS|KQ)$|^\d{4}\.T$|^[A-Z0-9]+\.PA$/.test(symbol)}
function parseCompanies(group){
  if(group?.external)return [...importedStocks.values()].filter(c=>c.groupId===group.id);
  return (group?.companies||'').split('|').filter(Boolean).map(raw=>{
    const [symbol,...parts]=raw.split(' '),identity=officialStockIdentity.get(symbol),name=identity?.name||parts.join(' '),market=listedMarket(symbol);
    return {symbol,name,market,exchange:identity?.exchange,yahoo:identity?.yahoo||(market==='TW'?`${symbol}.${otc.has(symbol)?'TWO':'TW'}`:symbol),groupId:group.id,groupName:group.name};
  }).filter(co=>isListedSymbol(co.symbol));
}
if(typeof fullMarketDirectory!=='undefined')for(const row of fullMarketDirectory)registerImportedStock(row,false);
// Verified official TPEx directory entries are part of the persistent source universe.
for(const row of [{symbol:'2221',name:'大甲',exchange:'TPEx',industry:'20',sourceDate:'2026-10-04'},{symbol:'5013',name:'強新',exchange:'TPEx',industry:'10',sourceDate:'2026-10-04'}])registerImportedStock(row,false);
try{const saved=JSON.parse(localStorage.getItem('atlas-imported-stocks-v1')||'[]');if(Array.isArray(saved))for(const row of saved)registerImportedStock(row,false)}catch{}
const companies=()=>chain.flatMap(parseCompanies);
// Set once by the verified product taxonomy; quote refresh never changes home sector.
var primaryIndustryForSymbol=new Map();
// Keep one stable home sector; a sector-local click retains its explicit context.
let companyDirectoryCache=null;
const uniqCompanies=()=>{
 if(companyDirectoryFresh())return companyDirectoryCache.rows;
 const rows=new Map();for(const co of companies()){const old=rows.get(co.yahoo),preferred=primaryIndustryForSymbol.get(co.symbol);if(!old||co.groupId===preferred||(old.groupId!==preferred&&old.groupId.startsWith('official-')&&!co.groupId.startsWith('official-')))rows.set(co.yahoo,co)}
 const result=[...rows.values()];companyDirectoryCache={groups:chain.flatMap(g=>[g.id,g.name,g.external,g.companies]),imported:importedStocks.size,homes:[...primaryIndustryForSymbol].flat(),rows:result,by:new Map(result.map(c=>[c.yahoo,c]))};return result;
};
// 分類有沒有變：逐項比對，不建立新字串（這個檢查一次開站會跑上萬次）。
function companyDirectoryFresh(){
 const c=companyDirectoryCache;if(!c||c.imported!==importedStocks.size||c.groups.length!==chain.length*4||c.homes.length!==primaryIndustryForSymbol.size*2)return false;
 let i=0;for(const g of chain)if(c.groups[i++]!==g.id||c.groups[i++]!==g.name||c.groups[i++]!==g.external||c.groups[i++]!==g.companies)return false;
 i=0;for(const [k,v] of primaryIndustryForSymbol)if(c.homes[i++]!==k||c.homes[i++]!==v)return false;
 return true;
}
function uniqCompanyBySymbol(yahoo){if(!yahoo)return undefined;uniqCompanies();return companyDirectoryCache.by.get(yahoo)}
function companyForSymbol(symbol,groupId=null){const group=groupId&&chain.find(c=>c.id===groupId),local=group&&parseCompanies(group).find(c=>c.yahoo===symbol);return local||uniqCompanyBySymbol(symbol)||null}

const num=v=>Number.isFinite(+v)?+v:null;
const signed=(v,d=1)=>v==null?'—':`${v>=0?'+':''}${v.toFixed(d)}%`;
const money=(v,currency='USD')=>v==null?'—':new Intl.NumberFormat('zh-TW',{style:'currency',currency:currency==='TWD'?'TWD':'USD',maximumFractionDigits:v>100?1:2}).format(v);
const mean=a=>{const x=a.filter(Number.isFinite);return x.length?x.reduce((s,v)=>s+v,0)/x.length:null};
function sparkline(values,color='#78e7c5'){
  const a=(values||[]).filter(Number.isFinite);if(a.length<2)return '<div class="nochart">暫無走勢</div>';
  const w=430,h=150,lo=Math.min(...a),hi=Math.max(...a),span=hi-lo||1;
  const d=a.map((v,i)=>`${i?'L':'M'}${(i/(a.length-1)*w).toFixed(1)},${(h-(v-lo)/span*(h-16)-8).toFixed(1)}`).join(' ');
  return `<svg class="sparkline" viewBox="0 0 ${w} ${h}" role="img" aria-label="近期股價走勢"><path d="${d}" fill="none" stroke="${color}" stroke-width="3" vector-effect="non-scaling-stroke"/><line x1="0" y1="${h-1}" x2="${w}" y2="${h-1}" stroke="#29404e"/></svg>`;
}
