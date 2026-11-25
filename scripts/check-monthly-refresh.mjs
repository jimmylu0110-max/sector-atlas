import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const server=fs.readFileSync('dist/server/index.js','utf8'),c=vm.createContext({Date,URL,URLSearchParams,AbortSignal});vm.runInContext(server.split('export default')[0],c);
const data=[{stock_id:'2330',revenue:110,revenue_year:2026,revenue_month:9,date:'2026-10-12'},{stock_id:'2330',revenue:100,revenue_year:2026,revenue_month:9,date:'2026-10-08'},{stock_id:'2330',revenue:100,revenue_year:2025,revenue_month:9,date:'2025-10-08'}];
const rows=c.normalizeMonthlyRevenue('2330',data);assert.equal(rows.length,2);assert.equal(rows.at(-1).sourceDate,'2026-10-12');assert.ok(Math.abs(rows.at(-1).yoy-10)<1e-8);
const source=fs.readFileSync('dist/client/chart-preferences.js','utf8'),f=vm.createContext({finite:Number.isFinite});vm.runInContext(source.slice(source.indexOf('function mergeMonthlyRows'),source.indexOf('async function loadMonthlyRevenue')),f);
const newer={date:'2026-09-30',sourceDate:'2026-10-12',revenue:5},older={...newer,sourceDate:'2026-10-08',revenue:4};assert.equal(f.mergeMonthlyRows([newer],[older])[0].revenue,5);assert.equal(f.mergeMonthlyRows([older],[newer])[0].revenue,5);assert.equal(f.mergeMonthlyRows([newer],[]).length,1);
console.log('Monthly corrections deduplicate by report date, old responses cannot overwrite new reports, and missing periods stay missing');

const official={...newer,sourceExportDate:'2026-10-13',revenue:6};assert.equal(f.mergeMonthlyRows([official],[newer])[0].revenue,6,'older API data cannot overwrite the official correction');
const terminal=fs.readFileSync('dist/client/terminal-workspace.js','utf8'),t=vm.createContext({analysisDefinitions:()=>({'finance:monthlyRevenue':{type:'finance',label:'每月營收',unit:'億'}}),analysisState:()=>({all:[{date:'2026-06-30'}],start:0,count:1,cursor:0}),analysisModuleSeries:()=>[{value:1,sourceDate:'2026-06-30'}],financeCardData:()=>({rows:[{date:'2026-09-30',value:3}]}),analysisSeries:()=>[{date:'2026-09-30',value:3}],terminalModuleTitle:()=>'',analysisActions:()=>'',terminalCollapsedModules:new Set(),decimal:x=>String(x),financeMiniChart:()=>'',finite:Number.isFinite});
vm.runInContext(terminal.slice(terminal.indexOf('function terminalModuleCard('),terminal.indexOf('function terminalChipGraph(')),t);
const markup=t.terminalModuleCard({},'finance:monthlyRevenue','left');assert(markup.includes('3億'));assert(markup.includes('2026-09-30'));assert(!markup.includes('2026-06-30'));
console.log('PASS: monthly card header shows latest report independently of the price-chart cursor');
