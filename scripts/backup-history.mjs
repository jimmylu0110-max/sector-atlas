// Weekly backup of the site's history tables (scores, rankings, market history).
// Contains no account, member or payment data. Auth: GitHub Actions OIDC token (no stored secret).
import fs from 'node:fs';
import zlib from 'node:zlib';

const base = 'https://sector-atlas.jimmylu0110.workers.dev/api/admin/history-backup';
const { ACTIONS_ID_TOKEN_REQUEST_URL: reqUrl, ACTIONS_ID_TOKEN_REQUEST_TOKEN: reqTok } = process.env;
// GitHub 的身分通行證只有幾分鐘效期；資料多了以後備份會超過效期，所以被拒（403）時重拿一張再試一次。
const headers = { 'user-agent': 'sector-atlas-backup' };
async function refreshToken() {
  const idRes = await fetch(reqUrl + '&audience=sector-atlas-backup', { headers: { authorization: 'Bearer ' + reqTok } });
  headers.authorization = 'Bearer ' + (await idRes.json()).value;
}
await refreshToken();

const get = async u => {
  let renewed = false;
  for (let i = 0; i < 4; i++) {
    const r = await fetch(u, { headers });
    if (r.ok) return r.json();
    if (r.status === 403) { if (renewed) throw new Error('forbidden'); await refreshToken(); renewed = true; i--; continue; }
    await new Promise(s => setTimeout(s, 3000 * (i + 1)));
  }
  throw new Error('failed ' + u);
};

const { tables } = await get(base);
fs.mkdirSync('backups/history', { recursive: true });
const summary = { at: new Date().toISOString(), tables: {} };
for (const table of tables) {
  const rows = [];
  let off = 0, missing = false;
  while (off !== null) {
    const j = await get(`${base}?table=${table}&offset=${off}`);
    rows.push(...j.rows); missing = !!j.missing; off = j.next;
  }
  if (missing) continue;
  const text = rows.map(r => JSON.stringify(r)).join('\n') + '\n';
  fs.writeFileSync(`backups/history/${table}.jsonl.gz`, zlib.gzipSync(text, { level: 9 }));
  summary.tables[table] = rows.length;
}
fs.writeFileSync('backups/history/summary.json', JSON.stringify(summary, null, 1) + '\n');
console.log(summary);
