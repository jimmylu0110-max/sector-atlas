import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const context=vm.createContext({document:{addEventListener(){}},esc:String,chain:[],companyPosition:()=>''});
vm.runInContext(fs.readFileSync('dist/client/product-research.js','utf8'),context);
const records=vm.runInContext('productDisclosure',context);
for(const [symbol,d] of Object.entries(records)){
 assert.ok(Math.abs(d.mix.reduce((sum,row)=>sum+row[1],0)-100)<.1,symbol+' percentages sum to 100');
 for(const row of d.mix)assert.ok(d.products[row[2]],symbol+' slice opens an existing detail');
 assert.ok(d.source.startsWith('https://'));
 const html=context.companyProductReport({symbol});
 assert.ok(html.indexOf('product-quarter')<html.indexOf('product-mix'),'Quarter summary precedes pie');
 assert.ok(html.includes(d.mixPeriod||d.period),'Pie retains its disclosed period');
}
assert.equal(records['8046'].mixPeriod,'2026 上半年');
assert.equal(records['3189'].mix[2][0],'隱形眼鏡');
assert.equal(records['2330'].products[records['2330'].mix[0][2]].name,'HPC 高效能運算');
assert.ok(fs.existsSync('dist/client/product-assets/nanya-8046.png'));
console.log('Six issuer disclosures: mix totals, detail mappings, quarter-first layout and reporting periods passed.');
