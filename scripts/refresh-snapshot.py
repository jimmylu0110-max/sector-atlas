import urllib.request,json,concurrent.futures,re,pathlib,time
root=pathlib.Path(__file__).resolve().parents[1];text=(root/'dist/client/chain-data.js').read_text();groups=json.loads(text.split('const chain=')[1].split(';\nconst edges=')[0]);otc={'6488','3081','4979','3324','3093'}
symbols=list(dict.fromkeys((s+'.TWO' if s in otc else s+'.TW') if s.isdigit() else s for g in groups for s in [row.split(' ')[0] for row in g['companies'].split('|')]))
def fetch(item):
 symbol,kind=item
 fields=['TotalRevenue','GrossProfit','OperatingIncome','NetIncome','OperatingCashFlow','CapitalExpenditure','DilutedEPS']
 types=[('trailing'+f) for f in fields]+['quarterly'+f for f in fields+['Inventory','TotalDebt','CashAndCashEquivalents','StockholdersEquity','TaxProvision','PretaxIncome']]
 url=('https://query1.finance.yahoo.com/v8/finance/chart/'+symbol+'?range=6mo&interval=1d&events=div%2Csplits') if kind=='quotes' else ('https://query1.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/'+symbol+'?type='+','.join(types)+'&period1='+str(int(time.time())-800*86400)+'&period2='+str(int(time.time())))
 try:
  with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0 SectorAtlas/2.0'}),timeout=18) as r:d=json.load(r)
  return kind,symbol,d
 except Exception as e:return kind,symbol,{'error':str(e)}
out={'quotes':{},'fundamentals':{},'fetchedAt':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),'source':'Yahoo Finance public endpoints; captured fallback snapshot'}
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
 for i,(kind,symbol,d) in enumerate(pool.map(fetch,[(s,k) for s in symbols for k in ['quotes','fundamentals']])):
  out[kind][symbol]=d
  if i%20==0:print('Captured',i+1,'of',len(symbols)*2,flush=True)
(root/'snapshot-raw.json').write_text(json.dumps(out));print('Snapshot source capture complete',flush=True)
