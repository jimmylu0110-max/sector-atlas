// 每檔股票的集保大戶持股週序列，預先整理成小檔案，網頁開個股時直接讀（不用再逐檔向外部網站查詢）。
// 來源：ownership-history.json（長期歷史）＋ data/ownership/<週>.json（每週 TDCC 官方資料）
// 輸出：dist/client/data/ownership-series/<代號>.json  {symbol, series:[{date,over400,over1000}], first, last}
import fs from 'node:fs';
const base = 'dist/client', outDir = base + '/data/ownership-series';
const hist = JSON.parse(fs.readFileSync(base + '/ownership-history.json', 'utf8')).series || {};
const weeks = (JSON.parse(fs.readFileSync(base + '/data/ownership/index.json', 'utf8')).weeks || []).sort();
const since = `${new Date().getUTCFullYear() - 1}-01-01`;
const all = new Map();
const add = (code, date, a, b) => {
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < 0 || a < b || a > 100.02 || date < since) return;
  (all.get(code) ?? all.set(code, new Map()).get(code)).set(date, { date, over400: a, over1000: b });
};
for (const [code, rows] of Object.entries(hist)) for (const r of rows) add(code, r.date, r.over400, r.over1000);
for (const w of weeks) {
  const f = JSON.parse(fs.readFileSync(`${base}/data/ownership/${w}.json`, 'utf8'));
  for (const [code, v] of Object.entries(f.rows || {})) add(code, f.date || w, v[0], v[1]);
}
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
let n = 0;
for (const [code, m] of all) {
  const series = [...m.values()].sort((a, b) => a.date.localeCompare(b.date));
  if (!series.length) continue;
  fs.writeFileSync(`${outDir}/${code}.json`, JSON.stringify({ symbol: code, series, first: series[0].date, last: series.at(-1).date }));
  n++;
}
fs.writeFileSync(`${outDir}/index.json`, JSON.stringify({ symbols: n, lastWeek: weeks.at(-1) || null, builtAt: new Date().toISOString() }));
console.log('ownership series files', n, 'last week', weeks.at(-1));
