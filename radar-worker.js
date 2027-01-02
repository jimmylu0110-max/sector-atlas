/* 每週題材雷達：內容只存在資料庫（radar_issues），不放進 GitHub 或靜態檔。
   會員資格一律由伺服器查（沿用 /api/member 的判斷）：非會員拿不到內容；草稿只有站長看得到，站長按「發布」才公開給會員。 */
const json=(data,status=200,cache='private,no-store')=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':cache}});
const TABLE="CREATE TABLE IF NOT EXISTS radar_issues (issue_date TEXT PRIMARY KEY,status TEXT NOT NULL DEFAULT 'draft',payload TEXT NOT NULL,created_at TEXT NOT NULL,published_at TEXT)";
export async function radarRoute(request,env,ctx,site){
 const url=new URL(request.url);if(url.pathname!=='/api/radar'&&url.pathname!=='/api/radar/publish')return null;
 const publish=url.pathname.endsWith('/publish');
 if(request.method!==(publish?'POST':'GET'))return json({status:'method_not_allowed'},405);
 try{
  await env.DB.prepare(TABLE).run();
  /* 首頁入口用：只回答有沒有已發布的期數，不含內容 */
  if(url.searchParams.has('peek')){const r=await env.DB.prepare("SELECT MAX(issue_date) d FROM radar_issues WHERE status='published'").first();return json({latest:r?.d||null},200,'public,max-age=300')}
  const headers=new Headers();const uid=request.headers.get('oai-authenticated-user-id');if(uid)headers.set('oai-authenticated-user-id',uid);
  const m=await site.fetch(new Request(new URL('/api/member',url),{headers}),env,ctx);
  if(m.status===401)return publish?json({status:'forbidden'},403):json({access:false,signedIn:false});
  if(!m.ok)return json({status:'temporarily_unavailable'},503);
  const sub=(await m.json()).subscription||{},owner=sub.owner===true;
  if(publish){
   if(!owner)return json({status:'forbidden'},403);
   if(request.headers.get('origin')!==url.origin||request.headers.get('content-type')?.split(';')[0]!=='application/json')return json({status:'invalid_origin'},403);
   const body=await request.json().catch(()=>({}));if(!/^\d{4}-\d{2}-\d{2}$/.test(body.date||'')||!['draft','published'].includes(body.status))return json({status:'invalid'},400);
   const r=await env.DB.prepare('UPDATE radar_issues SET status=?,published_at=CASE WHEN ?=\'published\' THEN ? ELSE NULL END WHERE issue_date=?').bind(body.status,body.status,new Date().toISOString(),body.date).run();
   return r.meta?.changes===0?json({status:'not_found'},404):json({status:body.status,date:body.date});
  }
  if(sub.hasAccess!==true)return json({access:false,signedIn:true});
  const where=owner?'':" WHERE status='published'";
  const list=(await env.DB.prepare('SELECT issue_date date,status FROM radar_issues'+where+' ORDER BY issue_date DESC LIMIT 60').all()).results||[];
  const want=url.searchParams.get('date'),pick=want?list.find(x=>x.date===want):list[0];
  const row=pick?await env.DB.prepare('SELECT payload FROM radar_issues WHERE issue_date=?').bind(pick.date).first():null;
  return json({access:true,owner,issues:list,current:pick||null,issue:row?JSON.parse(row.payload):null});
 }catch(e){console.error('radar route failure',e?.message);return json({status:'temporarily_unavailable'},503)}
}
