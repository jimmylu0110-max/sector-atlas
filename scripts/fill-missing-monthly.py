import json,pathlib,urllib.request,concurrent.futures,calendar,datetime
root=pathlib.Path(__file__).resolve().parents[1];p=root/'dist/client/monthly-revenue.json';data=json.loads(p.read_text());directory=json.loads((root/'dist/client/stock-directory.json').read_text())['rows'];today=datetime.date.today();target=(today.replace(day=1)-datetime.timedelta(days=1)).isoformat();missing=[r['symbol'] for r in directory if not data['rows'].get(r['symbol']) or data['rows'][r['symbol']][-1]['date']<target]
def fetch(s):
 try:
  url='https://api.finmindtrade.com/api/v4/data?dataset=TaiwanStockMonthRevenue&data_id='+s+'&start_date='+target[:7]+'-01'
  result=json.load(urllib.request.urlopen(url,timeout=20));rows=[]
  if result.get('status')!=200:return s,rows
  for r in result.get('data',[]):
   if r.get('stock_id')!=s:continue
   y,m=r['revenue_year'],r['revenue_month'];rows.append({'date':f'{y}-{m:02d}-{calendar.monthrange(y,m)[1]}','sourceDate':r['date'],'revenue':r['revenue']/1e8,'currency':'TWD','source':'FinMind TaiwanStockMonthRevenue','yoy':None,'mom':None})
  return s,sorted(rows,key=lambda r:r['date'])
 except Exception:return s,[]
count=0
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
 for s,rows in pool.map(fetch,missing):
  if rows:
   merged={r['date']:r for r in data['rows'].get(s,[])}
   for r in rows:
    if r['date'] not in merged:merged[r['date']]=r
   ordered=sorted(merged.values(),key=lambda r:r['date']);by_month={r['date'][:7]:r for r in ordered}
   for r in ordered:
    y,m=map(int,r['date'][:7].split('-'));prev=by_month.get(f'{y-1}-12' if m==1 else f'{y}-{m-1:02d}');year=by_month.get(f'{y-1}-{m:02d}')
    for field,base in [('mom',prev),('yoy',year)]:
     if r.get(field) is None and base and base['revenue']>0:r[field]=(r['revenue']/base['revenue']-1)*100
   data['rows'][s]=ordered;count+=ordered[-1]['date']>=target
p.write_text(json.dumps(data,ensure_ascii=False));print('Missing symbols',len(missing),'filled',count,flush=True)
