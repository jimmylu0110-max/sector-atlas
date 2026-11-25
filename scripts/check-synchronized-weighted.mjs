import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const context=vm.createContext({Date,finite:Number.isFinite,Map,Set});vm.runInContext(fs.readFileSync('dist/client/score-policy.js','utf8').split('var industryEvidence=')[0],context);
const script=fs.readFileSync('dist/client/weighted-ranking.js','utf8');vm.runInContext('const sharedWeightedRows=new Map();const emptySharedReport={scores:{},newsStatus:"pending"};'+script.slice(script.indexOf('function synchronizedWeightedReport'),script.indexOf('const localWeightedReport')),context);
const day=new Date().toISOString().slice(0,10);context.day=day;
vm.runInContext('sharedWeightedRows.set("2330.TW",{report:{scores:{basic:80,industry:75,chips:40,technical:50,news:50},newsStatus:"ok",sourceDates:{technical:day,chips:day},stale:[]}})',context);
const report=context.synchronizedWeightedReport({yahoo:'2330.TW'},{technical:90,chips:80,quoteDate:day,chipDate:day});assert.equal(report.total,79);assert.equal(report.scores.technical,90);assert.equal(report.scores.chips,80);
const older=context.synchronizedWeightedReport({yahoo:'2330.TW'},{technical:90,chips:80,quoteDate:'2020-01-01',chipDate:'2020-01-01'});assert.equal(older.scores.technical,50);assert.equal(older.scores.chips,40);
const missing=context.synchronizedWeightedReport({yahoo:'9999.TW'},{technical:90,chips:80,quoteDate:day,chipDate:day});assert.equal(missing.total,null);
console.log('PASS: weighted total uses momentum frame, rejects older input, preserves missing-data gate');
