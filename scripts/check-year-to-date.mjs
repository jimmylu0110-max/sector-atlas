import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const src=fs.readFileSync('dist/client/research.js','utf8'),c=vm.createContext({Intl,Date,Object});vm.runInContext(src.slice(src.indexOf('function yearToDateRange('),src.indexOf('function showYearToDate(')),c);
const bars=['2025-12-31','2026-01-02','2026-10-13','2027-01-04'].map(date=>({date}));
assert.deepEqual({...c.yearToDateRange(bars,new Date('2026-10-13T09:00:00Z'))},{start:1,count:2,cursor:1});
assert.equal(c.yearToDateRange([{date:'2025-12-31'}],new Date('2026-10-13')),null);
assert.equal(c.yearToDateRange([{date:'2026-01-01'}],new Date('2025-12-31T16:00:00Z')).count,1);
assert.equal(c.yearToDateRange([{date:'2026-04-10'}],new Date('2026-10-13')).start,0);
assert(src.includes('data-chart-action="year"'));assert(src.includes('state.yearToDate?1:12'));
console.log('PASS: calendar YTD, Taipei year rollover, newly listed stock, missing current-year data and short windows');
