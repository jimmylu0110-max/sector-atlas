"""Resumable 3-year market history, retaining source dates and missing fields."""
import json,urllib.request,concurrent.futures,datetime,time,os
from pathlib import Path
root=Path('dist/client');target=root/'market-three-years.json'
base=json.loads((root/'market-overview-snapshot.json').read_text())
out=json.loads(target.read_text()) if target.exists() else {m:{'bars':base[m]['bars'],'days':base[m]['days']} for m in ['TWSE','TPEX']}
now=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8)));cutoff=now.date().replace(year=now.year-3).isoformat()
def fetch(url):
 try:
  with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=14) as r:return json.load(r)
 except:return {}
def merge(m,row):
 old={r['date']:r for r in out[m]['days']};old[row['date']]={**old.get(row['date'],{}),**row};out[m]['days']=sorted(old.values(),key=lambda r:r['date'])
def save():
 out['fetchedAt']=datetime.datetime.now(datetime.timezone.utc).isoformat();out['rangeStart']=cutoff
 tmp=target.with_suffix('.tmp');tmp.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')));os.replace(tmp,target)
# FinMind's total series represents TWSE only; do not assign it to TPEx.
for dataset in ['TaiwanStockTotalInstitutionalInvestors','TaiwanStockTotalMarginPurchaseShortSale']:
 d=fetch('https://api.finmindtrade.com/api/v4/data?dataset='+dataset+'&start_date='+cutoff)
 for r in d.get('data',[]):
  row={'date':r['date'],'source':'FinMind / TWSE'}
  if r['name'] in ['Foreign_Investor','Investment_Trust']:row['foreign' if r['name']=='Foreign_Investor' else 'trust']=r['buy']-r['sell']
  elif r['name']=='MarginPurchaseMoney':row.update(margin=r['TodayBalance'],marginChange=r['TodayBalance']-r['YesBalance'])
  else:continue
  merge('TWSE',row)
save();print('TWSE',len(out['TWSE']['days']),flush=True)
def num(x):
 try:return float(str(x).replace(',',''))
 except:return None
def day(date):
 slash=date.replace('-','/');row={'date':date,'source':'TPEx insti/summary / margin/balance'}
 for kind,url in [('flow',f'https://www.tpex.org.tw/www/zh-tw/insti/summary?type=Daily&date={slash}&response=json'),('margin',f'https://www.tpex.org.tw/www/zh-tw/margin/balance?date={slash}&response=json')]:
  d=fetch(url)
  if d.get('date')!=date.replace('-',''):continue
  for table in d.get('tables',[]):
   if kind=='flow':
    for r in table.get('data',[]):
     key={'外資及陸資(不含自營商)':'foreign','投信':'trust'}.get(str(r[0]).strip())
     if key and all(num(x)!=None for x in r[1:4]) and abs(num(r[1])-num(r[2])-num(r[3]))<1:row[key]=num(r[3])
   else:
    for r in table.get('summary',[]):
     if len(r)>6 and r[1]=='融資金(仟元)' and num(r[2])!=None and num(r[6])!=None:row.update(margin=num(r[6])*1000,marginChange=(num(r[6])-num(r[2]))*1000)
 return row
have={r['date']:r for r in out['TPEX']['days']};tasks=[r['date'] for r in out['TPEX']['bars'] if r['date']>=cutoff and not all(isinstance(have.get(r['date'],{}).get(k),(int,float)) for k in ['foreign','trust','margin','marginChange'])]
with concurrent.futures.ThreadPoolExecutor(max_workers=20) as pool:
 futures=[pool.submit(day,d) for d in tasks]
 for i,f in enumerate(concurrent.futures.as_completed(futures),1):
  row=f.result();merge('TPEX',row)
  if i%20==0:save();print('TPEx checked',i,'/',len(tasks),'complete',sum(all(isinstance(r.get(k),(int,float)) for k in ['foreign','trust','margin','marginChange']) for r in out['TPEX']['days']),flush=True)
save()
print('FINISHED',flush=True)
