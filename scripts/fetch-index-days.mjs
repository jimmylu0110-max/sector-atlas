// 加權指數與櫃買指數的每日開高低收（官方月查詢），補在 FinMind 歷史之後。
// Writes dist/client/data/index-days.json {TWSE:[{date,o,h,l,c}], TPEX:[...], fetchedAt}
// Usage: node scripts/fetch-index-days.mjs [months=2]
import fs from 'node:fs';
const months = Number(process.argv[2]) || 2, file = 'dist/client/data/index-days.json';
const UA = { 'user-agent': 'Mozilla/5.0 SectorAtlas/1.0', accept: 'application/json' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const num = s => { const v = Number(String(s).replace(/,/g, '')); return Number.isFinite(v) && v > 0 ? v : null; };
const get = async url => { for (let i = 0; i < 3; i++) { try { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) }); if (r.ok) return await r.json(); } catch {} await sleep(4000 * (i + 1)); } return null; };
let store = { TWSE: [], TPEX: [] };
try { store = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
const merge = (market, rows) => { const m = new Map((store[market] || []).map(r => [r.date, r])); for (const r of rows) m.set(r.date, { ...m.get(r.date), ...r }); store[market] = [...m.values()].sort((a, b) => a.date.localeCompare(b.date)); };
const ok = r => r && [r.o, r.h, r.l, r.c].every(v => v) && r.h >= Math.max(r.o, r.c) && r.l <= Math.min(r.o, r.c);
const now = new Date(Date.now() + 8 * 3600e3);
// 月份清單：最近幾個月，加上往回補的舊月份（FinMind 抓不到或整月缺量時，網站靠這份檔案；每次多補 6 個月，直到 3 年前）。
const monthList = [];
for (let k = months - 1; k >= 0; k--) monthList.push(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - k, 1)));
{
  const oldest = (store.TWSE || [])[0]?.date, target = new Date(Date.UTC(now.getUTCFullYear() - 3, now.getUTCMonth(), 1));
  let cursor = oldest ? new Date(Date.UTC(Number(oldest.slice(0, 4)), Number(oldest.slice(5, 7)) - 2, 1)) : null;
  for (let i = 0; cursor && cursor >= target && i < 6; i++) { monthList.unshift(cursor); cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() - 1, 1)); }
}
for (const d of monthList) {
  const y = d.getUTCFullYear(), mo = String(d.getUTCMonth() + 1).padStart(2, '0');
  const tw = await get(`https://www.twse.com.tw/rwd/zh/TAIEX/MI_5MINS_HIST?date=${y}${mo}01&response=json`);
  if (tw?.stat === 'OK') merge('TWSE', (tw.data || []).map(r => { const [ry, rm, rd] = String(r[0]).split('/'); return { date: `${Number(ry) + 1911}-${rm}-${rd}`, o: num(r[1]), h: num(r[2]), l: num(r[3]), c: num(r[4]) }; }).filter(ok));
  else console.log('TWSE month failed', y, mo);
  await sleep(3500);
  const tp = await get(`https://www.tpex.org.tw/www/zh-tw/indexInfo/inx?date=${y}/${mo}/01&response=json`);
  const t = tp?.tables?.[0];
  if (t?.data) merge('TPEX', t.data.map(r => ({ date: String(r[0]).replace(/\//g, '-'), o: num(r[1]), h: num(r[2]), l: num(r[3]), c: num(r[4]) })).filter(ok));
  else console.log('TPEx month failed', y, mo);
  await sleep(3500);
  await fetchVolume(y, mo);
}
// 成交股數 v（股）與成交金額 a（元）：證交所 FMTQIK；櫃買 日成交量值指數（千股、千元）
async function fetchVolume(y, mo) {
  const vol = (market, map) => { for (const r of store[market]) { const x = map.get(r.date); if (x?.v) r.v = x.v; if (x?.a) r.a = x.a; } };
  const fq = await get(`https://www.twse.com.tw/rwd/zh/afterTrading/FMTQIK?date=${y}${mo}01&response=json`);
  if (fq?.stat === 'OK') vol('TWSE', new Map((fq.data || []).map(r => { const [ry, rm, rd] = String(r[0]).split('/'); return [`${Number(ry) + 1911}-${rm}-${rd}`, { v: num(r[1]), a: num(r[2]) }]; })));
  await sleep(3500);
  const ti = await get(`https://www.tpex.org.tw/www/zh-tw/afterTrading/tradingIndex?date=${y}/${mo}/01&response=json`);
  const tt = ti?.tables?.[0];
  if (tt?.data) vol('TPEX', new Map(tt.data.map(r => { const [ry, rm, rd] = String(r[0]).split('/'); const v = num(r[1]), a = num(r[2]); return [`${Number(ry) + 1911}-${rm}-${rd}`, { v: v ? v * 1000 : null, a: a ? a * 1000 : null }]; })));
  await sleep(3500);
}
// 舊月份缺成交金額的，一次補齊（之後不會再抓）
for (const ym of [...new Set(['TWSE', 'TPEX'].flatMap(m => store[m].filter(r => !r.a).map(r => r.date.slice(0, 7))))].sort().reverse()) await fetchVolume(ym.slice(0, 4), ym.slice(5, 7));
// 櫃買的大盤法人買賣超與融資餘額：伺服器（Cloudflare）連不到櫃買中心，改在這裡抓原始資料存檔，伺服器讀檔換算。
{
  const dir = 'dist/client/data/market-day'; fs.mkdirSync(dir, { recursive: true });
  const days = [...new Set((store.TPEX || []).map(r => r.date))].slice(-30);
  for (const date of days) {
    const file = `${dir}/TPEX-${date}.json`;
    let prev = null; try { prev = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
    if (prev?.flows && prev?.margin) continue;
    const slash = date.replace(/-/g, '/');
    const flows = await get(`https://www.tpex.org.tw/www/zh-tw/insti/summary?type=Daily&date=${slash}&response=json`); await sleep(3000);
    const margin = await get(`https://www.tpex.org.tw/www/zh-tw/margin/balance?date=${slash}&response=json`); await sleep(3000);
    const ok = j => j && (j.tables?.[0]?.data?.length || j.aaData?.length || j.data?.length);
    if (ok(flows) || ok(margin)) fs.writeFileSync(file, JSON.stringify({ date, flows: ok(flows) ? flows : prev?.flows || null, margin: ok(margin) ? margin : prev?.margin || null, fetchedAt: new Date().toISOString() }));
    else console.log('TPEx market-day missing', date);
  }
}
store.fetchedAt = new Date().toISOString();
fs.mkdirSync('dist/client/data', { recursive: true });
fs.writeFileSync(file, JSON.stringify(store));
console.log('TWSE', store.TWSE.length, store.TWSE.at(-1)?.date, 'TPEX', store.TPEX.length, store.TPEX.at(-1)?.date);
