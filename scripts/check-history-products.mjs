import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const dates=['2024-03-31','2024-06-30','2024-09-30','2024-12-31','2025-03-31','2025-06-30','2025-09-30','2025-12-31'];
const row=(date,type,value)=>({stock_id:'2330',date,type,value});
const context=vm.createContext({Response,Request,URL,Date,AbortSignal,console,caches:{default:null},fetch:async url=>{
 if(url.includes('mopsov'))return new Response("主要經營業務</th><td class='lColor'>晶圓製造<BR>與測試服務</td>");
 if(url.includes('timeseries'))return Response.json({timeseries:{result:[]}});
 if(url.includes('TaiwanStockFinancialStatements'))return Response.json({status:200,data:dates.flatMap((d,i)=>[row(d,'Revenue',100+i),row(d,'EPS',5)])});
 if(url.includes('TaiwanStockBalanceSheet'))return Response.json({status:200,data:dates.map(d=>row(d,'CashAndCashEquivalents',200))});
 return Response.json({status:200,data:dates.map((d,i)=>row(d,'CashFlowsFromOperatingActivities',10*(i%4+1)))});
}});
vm.runInContext(fs.readFileSync('dist/server/index.js','utf8').split('export default')[0],context);
const result=await vm.runInContext("fundamentalsResponse(new Request('https://example.com/api/fundamentals?symbol=2330.TW')).then(r=>r.json())",context);
assert.equal(result.quarterly.TotalRevenue.length,8);
assert.equal(result.historyCoverage.TotalRevenue.completeTwoYears,true);
assert.equal(result.quarterly.DilutedEPS.length,0,'Basic EPS must never substitute diluted EPS');
assert.ok(result.quarterly.OperatingCashFlow.every(r=>r.value===10),'YTD cash flow converted to individual quarters');
assert.equal(result.quarterly.CashAndCashEquivalents.length,8);
assert.equal(result.refreshAfterSeconds,300);
assert.equal(result.latestReportDate,'2025-12-31');
// A complete eight-quarter Yahoo response must still ingest a newer FinMind quarter.
const originalFetch=context.fetch;
context.fetch=async url=>{
 if(url.includes('timeseries'))return Response.json({timeseries:{result:['TotalRevenue','GrossProfit','OperatingIncome','NetIncome','CapitalExpenditure','CashAndCashEquivalents'].map(field=>({['quarterly'+field]:dates.map(date=>({asOfDate:date,reportedValue:{raw:100},currencyCode:'TWD'}))}))}});
 if(url.includes('TaiwanStockFinancialStatements'))return Response.json({status:200,data:[row('2026-03-31','Revenue',150)]});
 return originalFetch(url);
};
const freshResponse=await vm.runInContext("fundamentalsResponse(new Request('https://example.com/api/fundamentals?symbol=2330.TW'))",context);
assert.equal(freshResponse.headers.get('cache-control'),'public,max-age=60');
const fresh=await freshResponse.json();
assert.equal(fresh.quarterly.TotalRevenue.at(-1).date,'2026-03-31');
assert.equal(fresh.latestReportDate,'2026-03-31');
const business=await vm.runInContext("companyBusinessResponse(new Request('https://example.com/api/company-business?symbol=2330')).then(r=>r.json())",context);
assert.equal(business.business,'晶圓製造與測試服務');
console.log('History supplementation, quarterly cash flow, EPS distinction, and product parsing verified');
