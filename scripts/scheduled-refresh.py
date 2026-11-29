"""Unattended public-source updates, persisted by the deployed Site's GET cache.
Run with Python 3; no user login or secret required. Never manufacture missing data.
"""
import getpass,json,time,urllib.request,urllib.parse,concurrent.futures,datetime,argparse
import os
BASE=os.environ.get('SITE_BASE','https://sector-atlas.jimmylu0110.workers.dev').rstrip('/')
p=argparse.ArgumentParser();p.add_argument('--verify',action='store_true');p.add_argument('--service-auth-stdin',action='store_true');args=p.parse_args()
headers={'User-Agent':'Mozilla/5.0 (compatible; SectorAtlasRefresh/1.0)','Accept':'application/json'}
if args.service_auth_stdin:headers['OAI-Sites-Authorization']='Bearer '+getpass.getpass('Site service token (hidden): ')
def get(path):
    try:
        with urllib.request.urlopen(urllib.request.Request(BASE+path,headers=headers),timeout=65) as r: d=json.load(r)
        ok=d.get('status') not in ('unavailable','error') and d.get('refreshStatus')!='upstream_unavailable'
        return {'path':path,'ok':ok,'persistedAt':d.get('persistedAt'),'status':d.get('status'),'data':d}
    except Exception as e:return {'path':path,'ok':False,'error':str(e)}
now=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8)))
directoryResult=get('/stock-directory.json')
if not directoryResult.get('data',{}).get('rows'):raise SystemExit(json.dumps(directoryResult,ensure_ascii=False))
directory=directoryResult['data']['rows']
paths=['/api/market-summary','/api/margin-latest','/api/monthly-revenue-latest','/api/ownership']
for offset in range(0,len(directory),256):paths.append('/api/market-intraday?offset='+str(offset))
for back in range(7):
    date=now.date()-datetime.timedelta(days=back)
    if date.weekday()<5 and (back>0 or now.hour>=16):paths.append('/api/flows?date='+date.strftime('%Y%m%d'))
if not args.verify:
    for co in directory:
        paths.extend(['/api/fundamentals?symbol='+co['yahoo'],'/api/company-news?'+urllib.parse.urlencode({'symbol':co['symbol'],'name':co['name']})])
failures=[];success=0
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
    for n,result in enumerate(pool.map(get,paths),1):
        if result['ok']:success+=1
        else:failures.append({k:v for k,v in result.items() if k!='data'})
        if n%100==0:print(json.dumps({'checked':n,'total':len(paths),'successful':success}),flush=True)
# Advance the existing shared ranking until each member has a fresh pass.
# Each request publishes an atomic bounded batch; never claim complete just from HTTP 200.
if not args.verify:
    started=time.time();initial=None
    for _ in range(1100):
        r=get('/api/weighted-ranking');d=r.get('data',{})
        if not r['ok']:failures.append({'path':r['path'],'error':r.get('error','unavailable')});break
        rows=d.get('rows',[])
        if rows:
            # Parse timestamps rather than compare Taipei/UTC strings.
            fresh=sum(datetime.datetime.fromisoformat(x['checkedAt'].replace('Z','+00:00')).timestamp()>=started for x in rows if x.get('checkedAt'))
            if fresh==len(rows):break
        time.sleep(3)
    else:failures.append({'path':'/api/weighted-ranking','error':'full pass did not complete'})
get('/api/ranking-continuity')
print(json.dumps({'checked':len(paths),'successful':success,'failed':failures},ensure_ascii=False),flush=True)
