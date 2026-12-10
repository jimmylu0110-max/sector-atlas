"""Backfill 24 released months from MOPS market-wide public tables; no synthetic rows."""
import urllib.request,json,pathlib,datetime,calendar,re,html,concurrent.futures,time
root=pathlib.Path(__file__).resolve().parents[1];path=root/'dist/client/monthly-revenue.json';out=json.loads(path.read_text());today=datetime.date.today();last=today.year*12+today.month-2
# Keep revisions traceable; latest API release may supersede a historical table.
def fetch(task):
 period,market,group=task;y,m=divmod(period,12);m+=1;url=f'https://mopsov.twse.com.tw/nas/t21/{market}/t21sc03_{y-1911}_{m}_{group}.html'
 try:
  text=None
  for attempt in range(3):
   try:text=urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0 SectorAtlas/1.0'}),timeout=40).read().decode('big5','replace');break
   except Exception:time.sleep(5*(attempt+1))
  if text is None:raise Exception('fetch failed')
  rows=[]
  for tr in re.findall(r'<tr\b[^>]*>(.*?)</tr>',text,re.S|re.I):
   t=[html.unescape(re.sub('<[^>]+>','',v)).strip() for v in re.findall(r'<td\b[^>]*>(.*?)</td>',tr,re.S|re.I)]
   if len(t)<7 or not re.fullmatch(r'\d{4,6}',t[0]):continue
   def num(v):
    try:return float(v.replace(',',''))
    except:return None
   value=num(t[2])
   if value is None:continue
   rows.append((t[0],{'date':f'{y}-{m:02d}-{calendar.monthrange(y,m)[1]}','currency':'TWD','revenue':value/100000,'mom':num(t[5]),'yoy':num(t[6]),'source':'MOPS 月營收公告（原始單位千元）','sourceUrl':url,'retrievedAt':datetime.datetime.now(datetime.timezone.utc).isoformat()}))
  return rows,url
 except Exception as e:return [],url+' '+type(e).__name__
completed={r.get('sourceUrl') for values in out['rows'].values() for r in values if r.get('sourceUrl')}
tasks=[(p,m,g) for p in range(last-23,last+1) for m in ['sii','otc'] for g in [0,1]];tasks=[task for task in tasks if f'https://mopsov.twse.com.tw/nas/t21/{task[1]}/t21sc03_{task[0]//12-1911}_{task[0]%12+1}_{task[2]}.html' not in completed];failed=[];count=0
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
 for rows,url in pool.map(fetch,tasks):
  if not rows:failed.append(url)
  for symbol,row in rows:
   by={v['date']:v for v in out['rows'].get(symbol,[])}
   if not by.get(row['date'],{}).get('sourceExportDate'):by[row['date']]=row
   out['rows'][symbol]=[by[d] for d in sorted(by)];count+=1
  path.write_text(json.dumps(out,ensure_ascii=False))
  print(url.split('/')[-1],len(rows),flush=True)
out['fetchedAt']=datetime.datetime.now(datetime.timezone.utc).isoformat();out['historyBackfill']={'months':24,'reports':sum(bool(r.get('sourceUrl')) for v in out['rows'].values() for r in v),'emptyOrFailed':failed};path.write_text(json.dumps(out,ensure_ascii=False))
symbols={r['symbol'] for r in json.loads((root/'dist/client/stock-directory.json').read_text())['rows']};print(json.dumps({'reports':count,'covered':sum(len(out['rows'].get(s,[]))>=24 for s in symbols),'symbols':len(symbols),'shortHistory':sum(len(out['rows'].get(s,[]))<24 for s in symbols),'emptyOrFailed':len(failed)}),flush=True)
