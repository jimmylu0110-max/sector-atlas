"""Official company milestones and dated news candidates, with explicit coverage."""
import json,pathlib,datetime,urllib.request,urllib.parse,concurrent.futures,xml.etree.ElementTree as ET,email.utils,time
root=pathlib.Path(__file__).resolve().parents[1];dest=root/'dist/client';directory=json.loads((dest/'stock-directory.json').read_text())['rows'];symbols={r['symbol'] for r in directory};profiles={}
def date(raw):
 s=str(raw).strip().replace('/','').replace('-','')
 if len(s)==7:s=str(int(s[:3])+1911)+s[3:]
 try:return datetime.datetime.strptime(s,'%Y%m%d').date().isoformat()
 except:return None
for market,file,url in [('TWSE','/tmp/company-profile-tw.json','https://openapi.twse.com.tw/v1/opendata/t187ap03_L'),('TPEx','/tmp/company-profile-otc.json','https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap03_O')]:
 try:raw=json.load(urllib.request.urlopen(url,timeout=30))
 except Exception:
  if pathlib.Path(file).exists():raw=json.load(open(file))
  else:raise
 for r in raw:
  s=r.get('公司代號',r.get('SecuritiesCompanyCode'))
  if s not in symbols:continue
  profiles[s]={'name':r.get('公司名稱',r.get('CompanyName')),'founded':date(r.get('成立日期',r.get('DateOfIncorporation'))),'listed':date(r.get('上市日期',r.get('DateOfListing'))),'market':market,'website':r.get('網址',r.get('WebAddress','')).replace('\\u3000','').strip(),'sourceDate':date(r.get('出表日期',r.get('Date'))),'source':url}
(dest/'company-history.json').write_text(json.dumps({'rows':profiles,'coverage':{'scope':len(symbols),'covered':len(profiles),'missing':sorted(symbols-profiles.keys())}},ensure_ascii=False,separators=(',',':')))
print('PROFILES',len(profiles),'of',len(symbols),flush=True)
out=dest/'company-events.json';old=json.loads(out.read_text()) if out.exists() else {'rows':{}};rows=old['rows'];now=datetime.datetime.now(datetime.timezone.utc)
def get(co):
 s=co['symbol'];name=co['name'];prev=rows.get(s)
 if prev and prev.get('status')=='ok' and prev.get('fetchedAt','')[:10]==now.date().isoformat():return s,prev
 url='https://news.google.com/rss/search?'+urllib.parse.urlencode({'q':'"'+name+'" '+s+' when:30d','hl':'zh-TW','gl':'TW','ceid':'TW:zh-Hant'})
 try:
  raw=urllib.request.urlopen(url,timeout=20).read();tree=ET.fromstring(raw);news=[];seen=set()
  for item in tree.findall('./channel/item'):
   title=item.findtext('title') or '';link=item.findtext('link') or '';published=email.utils.parsedate_to_datetime(item.findtext('pubDate') or '')
   if name not in title or title in seen or not 0<=(now-published).total_seconds()<=30*86400 or not link.startswith('https://'):continue
   seen.add(title);news.append({'title':title,'source':link,'publisher':item.findtext('source') or '', 'date':published.astimezone(datetime.timezone(datetime.timedelta(hours=8))).date().isoformat(),'time':int(published.timestamp()*1000)})
  return s,{'status':'ok','rows':sorted(news,key=lambda x:x['time'],reverse=True)[:12],'fetchedAt':now.isoformat(),'source':'Google News RSS，標題搜尋候選；非已核實漲跌原因'}
 except Exception as e:return s,{'status':'unavailable','rows':prev.get('rows',[]) if prev else [],'fetchedAt':now.isoformat(),'error':type(e).__name__}
 finally:time.sleep(.2)
with concurrent.futures.ThreadPoolExecutor(max_workers=40) as pool:
 for i,(symbol,data) in enumerate(pool.map(get,directory),1):
  rows[symbol]=data
  if i%100==0 or i==len(directory):
   stats={'scope':len(symbols),'checked':len(rows),'ok':sum(v['status']=='ok' for v in rows.values()),'withEvents':sum(bool(v['rows']) for v in rows.values())}
   out.write_text(json.dumps({'rows':rows,'coverage':stats,'fetchedAt':now.isoformat()},ensure_ascii=False,separators=(',',':')));print(stats,flush=True)
