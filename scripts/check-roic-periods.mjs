import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const source=fs.readFileSync('dist/client/atlas.js','utf8'),c=vm.createContext({finite:Number.isFinite,fundamentals:{TEST:{quarterly:{}}}});vm.runInContext(source.slice(source.indexOf('function quarterId('),source.indexOf('function financialMetricGrid(')),c);
const dates=['2025-08-28','2025-11-27','2026-02-26','2026-05-28','2026-09-03'],q=c.fundamentals.TEST.quarterly;
for(const [key,value]of Object.entries({OperatingIncome:50,TaxProvision:10,PretaxIncome:50,StockholdersEquity:600,TotalDebt:200,CashAndCashEquivalents:100}))q[key]=dates.map(date=>({date,value,currency:'USD'}));
assert.equal(c.financeSeries({yahoo:'TEST'},'roic').at(-1).value,160/700*100,'53-week fiscal years retain consecutive quarters');
for(const key of ['OperatingIncome','TaxProvision','PretaxIncome'])for(const row of q[key])row.value*=-1;
assert.equal(c.financeSeries({yahoo:'TEST'},'roic').at(-1).value,-160/700*100,'reported losses and tax benefits remain negative');
q.TotalDebt[0].currency='TWD';assert.equal(c.financeSeries({yahoo:'TEST'},'roic').length,0,'currency mismatch rejected');q.TotalDebt[0].currency='USD';q.OperatingIncome.splice(2,1);assert.equal(c.financeSeries({yahoo:'TEST'},'roic').length,0,'missing quarter rejected');console.log('ROIC fiscal-year, negative result, currency and missing-period checks passed');
