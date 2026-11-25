"""Resume official daily flow and margin history; preserve verified rows on failures."""
import json, pathlib, datetime, collections, urllib.request, concurrent.futures, threading, time, sys
root=pathlib.Path(__file__).resolve().parents[1]/'dist/client'
flowdir=root/'flows-history'; flows={}; counts=collections.Counter()
for file in flowdir.glob('*.json'):
 if file.stem.isdigit():
  d=json.loads(file.read_text()); rows={r[0]:r for r in d['rows']}; flows[file.stem]=rows
  for r in rows.values(): counts[(r[0],r[3])]+=1
margin=json.loads((root/'margin-history.json').read_text()); margins={s:{r['date']:r for r in rows} for s,rows in margin['rows'].items()}; completed=set(margin.get('completed',[]))
for part in margin.get('parts',[]):
 for symbol,rows in json.loads((root/part.lstrip('/')).read_text()).get('rows',{}).items():
  margins.setdefault(symbol,{}).update({row['date']:row for row in rows})
statepath=root/'chip-backfill-state.json'; state=json.loads(statepath.read_text()) if statepath.exists() else {'empty':[]}; empty=set(state['empty']); failures=[]; stop=threading.Event()
end=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).date()-datetime.timedelta(days=1); start=datetime.date(end.year-1,1,1); jobs=[]
for i in range((end-start).days+1):
 d=start+datetime.timedelta(days=i)
 if d.weekday()>4:continue
 for market in ['TWSE','TPEX']:
  for kind in ['flows','margin']:
   key=f'{kind}:{market}:{d}'
   if key in empty:continue
   if kind=='flows' and counts[(d.strftime('%Y%m%d'),market)]>500:continue
   if kind=='margin' and f'{market}:{d}' in completed:continue
   jobs.append((kind,market,d,key))
if '--retry-errors' in sys.argv:
 failed_keys={r['request'] for r in state.get('failed',[]) if r['error']!='date not available'}
 jobs=[job for job in jobs if job[3] in failed_keys]
def num(v):
 try:return int(str(v).replace(',','').strip())
 except:return None
def get(job):
 kind,market,d,key=job
 if stop.is_set():return job,None,'paused after rate limit'
 compact=d.strftime('%Y%m%d'); slash=d.strftime('%Y/%m/%d')
 if kind=='flows':url=f'https://www.twse.com.tw/rwd/zh/fund/T86?date={compact}&selectType=ALLBUT0999&response=json' if market=='TWSE' else f'https://www.tpex.org.tw/www/zh-tw/insti/dailyTrade?type=Daily&sect=EW&date={slash}&response=json'
 else:url=f'https://www.twse.com.tw/exchangeReport/MI_MARGN?response=json&selectType=ALL&date={compact}' if market=='TWSE' else f'https://www.tpex.org.tw/www/zh-tw/margin/balance?response=json&date={slash}'
 try:
  raw=json.load(urllib.request.urlopen(url,timeout=18))
  if str(raw.get('date','')).replace('/','')!=compact:
   # A source without a matching report is unresolved, never mark it completed.
   return job,None,'date not available'
  out=[]
  if kind=='flows':
   table=raw if market=='TWSE' else raw.get('tables',[{}])[0]; fields=table.get('fields',[])
   if not table.get('data'):return job,[],None
   idx=[fields.index(k) for k in ['外陸資買賣超股數(不含外資自營商)','投信買賣超股數','自營商買賣超股數','三大法人買賣超股數']] if market=='TWSE' else [4,13,22,23]
   if market=='TPEX' and (len(fields)!=24 or fields[23]!='三大法人買賣超股數合計'):raise ValueError('schema')
   for r in table['data']:
    s=str(r[0]).strip()
    if not s.isdigit() or len(s)!=4:continue
    f,t,dd,total=[num(r[x]) for x in idx]
    if None in [f,t,dd,total]:continue
    if abs(f+t+dd-total)>1:raise ValueError('total mismatch')
    out.append((s,[compact,f,t,market]))
  else:
   for table in raw.get('tables',[]):
    fields=table.get('fields',[])
    if not fields or fields[0]!='代號':continue
    idx=fields.index('今日餘額' if market=='TWSE' else '資餘額')
    for r in table.get('data',[]):
     s=str(r[0]);v=num(r[idx])
     if s.isdigit() and 4<=len(s)<=6 and v is not None and v>=0:out.append((s,{'date':str(d),'value':v}))
  return job,out,None
 except Exception as e:
  if getattr(e,'code',None)==429:stop.set()
  return job,None,str(e)[:100]
 finally:time.sleep(.15)
def save():
 for s,by in flows.items():
  (flowdir/(s+'.json')).write_text(json.dumps({'symbol':s,'unit':'shares','source':'TWSE T86 / TPEx dailyTrade','rows':[by[k] for k in sorted(by)]},separators=(',',':'),ensure_ascii=False))
 margin.update(rows={s:[by[k] for k in sorted(by)] for s,by in margins.items()},completed=sorted(completed),fetchedAt=datetime.datetime.now(datetime.timezone.utc).isoformat())
 years=sorted({row['date'][:4] for rows in margin['rows'].values() for row in rows}); parts=[]
 for year in years:
  name=f'margin-history-{year}.json'; rows={s:[row for row in rs if row['date'].startswith(year)] for s,rs in margin['rows'].items()}; rows={s:rs for s,rs in rows.items() if rs}
  (root/name).write_text(json.dumps({'source':margin.get('source'),'rows':rows},separators=(',',':'),ensure_ascii=False));parts.append('/'+name)
 manifest={**margin,'rows':{},'parts':parts}
 (root/'margin-history.json').write_text(json.dumps(manifest,separators=(',',':'),ensure_ascii=False))
 state.update(empty=sorted(empty),failed=failures,checkedAt=datetime.datetime.now(datetime.timezone.utc).isoformat());statepath.write_text(json.dumps(state,separators=(',',':')))
print('START',len(jobs),'day/market requests',flush=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
 for i,(job,rows,error) in enumerate(pool.map(get,jobs),1):
  kind,market,d,key=job
  if error:failures.append({'request':key,'error':error})
  elif not rows:empty.add(key)
  elif kind=='flows':
   for s,row in rows:flows.setdefault(s,{})[row[0]]=row
  else:
   completed.add(f'{market}:{d}')
   for s,row in rows:margins.setdefault(s,{})[row['date']]=row
  if i%40==0:save();print('PROGRESS',i,len(jobs),'failed',len(failures),flush=True)
save();print('DONE',len(jobs),'failed',len(failures),'flow companies',len(flows),'margin companies',len(margins),flush=True)
