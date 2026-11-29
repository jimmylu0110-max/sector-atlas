"""Refresh shared financial/TDCC snapshots and audit every covered company.
No browser required. A successful fetch is not a new report announcement.
"""
import argparse, concurrent.futures, getpass, json, time, urllib.request, urllib.parse, pathlib, datetime
p=argparse.ArgumentParser();p.add_argument('--service-auth-stdin',action='store_true');p.add_argument('--audit-only',action='store_true');p.add_argument('--output');p.add_argument('--max-age-hours',type=float,default=6);args=p.parse_args()
import os
base=os.environ.get('SITE_BASE','https://sector-atlas.jimmylu0110.workers.dev').rstrip('/');headers={'User-Agent':'Mozilla/5.0 (compatible; SectorAtlasRefresh/1.0)','Accept':'application/json'}
if args.service_auth_stdin:headers['OAI-Sites-Authorization']='Bearer '+getpass.getpass('Site service token (hidden): ')
def get(path):
    last={}
    for attempt in range(2):
        try:
            with urllib.request.urlopen(urllib.request.Request(base+path,headers=headers),timeout=45) as r:d=json.load(r)
            if d.get('status') in ('error','unavailable') or d.get('refreshStatus')=='upstream_unavailable' or d.get('persistenceStatus')=='unavailable' or d.get('historyPersistenceStatus')=='unavailable':raise ValueError(d.get('refreshStatus') or d.get('persistenceStatus') or d.get('historyPersistenceStatus') or d.get('status'))
            return d
        except Exception as e:last={'error':str(e)}
        if attempt==0:time.sleep(2)
    return last
before=get('/api/data-freshness')
if before.get('error'):raise SystemExit(json.dumps(before))
print(json.dumps({k:v for k,v in before.items() if k!='rows'},ensure_ascii=False),flush=True)
failures=[]
if not args.audit_only:
    holders=get('/api/ownership')
    if holders.get('error'):failures.append({'source':'ownership',**holders})
    else:
        reread=get('/api/ownership')
        if not holders.get('persistedAt') or reread.get('persistedAt')!=holders.get('persistedAt'):failures.append({'source':'ownership','error':'persistence_readback_unconfirmed'})
    # Oldest/unvisited first: interrupted runs resume from shared persisted timestamps.
    def due(row):
        stamp=row.get('financialCheckedAt')
        if not stamp:return True
        try:return time.time()-datetime.datetime.fromisoformat(stamp.replace('Z','+00:00')).timestamp()>=args.max_age_hours*3600
        except (ValueError,TypeError):return True
    rows=sorted([r for r in before['rows'] if due(r)],key=lambda r:r.get('financialCheckedAt') or '')
    print(json.dumps({'audited':len(before['rows']),'dueForRefresh':len(rows),'maxAgeHours':args.max_age_hours}),flush=True)
    def refresh(row):
        d=get('/api/fundamentals?'+urllib.parse.urlencode({'symbol':row['symbol']}))
        observations=sum(len(x) for x in d.get('quarterly',{}).values())
        return {'symbol':row['symbol'],'period':d.get('latestReportDate'),'persistedAt':d.get('persistedAt'),'audit':d.get('audit'),'error':d.get('error') or (None if observations and d.get('persistedAt') else 'no_persisted_observations')}
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for n,r in enumerate(pool.map(refresh,rows),1):
            if r.get('error'):failures.append(r)
            if n%100==0:print(json.dumps({'checked':n,'total':len(rows),'failed':len(failures)}),flush=True)
report=get('/api/data-freshness');report['refreshFailures']=failures
if args.output:pathlib.Path(args.output).write_text(json.dumps(report,ensure_ascii=False))
print(json.dumps({k:v for k,v in report.items() if k not in ('rows','refreshFailures')},ensure_ascii=False),flush=True)
print(json.dumps({'failedCount':len(failures),'failures':failures},ensure_ascii=False),flush=True)
