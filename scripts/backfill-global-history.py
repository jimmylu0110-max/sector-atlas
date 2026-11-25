import json,urllib.request,urllib.parse,datetime,concurrent.futures
from zoneinfo import ZoneInfo
from pathlib import Path
items={'DJI':'^DJI','SP500':'^GSPC','NASDAQ':'^IXIC','SOX':'^SOX','NIKKEI':'^N225','KOSPI':'^KS11','USDJPY':'JPY=X','USDKRW':'KRW=X','USDTWD':'TWD=X'}
now=datetime.datetime.now(datetime.timezone.utc);cutoff=now.replace(year=now.year-3).date().isoformat();out={}
def get(pair):
 id,symbol=pair
 try:
  url='https://query1.finance.yahoo.com/v8/finance/chart/'+urllib.parse.quote(symbol)+'?range=5y&interval=1d'
  d=json.load(urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=15))['chart']['result'][0];meta=d['meta'];q=d['indicators']['quote'][0];bars=[]
  for i,t in enumerate(d['timestamp']):
   date=datetime.datetime.fromtimestamp(t,ZoneInfo(meta.get('exchangeTimezoneName','UTC'))).date().isoformat()
   if date<cutoff or any(q[k][i] is None for k in ['open','high','low','close']):continue
   bars.append(dict(date=date,o=q['open'][i],h=q['high'][i],l=q['low'][i],c=q['close'][i],v=q['volume'][i]))
  data={'bars':bars,'price':meta.get('regularMarketPrice',bars[-1]['c']),'previous':meta.get('previousClose',bars[-2]['c']),'asOf':datetime.datetime.fromtimestamp(meta['regularMarketTime'],datetime.timezone.utc).isoformat(),'currency':meta.get('currency'),'exchangeTimezone':meta.get('exchangeTimezoneName')}
  print(id,len(bars),flush=True);return id,{'id':id,'symbol':symbol,'status':'ok','data':data,'source':'Yahoo Finance','fetchedAt':now.isoformat()}
 except Exception as e:print(id,type(e).__name__,flush=True);return id,None
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as p:
 for id,item in p.map(get,items.items()):
  if item:out[id]=item
Path('dist/client/global-market-history.json').write_text(json.dumps(out,separators=(',',':')))
