// 美股長期季度財報：從美國證管會 SEC EDGAR（companyfacts，免費、免金鑰）抓 10 年季度數據，
// 寫成 dist/client/data/us-financials/<代號>.json，伺服器會把它併入 /api/fundamentals（只補 Yahoo 沒有的舊季度）。
// 10-Q 的現金流量是「年初至今」累計，第四季要用全年減前三季，這裡統一用「同起點、較短期間相減」推回單季。
import fs from 'node:fs';
const UA = process.env.SEC_UA || 'SectorAtlas jimmylu0110-max@users.noreply.github.com';
const OUT = 'dist/client/data/us-financials';
const symbols = JSON.parse(fs.readFileSync('dist/client/us-data-coverage.json', 'utf8')).symbols;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url) {
  for (let i = 0; i < (url.includes('www.sec.gov') ? 1 : 4); i++) {
    try { const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json', 'accept-encoding': 'gzip, deflate' } }); if (r.ok) return r.json(); console.log('HTTP', r.status, url); if (r.status === 404) return null; } catch (e) { console.log('ERR', e.message, url) }
    await sleep(1500 * (i + 1));
  }
  return null;
}
// 每個欄位依序嘗試的 XBRL 標籤；kind: flow=期間金額、stock=期末餘額
const FIELDS = {
  TotalRevenue: { kind: 'flow', tags: ['RevenueFromContractWithCustomerExcludingAssessedTax', 'Revenues', 'SalesRevenueNet', 'RevenueFromContractWithCustomerIncludingAssessedTax'] },
  GrossProfit: { kind: 'flow', tags: ['GrossProfit'] },
  OperatingIncome: { kind: 'flow', tags: ['OperatingIncomeLoss'] },
  NetIncome: { kind: 'flow', tags: ['NetIncomeLoss', 'ProfitLoss'] },
  DilutedEPS: { kind: 'flow', unit: 'USD/shares', tags: ['EarningsPerShareDiluted', 'EarningsPerShareBasicAndDiluted'] },
  OperatingCashFlow: { kind: 'flow', tags: ['NetCashProvidedByUsedInOperatingActivities', 'NetCashProvidedByUsedInOperatingActivitiesContinuingOperations'] },
  CapitalExpenditure: { kind: 'flow', sign: -1, tags: ['PaymentsToAcquirePropertyPlantAndEquipment', 'PaymentsToAcquireProductiveAssets'] },
  CashAndCashEquivalents: { kind: 'stock', tags: ['CashAndCashEquivalentsAtCarryingValue', 'CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents'] },
  Inventory: { kind: 'stock', tags: ['InventoryNet'] },
  StockholdersEquity: { kind: 'stock', tags: ['StockholdersEquity', 'StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest'] },
};
const days = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;
function facts(json, tag, unit) {
  const node = json?.facts?.['us-gaap']?.[tag]; if (!node) return [];
  const rows = node.units?.[unit] || []; return rows.filter(r => /^10-[QK]/.test(r.form) && Number.isFinite(r.val));
}
// 依 (start,end) 去重，取最新申報
function latestBy(rows, key) { const m = new Map(); for (const r of rows) { const k = key(r), o = m.get(k); if (!o || r.filed > o.filed) m.set(k, r); } return [...m.values()]; }
function quarterlyFlow(rows) {
  const durs = latestBy(rows.filter(r => r.start), r => r.start + '|' + r.end).map(r => ({ start: r.start, end: r.end, val: r.val, d: days(r.start, r.end) }));
  const q = new Map(); // end -> {value, derived}
  for (const r of durs) if (r.d >= 80 && r.d <= 100) q.set(r.end, { value: r.val, derived: false });
  // 較長期間（半年、九個月、全年）減掉同起點較短期間，得到最後一季
  for (let pass = 0; pass < 3; pass++) for (const long of durs) {
    if (long.d < 170 || long.d > 380 || q.has(long.end)) continue;
    const short = durs.filter(s => s.start === long.start && s.end < long.end && days(s.end, long.end) >= 80 && days(s.end, long.end) <= 100).sort((a, b) => b.end.localeCompare(a.end))[0];
    if (short) { q.set(long.end, { value: long.val - short.val, derived: true }); continue; }
    // 全年減去落在年度內的三個單季
    if (long.d >= 350) { const inside = [...q.entries()].filter(([e]) => e > long.start && e < long.end && days(e, long.end) >= 60); if (inside.length === 3) q.set(long.end, { value: long.val - inside.reduce((s, [, v]) => s + v.value, 0), derived: true }); }
  }
  return [...q.entries()].map(([date, v]) => ({ date, ...v }));
}
function stockRows(rows) { return latestBy(rows.filter(r => !r.start), r => r.end).map(r => ({ date: r.end, value: r.val })); }
// 代號 → SEC 公司編號（CIK）。www.sec.gov 會擋雲端主機，先用內建對照表；抓得到官方表時以官方為準。
const KNOWN = {AMAT:6951,LRCX:707549,KLAC:319201,AXTI:1051627,NVDA:1045810,AMD:2488,GFS:1709048,LITE:1633978,COHR:820318,MU:723125,SNDK:2023554,AMKR:1047127,VICR:751978,AAOI:1158114,CRDO:1807794,ALAB:1736297,ANET:1596532,DELL:1571996,HPE:1645590,VRT:1674101,ETN:1551182,BE:1664703,MSFT:789019,AMZN:1018724,GOOGL:1652044,PLTR:1321655,CRM:1108524,AAPL:320193,SNPS:883241,CDNS:813672,MOD:67347,EME:105634,SMCI:1375365,CRWV:1769628,NBIS:1513845,ASML:937966,MARA:1507605,RIOT:1167419,CRCL:1876042,COIN:1679788,MSTR:1050446,AVGO:1730168};
const cik = new Map(Object.entries(KNOWN).map(([t, c]) => [t, String(c).padStart(10, '0')]));
const tickers = await get('https://www.sec.gov/files/company_tickers.json');
if (tickers) for (const t of Object.values(tickers)) cik.set(t.ticker.toUpperCase(), String(t.cik_str).padStart(10, '0'));
fs.mkdirSync(OUT, { recursive: true });
const since = new Date(Date.now() - 11 * 365 * 864e5).toISOString().slice(0, 10);
let ok = 0;
for (const sym of symbols) {
  const id = cik.get(sym); if (!id) { console.log(sym, '無 CIK，略過'); continue; }
  const json = await get(`https://data.sec.gov/api/xbrl/companyfacts/CIK${id}.json`); await sleep(250);
  if (!json?.facts?.['us-gaap']) { console.log(sym, '無 us-gaap 財報（可能是外國發行人 20-F），略過'); continue; }
  const quarterly = {};
  for (const [field, cfg] of Object.entries(FIELDS)) {
    let best = [];
    for (const tag of cfg.tags) {
      const rows = facts(json, tag, cfg.unit || 'USD');
      const out = cfg.kind === 'flow' ? quarterlyFlow(rows) : stockRows(rows);
      // 公司可能中途換標籤：合併所有標籤，較新的標籤優先
      for (const r of out) if (!best.some(b => Math.abs(days(b.date, r.date)) < 20)) best.push(r);
    }
    best = best.filter(r => r.date >= since).sort((a, b) => a.date.localeCompare(b.date));
    if (best.length) quarterly[field] = best.map(r => ({ date: r.date, value: (cfg.sign || 1) * r.value, currency: 'USD', source: 'SEC EDGAR' + (r.derived ? '（由累計數推算單季）' : '') }));
  }
  const n = quarterly.TotalRevenue?.length || 0;
  fs.writeFileSync(`${OUT}/${sym}.json`, JSON.stringify({ symbol: sym, cik: id, fetchedAt: new Date().toISOString(), source: 'SEC EDGAR companyfacts', quarterly }));
  console.log(sym, json.entityName, '營收季數', n, 'EPS季數', quarterly.DilutedEPS?.length || 0); ok++;
}
console.log('完成', ok, '/', symbols.length);
if (!ok) process.exit(1);
