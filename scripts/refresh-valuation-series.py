"""Build dated public PE/price/financing samples for specified TW tickers. Never write credentials."""
import sys,json,datetime,concurrent.futures,urllib.request,urllib.parse,pathlib
base=pathlib.Path(__file__).resolve().parents[1]/'dist/client/valuation-series'
def fetch(dataset,symbol):
 q=urllib.parse.urlencode(dict(dataset=dataset,data_id=symbol,start_date=(datetime.date.today()-datetime.timedelta(days=740)).isoformat()))
 d=json.load(urllib.request.urlopen('https://api.finmindtrade.com/api/v4/data?'+q,timeout=40))
 if d.get('status')!=200:raise ValueError(dataset+' unavailable')
 return [r for r in d['data'] if r['stock_id']==symbol and r['date']<=datetime.date.today().isoformat()]
def run(ticker):
 sym=ticker.split('.')[0]
 with concurrent.futures.ThreadPoolExecutor(3) as ex: px,pe,mg=ex.map(lambda ds:fetch(ds,sym),['TaiwanStockPrice','TaiwanStockPER','TaiwanStockMarginPurchaseShortSale'])
 prices={r['date']:r for r in px if r['close']>0 and r['Trading_Volume']>0}
 rows=[dict(date=r['date'],price=prices[r['date']]['close'],value=r['PER']) for r in pe if r['date'] in prices and (r['PER'] or 0)>0]
 raw=[[d,r['close'],r.get('spread'),m['MarginPurchaseTodayBalance'],m['MarginPurchaseBuy'],m['MarginPurchaseYesterdayBalance']] for m in sorted(mg,key=lambda r:r['date']) if (d:=m['date']) in prices and (r:=prices[d])]
 file=base/(ticker+'.json');old=json.loads(file.read_text()) if file.exists() else {}
 for key,data in [('rows',rows),('marginInputs',raw)]:
  keyfn=lambda x:x['date'] if isinstance(x,dict) else x[0]
  merged={keyfn(x):x for x in old.get(key,[])+data};old[key]=[merged[k] for k in sorted(merged)]
 if not old['rows'] and not raw:raise ValueError('no data')
 file.write_text(json.dumps(old,separators=(',',':')));print(ticker,len(rows),len(raw),flush=True)
def safe(t):
 try:run(t)
 except Exception as exc:print(t,type(exc).__name__,flush=True)
with concurrent.futures.ThreadPoolExecutor(3) as ex:list(ex.map(safe,sys.argv[1:]))
