import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const directory=JSON.parse(fs.readFileSync('dist/client/stock-directory.json')).rows;
const context=vm.createContext({localStorage:{getItem:()=>null,setItem(){}},document:{querySelector:()=>null,querySelectorAll:()=>[]}});
for(const file of ['universe.js','chain-data.js','company.js'])vm.runInContext(fs.readFileSync('dist/client/'+file,'utf8'),context);
const rows=vm.runInContext('uniqCompanies()',context);
assert.equal(rows.length,directory.length,'Every directory company occurs once');
for(const official of directory){const row=rows.find(r=>r.symbol===official.symbol);assert.equal(row?.yahoo,official.yahoo,official.symbol+' exchange identity');assert.equal(row?.name,official.name,official.symbol+' official name');}
const history=JSON.parse(fs.readFileSync('dist/client/institutional-history.json'));
assert.ok(Object.keys(history.days).length>=5);
const market=JSON.parse(fs.readFileSync('dist/client/market-universe.json'));
for(const [symbol,q]of Object.entries(market.quotes)){
 assert.ok(directory.some(r=>r.yahoo===symbol));
 assert.equal(new Set(q.bars.map(b=>b.date)).size,q.bars.length,symbol+' duplicate sessions');
 for(const b of q.bars)assert.ok(b.c>0&&b.h>=b.c&&b.c>=b.l,symbol+' valid OHLC');
}
console.log('Complete company identities, valid institutional JSON and unique OHLC sessions verified.');
