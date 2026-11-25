import urllib.request, urllib.parse, http.cookiejar, re, json, pathlib, concurrent.futures, time, sys
root=pathlib.Path(__file__).resolve().parents[1]
path=root/'dist/client/ownership-history.json'
out=json.loads(path.read_text()) if path.exists() else {'source':'TDCC 官方集保戶股權分散表','series':{}}
url='https://www.tdcc.com.tw/portal/zh/smWeb/qryStock'
def session():
    opener=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    text=opener.open(url,timeout=20).read().decode()
    token=re.search(r'name="SYNCHRONIZER_TOKEN" value="([^"]+)',text).group(1)
    dates=sorted(set(re.findall(r'<option value="(\d{8})"',text)),reverse=True)
    return opener,token,dates
def fetch_row(symbol,date):
    opener,token,dates=session()
    params={'SYNCHRONIZER_TOKEN':token,'SYNCHRONIZER_URI':'/portal/zh/smWeb/qryStock','method':'submit','firDate':dates[0],'scaDate':date,'sqlMethod':'StockNo','stockNo':symbol,'stockName':''}
    text=opener.open(urllib.request.Request(url,data=urllib.parse.urlencode(params).encode()),timeout=20).read().decode()
    tables=re.findall(r'<table\b[^>]*>[\s\S]*?</table>',text)
    table=next((t for t in tables if '占集保庫存數比例' in t),None)
    if not table: return None
    levels={}
    for tr in re.findall(r'<tr\b[^>]*>([\s\S]*?)</tr>',table):
        cols=[re.sub(r'<[^>]*>','',v).strip().replace(',','') for v in re.findall(r'<t[dh]\b[^>]*>([\s\S]*?)</t[dh]>',tr)]
        if len(cols)>=5 and cols[0].isdigit(): levels[int(cols[0])]=float(cols[4])
    if not all(k in levels for k in [12,13,14,15]): return None
    row={'date':date[:4]+'-'+date[4:6]+'-'+date[6:],'over400':sum(levels[k] for k in [12,13,14,15]),'over1000':levels[15]}
    if not 0<=row['over1000']<=row['over400']<=100.02: raise ValueError('invalid ratios')
    return row
_,_,dates=session()
for symbol in (sys.argv[1:] or ['2330','3324','3017','3653','2221','2455']):
    rows={r['date']:r for r in out['series'].get(symbol,[])}
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        futures={pool.submit(fetch_row,symbol,date):date for date in dates[:24] if date[:4]+'-'+date[4:6]+'-'+date[6:] not in rows}
        for future in concurrent.futures.as_completed(futures):
            try:
                row=future.result()
                if row: rows[row['date']]=row
            except Exception as e: print(symbol,futures[future],type(e).__name__,flush=True)
    out['series'][symbol]=sorted(rows.values(),key=lambda r:r['date']);out['fetchedAt']=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime());path.write_text(json.dumps(out,ensure_ascii=False))
    print(symbol,len(rows),'weekly observations',flush=True)
