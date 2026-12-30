"""Build a dated public-source fallback. Runtime endpoints refresh it on view."""
import json,urllib.request,concurrent.futures,datetime,time
from pathlib import Path
now=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).date()
def fetch(url):
 for attempt in range(2):
  try:
   with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=15) as r:return json.load(r)
  except Exception:
   if attempt: return {}
def num(s):
 try:return float(str(s).replace(',',''))
 except:return None
p=Path('dist/client/market-overview-snapshot.json')
out=json.loads(p.read_text()) if p.exists() else {m:{'bars':[],'days':[]} for m in ['TWSE','TPEX']}
cutoff=now.replace(year=now.year-3).isoformat()
for m in ['TWSE','TPEX']:
 sid='TAIEX' if m=='TWSE' else 'TPEx'
 d=fetch(f'https://api.finmindtrade.com/api/v4/data?dataset=TaiwanStockPrice&data_id={sid}&start_date={cutoff}')
 fresh=[{'date':r['date'],'o':r['open'],'h':r['max'],'l':r['min'],'c':r['close'],'v':(r['Trading_Volume'] or None)} for r in d.get('data',[]) if r.get('stock_id')==sid]
 out[m]['bars']=sorted({r['date']:r for r in out[m]['bars']+fresh if r['date']>=cutoff}.values(),key=lambda r:r['date'])
 # 成交金額（元）取自 index-days.json（交易所官方）
 amt={r['date']:r.get('a') for r in json.loads(Path('dist/client/data/index-days.json').read_text()).get(m,[])}
 for b in out[m]['bars']:
  if amt.get(b['date']): b['a']=amt[b['date']]
 print(m,'bars',len(out[m]['bars']),flush=True)
def day(task):
 m,date=task;c=date.replace('-','');slash=date.replace('-','/');row={'date':date}
 url=f'https://www.twse.com.tw/rwd/zh/fund/BFI82U?response=json&dayDate={c}' if m=='TWSE' else f'https://www.tpex.org.tw/www/zh-tw/insti/summary?type=Daily&date={slash}&response=json'
 d=fetch(url)
 if d.get('date')==c:
  t=d if m=='TWSE' else d.get('tables',[{}])[0]
  for r in t.get('data',[]):
   name=r[0].strip()
   k='foreign' if name==('外資及陸資(不含外資自營商)' if m=='TWSE' else '外資及陸資(不含自營商)') else 'foreignDealer' if name=='外資自營商' else 'trust' if name=='投信' else None
   if k and all(num(x)!=None for x in r[1:4]) and abs(num(r[1])-num(r[2])-num(r[3]))<1:row[k]=num(r[3])
 url=f'https://www.twse.com.tw/exchangeReport/MI_MARGN?response=json&date={c}&selectType=ALL' if m=='TWSE' else f'https://www.tpex.org.tw/www/zh-tw/margin/balance?date={slash}&response=json'
 d=fetch(url)
 if d.get('date')==c:
  for t in d.get('tables',[]):
   for r in t.get('data' if m=='TWSE' else 'summary',[]):
    if (m=='TWSE' and r[0]=='融資金額(仟元)') or (m=='TPEX' and r[1]=='融資金(仟元)'):
     prev=num(r[4 if m=='TWSE' else 2]);bal=num(r[5 if m=='TWSE' else 6])
     if prev!=None and bal!=None:row.update(margin=bal*1000,marginChange=(bal-prev)*1000)
 return m,row
# 先併入 fetch-market-days 已存下的官方原始檔（data/market-day），不用再向交易所要一次
def parse_flows(m,d,row):
 t=d if m=='TWSE' else (d.get('tables') or [{}])[0]
 for r in t.get('data',[]):
  name=str(r[0]).strip()
  k='foreign' if name==('外資及陸資(不含外資自營商)' if m=='TWSE' else '外資及陸資(不含自營商)') else 'foreignDealer' if name=='外資自營商' else 'trust' if name=='投信' else None
  if k and all(num(x)!=None for x in r[1:4]) and abs(num(r[1])-num(r[2])-num(r[3]))<1:row[k]=num(r[3])
def parse_margin(m,d,row):
 for t in d.get('tables',[]):
  for r in t.get('data' if m=='TWSE' else 'summary',[]) or []:
   if (m=='TWSE' and r[0]=='融資金額(仟元)') or (m=='TPEX' and len(r)>6 and r[1]=='融資金(仟元)'):
    prev=num(r[4 if m=='TWSE' else 2]);bal=num(r[5 if m=='TWSE' else 6])
    if prev!=None and bal!=None:row.update(margin=bal*1000,marginChange=(bal-prev)*1000)
for f in sorted(Path('dist/client/data/market-day').glob('*.json')):
 try:
  m,date=f.stem.split('-',1);d=json.loads(f.read_text());row={'date':date}
  if isinstance(d.get('flows'),dict):parse_flows(m,d['flows'],row)
  if isinstance(d.get('margin'),dict):parse_margin(m,d['margin'],row)
  if len(row)>1:
   ex={r['date']:r for r in out[m]['days']};ex[date]={**ex.get(date,{}),**row};out[m]['days']=sorted(ex.values(),key=lambda r:r['date'])
 except Exception as e:print('skip',f.name,e)
import sys
CAP=int(sys.argv[1]) if len(sys.argv)>1 else 300
have={m:{r['date']:r for r in out[m]['days']} for m in ['TWSE','TPEX']}
need=lambda m,d:not all(isinstance(have[m].get(d,{}).get(k),(int,float)) for k in ['foreign','trust','margin','marginChange','foreignDealer'])
# 由新到舊補，每次最多 CAP 個（交易所有流量限制），每天跑會逐步把歷史補齊
tasks=sorted([(m,b['date']) for m in ['TWSE','TPEX'] for b in out[m]['bars'] if b['date']>='2024-01-01' and need(m,b['date'])],key=lambda t:t[1],reverse=True)[:CAP]
print('tasks',len(tasks),flush=True)
def slow(t):
 r=day(t);time.sleep(0.6);return r
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
 for i,(m,row) in enumerate(pool.map(slow,tasks)):
  if len(row)>1:
   existing={r['date']:r for r in out[m]['days']};existing[row['date']]={**existing.get(row['date'],{}),**row};out[m]['days']=sorted(existing.values(),key=lambda r:r['date'])
  if i%20==0:
   p.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')))
   print('days',i,'/',len(tasks),flush=True)
out['fetchedAt']=datetime.datetime.now(datetime.timezone.utc).isoformat();out['sources']=['FinMind TaiwanStockPrice','TWSE BFI82U / MI_MARGN','TPEx insti/summary / margin/balance']
p=Path('dist/client/market-overview-snapshot.json');p.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')))
print({m:{'bars':len(out[m]['bars']),'days':len(out[m]['days'])} for m in ['TWSE','TPEX']},flush=True)
