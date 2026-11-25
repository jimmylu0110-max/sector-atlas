import urllib.request,json,pathlib,time
root=pathlib.Path(__file__).resolve().parents[1]
data=json.load(urllib.request.urlopen('https://openapi.tdcc.com.tw/v1/opendata/1-5',timeout=25))
groups={}
for raw in data:
    d={k.lstrip('\ufeff'):v for k,v in raw.items()};code=str(d.get('證券代號') or '').strip();level=d.get('持股分級');date=d.get('資料日期');value=d.get('占集保庫存數比例%')
    if not code or not str(level).isdigit():continue
    try:ratio=float(str(value).replace(',',''))
    except (ValueError,TypeError):continue
    group=groups.setdefault(code,{'date':date,'levels':{}})
    if group['date']==date:group['levels'][int(level)]=ratio
rows={}
for code,g in groups.items():
    if not all(k in g['levels'] for k in [12,13,14,15]):continue
    date=str(g['date']);r={'date':date[:4]+'-'+date[4:6]+'-'+date[6:],'over400':sum(g['levels'][k] for k in [12,13,14,15]),'over1000':g['levels'][15]}
    if 0<=r['over1000']<=r['over400']<=100.02:rows[code]=r
if len(rows)<100:raise ValueError('Incomplete TDCC source; previous snapshot preserved')
out={'rows':rows,'status':'ok','source':'TDCC 1-5','fetchedAt':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())}
(root/'dist/client/ownership-snapshot.json').write_text(json.dumps(out,ensure_ascii=False));print(len(rows),'symbols',sorted(set(r['date'] for r in rows.values())))
