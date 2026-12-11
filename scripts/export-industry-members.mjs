// 從正式網站匯出「產業板塊 → 台股成員」對照（分類邏輯都在網頁程式裡，用無頭瀏覽器直接讀，確保跟網站一致）
import fs from 'node:fs';
import { chromium } from 'playwright-core';
const url=process.env.SITE_URL||'https://sector-atlas.jimmylu0110.workers.dev/';
const exe=process.env.CHROME_PATH||'/usr/bin/google-chrome';
const browser=await chromium.launch({executablePath:exe,args:['--no-sandbox']});
const page=await browser.newPage();
await page.goto(url,{waitUntil:'domcontentloaded',timeout:90000});
await page.waitForFunction(()=>typeof chain!=='undefined'&&typeof industryFamilies!=='undefined'&&typeof officialStockIdentity!=='undefined'&&officialStockIdentity.size>1500,null,{timeout:90000});
await page.waitForTimeout(8000);
const out=await page.evaluate(()=>{
 const fams=new Map();for(const f of industryFamilies)for(const id of f[2]){if(!fams.has(id))fams.set(id,[]);fams.get(id).push(f[0])}
 if(typeof dcMapIds!=='undefined')for(const id of dcMapIds){if(!fams.has(id))fams.set(id,[]);if(!fams.get(id).includes('ai'))fams.get(id).push('ai')}
 const groups=[];for(const [id,families] of fams){const g=chain.find(x=>x.id===id);if(!g||g.mergedInto)continue;
  const members=[...new Set(parseCompanies(g).filter(c=>c.market==='TW'&&!c.newsTheme&&officialStockIdentity.has(c.symbol)).map(c=>c.symbol))];
  if(members.length>=2)groups.push({id,name:g.name,families,members})}
 return {exportedAt:new Date().toISOString(),families:industryFamilies.map(f=>[f[0],f[1]]),groups};
});
await browser.close();
if(out.groups.length<50)throw Error('too few groups '+out.groups.length);
fs.writeFileSync('dist/client/data/industry-members.json',JSON.stringify(out));
console.log('groups',out.groups.length);
