// 過往綜合評分回補：用伺服器同一套評分函式，把每日收盤排名紀錄之前的日子也算出來。
// 資料：bt-data 分支的歷史日K與三大法人（2025-09 起）、融資與集保大戶歷史檔。
// 輸出：dist/client/data/score-history/<代號>.json  {d:[日期], v:[綜合], t:[技術], c:[籌碼], k:[延續], h:[大戶位階], tr:[技術名次], cr:[籌碼名次]}
// Usage: node scripts/backfill-score-history.mjs <bt-data-dir> [until YYYY-MM-DD]
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import os from 'node:os';

const dir = process.argv[2] || 'bt-data';
const until = process.argv[3] || '2099-12-31';
const read = f => {
  const p = path.join(dir, f);
  if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf8'));
  return JSON.parse(zlib.gunzipSync(fs.readFileSync(p + '.gz')).toString('utf8'));
};

// Load the server's scoring functions unchanged (no network, no database).
const src = fs.readFileSync('dist/server/index.js', 'utf8').replace(/export default \{MarketLive,[\s\S]*$/, '');
const tmp = path.join(os.tmpdir(), 'atlas-server-fns.mjs');
fs.writeFileSync(tmp, src + '\nexport {continuityTechnicalDetail,tierChipScore,tierContinuity,tierHolderPercentile,tierAdjustedBars,tierMinTurnover,valid};\n');
const S = await import(tmp);
const { valid } = S;

const prices = read('prices.json'), flowsRaw = read('flows.json');
const dates = Object.keys(prices).filter(d => Object.keys(prices[d]).length > 500 && d <= until).sort();
const flowDay = d => {
  const f = flowsRaw[d];
  if (!f || Object.keys(f).length < 1000) return null;
  const o = {};
  for (const [code, r] of Object.entries(f)) o[code] = { foreign: r[0], trust: r[1], dealer: r[2] };
  return o;
};
const margin = {};
for (const f of ['margin-history-2025.json', 'margin-history-2026.json']) {
  for (const [code, rows] of Object.entries(JSON.parse(fs.readFileSync('dist/client/' + f, 'utf8')).rows)) {
    const m = margin[code] ??= new Map();
    for (const r of rows) m.set(r.date, r.value);
  }
}
const marginFor = date => {
  const o = {};
  let n = 0;
  for (const [code, m] of Object.entries(margin)) if (m.has(date)) { o[code] = m.get(date); n++; }
  return n > 500 ? o : null;
};
const owners = {};
for (const [code, rows] of Object.entries(JSON.parse(fs.readFileSync('dist/client/ownership-history.json', 'utf8')).series)) {
  owners[code] = rows.filter(r => valid(r.over400)).map(r => ({ date: r.date, v: r.over400 })).sort((a, b) => a.date.localeCompare(b.date));
}

const bars = {};
// 2026-12-22 起綜合評分加入主力（15%）；本腳本無主力資料，主力分由 scripts/apply-mf-score-history.mjs 另外補進檔案（m 欄）並重算 v。
const W = { tech: 34, chips: 20, continuity: 14, holders: 17 };
const out = {};
const history = [];
let flowWindow = [];
for (const date of dates) {
  for (const [s, r] of Object.entries(prices[date])) {
    if (!/^\d{4}\.TWO?$/.test(s)) continue;
    const [o, h, l, c, v, t, ref] = r;
    if ([o, h, l, c].every(valid)) (bars[s] ??= new Map()).set(date, { date, o, h, l, c, v: valid(v) ? v : null, t: valid(t) ? t : null, ref: valid(ref) ? ref : null });
  }
  const f = flowDay(date);
  if (f) flowWindow.push(f); else flowWindow.push(null);
  flowWindow = flowWindow.slice(-5);
  const flowsOk = flowWindow.length === 5 && flowWindow.every(Boolean);
  const idx = dates.indexOf(date), before = idx >= 4 ? dates[idx - 4] : null;
  const marginNow = marginFor(date), marginBefore = before ? marginFor(before) : null;
  const rows = {}, tech = [], chip = [];
  for (const symbol of Object.keys(prices[date])) {
    if (!bars[symbol]) continue;
    const list = S.tierAdjustedBars(bars[symbol], date), last = list.at(-1);
    if (last?.date !== date || list.length < 30) continue;
    const vols = list.slice(-21, -1).map(b => b.v), avgV = vols.length === 20 && vols.every(valid) ? vols.reduce((a, b) => a + b, 0) / 20 : null;
    const turnover = valid(last.t) ? last.t : valid(last.v) ? last.v * last.c : null;
    const tdet = S.continuityTechnicalDetail({ bars: list, price: last.c, date, rvol: avgV > 0 && valid(last.v) ? last.v / avgV : null, partial: false });
    const code = symbol.split('.')[0];
    const cdet = flowsOk ? S.tierChipScore(code, flowWindow, marginNow, marginBefore, owners, date, avgV) : { score: null };
    const liq = valid(turnover) && turnover >= S.tierMinTurnover;
    rows[symbol] = { ts: valid(tdet.score) ? tdet.score : null, cs: valid(cdet.score) ? cdet.score : null, hp: S.tierHolderPercentile(owners[code], date), liq, list };
    if (liq && valid(rows[symbol].ts)) tech.push(symbol);
    if (liq && valid(rows[symbol].cs)) chip.push(symbol);
  }
  tech.sort((a, b) => rows[b].ts - rows[a].ts || a.localeCompare(b));
  chip.sort((a, b) => rows[b].cs - rows[a].cs || a.localeCompare(b));
  tech.forEach((s, i) => rows[s].tr = i + 1);
  chip.forEach((s, i) => rows[s].cr = i + 1);
  const today = { date, rows: {} };
  for (const [s, r] of Object.entries(rows)) today.rows[s] = { tr: r.tr ?? null };
  for (const [s, r] of Object.entries(rows)) {
    const cont = S.tierContinuity(r.list, history, s, today);
    const v = { tech: r.ts, chips: r.cs, continuity: valid(cont.score) ? cont.score : null, holders: valid(r.hp) ? r.hp : null };
    if (v.tech === null || v.chips === null) continue;
    const known = Object.keys(W).filter(k => v[k] !== null), sum = known.reduce((n, k) => n + W[k], 0);
    const value = Math.round(known.reduce((n, k) => n + v[k] * W[k], 0) / sum * 10) / 10;
    const o = out[s] ??= { d: [], v: [], t: [], c: [], k: [], h: [], tr: [], cr: [] };
    o.d.push(date); o.v.push(value); o.t.push(v.tech); o.c.push(v.chips); o.k.push(v.continuity); o.h.push(v.holders); o.tr.push(r.tr ?? null); o.cr.push(r.cr ?? null);
  }
  history.push(today);
  if (history.length > 25) history.shift();
  if (idx % 20 === 0) console.log(date, 'tech', tech.length, 'chip', chip.length);
}
const outDir = process.env.OUT_DIR || 'dist/client/data/score-history';
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
for (const [s, o] of Object.entries(out)) fs.writeFileSync(path.join(outDir, s.split('.')[0] + '.json'), JSON.stringify(o));
fs.writeFileSync(path.join(outDir, 'index.json'), JSON.stringify({ generatedAt: new Date().toISOString(), from: dates[0], to: dates.at(-1), symbols: Object.keys(out).length, weights: W }));
console.log('symbols', Object.keys(out).length, 'dates', dates[0], dates.at(-1));
