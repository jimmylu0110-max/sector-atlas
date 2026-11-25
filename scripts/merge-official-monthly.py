"""Merge downloaded TWSE/TPEx all-company monthly releases (NT$ thousand)."""
import json,sys,calendar,datetime,pathlib
root=pathlib.Path(__file__).resolve().parents[1]
p=root/'dist/client/monthly-revenue.json';out=json.loads(p.read_text());updated=set()
for name in sys.argv[1:]:
 rows=json.load(open(name))
 for r in rows:
  symbol=r['公司代號'];period=str(r['資料年月']);year=int(period[:-2])+1911;month=int(period[-2:]);date=f'{year}-{month:02d}-{calendar.monthrange(year,month)[1]}'
  export=r['出表日期'];export=f'{int(export[:-4])+1911}-{export[-4:-2]}-{export[-2:]}'
  num=lambda key:float(str(r[key]).replace(',','')) if str(r.get(key,'')).replace(',','').strip() not in ('','-','--') else None
  value=num('營業收入-當月營收')
  if value is None:continue
  entry={'date':date,'sourceExportDate':export,'currency':'TWD','revenue':value/100000,'mom':num('營業收入-上月比較增減(%)'),'yoy':num('營業收入-去年同月增減(%)'),'source':'TWSE/TPEx 官方月營收（原始單位千元）'}
  by={v['date']:v for v in out['rows'].get(symbol,[])};entry['sourceDate']=by.get(date,{}).get('sourceDate');by[date]=entry;out['rows'][symbol]=[by[d] for d in sorted(by)];updated.add(symbol)
out['fetchedAt']=datetime.datetime.now(datetime.timezone.utc).isoformat();out['source']='TWSE/TPEx official monthly releases + FinMind history';p.write_text(json.dumps(out,ensure_ascii=False))
directory=json.loads((root/'dist/client/stock-directory.json').read_text());symbols={r['symbol'] for r in directory['rows']};covered=symbols&updated
print(json.dumps({'officialUpdated':len(updated),'directory':len(symbols),'covered':len(covered),'notInOfficialRelease':sorted(symbols-updated)},ensure_ascii=False))
