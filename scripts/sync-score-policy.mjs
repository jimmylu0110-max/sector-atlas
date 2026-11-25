import fs from 'node:fs';
const policy=fs.readFileSync('dist/client/score-policy.js','utf8').split('var industryEvidence=')[0];
const file='dist/server/index.js',source=fs.readFileSync(file,'utf8');
const block='// shared-score-policy:start\n'+policy+'// shared-score-policy:end';
fs.writeFileSync(file,source.includes('// shared-score-policy:start')?source.replace(/\/\/ shared-score-policy:start[\s\S]*?\/\/ shared-score-policy:end/,block):source.replace('const sharedRankingRule=',block+'\nconst sharedRankingRule='));
let html=fs.readFileSync('dist/client/index.html','utf8');
if(!html.includes('src="score-policy.js'))html=html.replace(/<script src="company-report.js/, '<script src="score-policy.js"></script><script src="company-report.js');
fs.writeFileSync('dist/client/index.html',html);
