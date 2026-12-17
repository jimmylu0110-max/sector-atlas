"""Backfill whole-market official daily balances; retryable, never invent missing days."""
import json,datetime,urllib.request,concurrent.futures,pathlib,time
root=pathlib.Path(__file__).resolve().parents[1];out=root/'dist/client/margin-history.json'
old=json.loads(out.read_text()) if out.exists() else {'rows':{},'completed':[]}
for part in old.get('parts',[]):
 for symbol,rows in json.loads((out.parent/part.lstrip('/')).read_text()).get('rows',{}).items():
  old['rows'].setdefault(symbol,[]).extend(rows)
completed=set(old.get('completed',[]));failed=[]
end=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).date();start=max(datetime.date(2025,1,1),end-datetime.timedelta(days=400))
def get(job):
 market,d=job;k=market+':'+str(d)
 if k in completed:return k,None,None
 url=('https://www.twse.com.tw/exchangeReport/MI_MARGN?response=json&selectType=ALL&date='+d.strftime('%Y%m%d')) if market=='TWSE' else ('https://www.tpex.org.tw/www/zh-tw/margin/balance?response=json&date='+d.strftime('%Y/%m/%d'))
 for attempt in range(2):
  try:
   data=json.load(urllib.request.urlopen(url,timeout=25));rows=[]
   if not data.get('tables'):return k,[],None
   if data.get('date')!=d.strftime('%Y%m%d'):raise ValueError('date mismatch')
   for table in data.get('tables',[]):
    f=table.get('fields',[])
    if not f or f[0]!='代號':continue
    idx=f.index('今日餘額') if market=='TWSE' else f.index('資餘額')
    for r in table.get('data',[]):
     if not r[0].isdigit() or not 4<=len(r[0])<=6:continue
     raw=str(r[idx]).replace(',','').strip()
     if raw.isdigit():rows.append((r[0],{'date':str(d),'value':int(raw)}))
   return k,rows,None
  except Exception as e:
   if attempt: return k,None,type(e).__name__
jobs=[(m,start+datetime.timedelta(days=i)) for i in range((end-start).days+1) if (start+datetime.timedelta(days=i)).weekday()<5 for m in ['TWSE','TPEX']]
by={s:{r['date']:r for r in rows} for s,rows in old['rows'].items()}
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
 for i,(k,rows,error) in enumerate(pool.map(get,jobs)):
  if error:failed.append({'request':k,'error':error})
  elif rows is not None:
   # 只有拿到完整表格才算完成（上市約 1,000 檔以上、上櫃約 500 檔以上有融資）；資料還沒公布或只回一部分，下次再補。
   if len(rows)>=(400 if k.startswith('TWSE') else 200):completed.add(k)
   for symbol,row in rows:by.setdefault(symbol,{})[row['date']]=row
  if i%50==0:print(i,len(jobs),len(by),len(failed),flush=True)
  if i%50==0 or i==len(jobs)-1:
   result={'source':'TWSE MI_MARGN / TPEx margin balance','unit':'張','fetchedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'rows':{s:sorted(v.values(),key=lambda r:r['date']) for s,v in by.items()},'completed':sorted(completed),'failed':failed}
   years=sorted({r['date'][:4] for rows in result['rows'].values() for r in rows});parts=[]
   for year in years:
    name=f'margin-history-{year}.json';rows={s:[r for r in rs if r['date'].startswith(year)] for s,rs in result['rows'].items()};rows={s:rs for s,rs in rows.items() if rs}
    (out.parent/name).write_text(json.dumps({'source':result['source'],'rows':rows},ensure_ascii=False,separators=(',',':')));parts.append('/'+name)
   result.update(rows={},parts=parts)
   out.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')))
print('DONE',len(by),'symbols',sum(map(len,by.values())),'rows',len(failed),'failed',flush=True)
