import urllib.request,json,pathlib,time,datetime
root=pathlib.Path(__file__).resolve().parents[1];out=json.loads((root/'dist/client/monthly-revenue.json').read_text())
for symbol in ['2330','3324','3017','3653','2221','2455']:
    url='https://api.finmindtrade.com/api/v4/data?dataset=TaiwanStockMonthRevenue&data_id='+symbol+'&start_date=2022-01-01'
    try:
        d=json.load(urllib.request.urlopen(url,timeout=20))
        if d.get('status')!=200:print(symbol,d.get('msg'));continue
        source=[r for r in d.get('data',[]) if r.get('stock_id')==symbol and isinstance(r.get('revenue'),(int,float))]
        by={r['revenue_year']*12+r['revenue_month']-1:r for r in source};rows=[]
        def change(v,b):return (v/b-1)*100 if b else None
        for p,r in sorted(by.items()):
            y,m=r['revenue_year'],r['revenue_month'];next_date=datetime.date(y+1,1,1) if m==12 else datetime.date(y,m+1,1)
            rows.append({'date':str(next_date-datetime.timedelta(days=1)),'sourceDate':r['date'],'revenue':r['revenue']/1e8,'yoy':change(r['revenue'],by.get(p-12,{}).get('revenue')),'mom':change(r['revenue'],by.get(p-1,{}).get('revenue'))})
        out['rows'][symbol]=rows;print(symbol,len(rows),rows[-1]['date'] if rows else '',flush=True)
    except Exception as e:print(symbol,type(e).__name__,flush=True)
    time.sleep(.4)
if out['rows']:
    out['fetchedAt']=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime());(root/'dist/client/monthly-revenue.json').write_text(json.dumps(out,ensure_ascii=False))
