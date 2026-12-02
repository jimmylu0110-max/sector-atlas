// 盤中技術評分的「底稿」：每檔股票最近 70 根（已還原除權息）收盤、最高、成交量。
// 伺服器的即時報價服務每幾秒拿最新成交價接在後面，就能算出盤中技術分，手機不用再自己算 2,000 檔。
// 輸出 dist/client/data/tech-base.json  {date, rows:{"2330.TW":[closes[], highs[], vols[]]}}
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const base = 'dist/client';
const src = fs.readFileSync('dist/server/index.js', 'utf8').replace(/export default \{MarketLive,[\s\S]*$/, '');
const tmp = path.join(os.tmpdir(), 'atlas-tech-base-fns.mjs');
fs.writeFileSync(tmp, src + '\nexport {tierAdjustedBars,valid};\n');
const { tierAdjustedBars, valid } = await import(tmp);
const read = f => JSON.parse(fs.readFileSync(path.join(base, f), 'utf8'));
const bars = {};
const add = (s, b, ref) => { if (!b?.date || ![b.o, b.h, b.l, b.c].every(valid)) return; (bars[s] ??= new Map()).set(b.date, { date: b.date, o: b.o, h: b.h, l: b.l, c: b.c, v: valid(b.v) ? b.v : null, t: null, ref: valid(ref) ? ref : null }); };
for (const [s, q] of Object.entries(read('snapshot.json').quotes || {})) if (/\.TWO?$/.test(s)) for (const b of q.bars || []) add(s, b, null);
for (const [s, q] of Object.entries(read('market-universe.json').quotes || {})) for (const b of q.bars || []) add(s, b, b.referencePrice);
const days = read('data/days/index.json').days || [];
for (const d of days) {
  const f = read(`data/days/${d}.json`);
  for (const [s, r] of Object.entries(f.quotes || {})) { const [o, h, l, c, v, t, ref] = r; if ([o, h, l, c].every(valid)) (bars[s] ??= new Map()).set(d, { date: d, o, h, l, c, v: valid(v) ? v : null, t, ref: valid(ref) ? ref : null }); }
}
const date = days.at(-1);
const rows = {};
const r4 = x => valid(x) ? Math.round(x * 10000) / 10000 : null;
for (const [s, m] of Object.entries(bars)) {
  const list = tierAdjustedBars(m, date);
  if (list.at(-1)?.date !== date || list.length < 65) continue;
  const last = list.slice(-70);
  rows[s] = [last.map(b => r4(b.c)), last.slice(-21).map(b => r4(b.h)), last.slice(-21).map(b => valid(b.v) ? b.v : null)];
}
fs.writeFileSync(path.join(base, 'data/tech-base.json'), JSON.stringify({ date, builtAt: new Date().toISOString(), rows }));
console.log('tech base', date, Object.keys(rows).length, 'symbols');
