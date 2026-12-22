// Google sign-in for the independent host.
// The browser gets a Google ID token (Google Identity Services), the server verifies it against
// Google's public keys and issues its own signed session cookie. Every request is then forwarded
// to the site with the verified member id; any identity header sent by a browser is removed.
const enc=new TextEncoder(),dec=new TextDecoder();
const b64u={
 enc:bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),
 dec:str=>Uint8Array.from(atob(str.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((str.length+3)%4)),c=>c.charCodeAt(0))
};
const COOKIE='sa_session',SESSION_DAYS=180;
const json=(data,status=200,extra={})=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'private, no-store',...extra}});
let jwksCache=null,secretCache=null;
async function sessionKey(env){
 if(secretCache)return secretCache;
 let secret=env.SESSION_SECRET||null;
 if(!secret){await env.DB.prepare('CREATE TABLE IF NOT EXISTS auth_secrets (name TEXT PRIMARY KEY, value TEXT NOT NULL)').run();
  const row=await env.DB.prepare("SELECT value FROM auth_secrets WHERE name='session'").first();
  if(row)secret=row.value;else{secret=b64u.enc(crypto.getRandomValues(new Uint8Array(32)));await env.DB.prepare("INSERT INTO auth_secrets(name,value) VALUES('session',?) ON CONFLICT(name) DO NOTHING").bind(secret).run();secret=(await env.DB.prepare("SELECT value FROM auth_secrets WHERE name='session'").first()).value}}
 secretCache=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);return secretCache;
}
async function signSession(env,payload){const body=b64u.enc(enc.encode(JSON.stringify(payload)));const sig=await crypto.subtle.sign('HMAC',await sessionKey(env),enc.encode(body));return body+'.'+b64u.enc(sig)}
export async function readSession(request,env){
 const cookie=request.headers.get('cookie')||'',m=cookie.match(new RegExp('(?:^|;\\s*)'+COOKIE+'=([^;]+)'));if(!m)return null;
 const [body,sig]=m[1].split('.');if(!body||!sig)return null;
 try{if(!await crypto.subtle.verify('HMAC',await sessionKey(env),b64u.dec(sig),enc.encode(body)))return null;const p=JSON.parse(dec.decode(b64u.dec(body)));return p.exp>Date.now()&&/^google:\d+$/.test(p.uid)?p:null}catch{return null}
}
async function googleKey(kid){
 if(!jwksCache||Date.now()-jwksCache.at>3600000||!jwksCache.keys.some(k=>k.kid===kid)){const r=await fetch('https://www.googleapis.com/oauth2/v3/certs');if(!r.ok)throw Error('google keys unavailable');jwksCache={at:Date.now(),keys:(await r.json()).keys||[]}}
 const jwk=jwksCache.keys.find(k=>k.kid===kid);if(!jwk)throw Error('unknown key');
 return crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
}
export async function verifyGoogleToken(token,clientId,now=Date.now()){
 const parts=String(token||'').split('.');if(parts.length!==3)throw Error('malformed token');
 const header=JSON.parse(dec.decode(b64u.dec(parts[0]))),payload=JSON.parse(dec.decode(b64u.dec(parts[1])));
 if(header.alg!=='RS256')throw Error('unexpected algorithm');
 const ok=await crypto.subtle.verify('RSASSA-PKCS1-v1_5',await googleKey(header.kid),b64u.dec(parts[2]),enc.encode(parts[0]+'.'+parts[1]));if(!ok)throw Error('bad signature');
 if(payload.aud!==clientId)throw Error('wrong audience');
 if(!['accounts.google.com','https://accounts.google.com'].includes(payload.iss))throw Error('wrong issuer');
 if(!(payload.exp*1000>now)||payload.iat*1000>now+300000)throw Error('expired');
 if(!payload.sub||payload.email_verified===false)throw Error('unverified account');
 return payload;
}
function cookieHeader(value,maxAge){return `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`}
// Returns a Response for /auth/* routes, or null.
export async function authRoute(request,env){
 const url=new URL(request.url);if(!url.pathname.startsWith('/auth/'))return null;
 const clientId=env.GOOGLE_CLIENT_ID||'';
 if(url.pathname==='/auth/config')return json({clientId:clientId||null});
 if(url.pathname==='/auth/me'){const s=await readSession(request,env);return json(s?{signedIn:true,email:s.email,name:s.name,picture:s.picture}:{signedIn:false})}
 if(url.pathname==='/auth/logout'&&request.method==='POST')return new Response(null,{status:204,headers:{'set-cookie':cookieHeader('',0),'cache-control':'no-store'}});
 if(url.pathname==='/auth/logout')return new Response(null,{status:303,headers:{location:'/','set-cookie':cookieHeader('',0),'cache-control':'no-store'}});
 if(url.pathname==='/auth/google'){
  if(request.method!=='POST')return json({status:'method_not_allowed'},405);
  if(request.headers.get('origin')!==url.origin)return json({status:'invalid_origin'},403);
  if(!clientId)return json({status:'not_configured',message:'Google 登入尚未設定用戶端 ID'},503);
  try{const {credential}=await request.json(),g=await verifyGoogleToken(credential,clientId);
   const session={uid:'google:'+g.sub,email:g.email||'',name:g.name||g.email||'',picture:g.picture||'',exp:Date.now()+SESSION_DAYS*864e5};
   const value=await signSession(env,session);
   return json({status:'ok',email:session.email,name:session.name},200,{'set-cookie':cookieHeader(value,SESSION_DAYS*86400)});
  }catch(e){return json({status:'invalid_token',message:String(e?.message||e)},401)}
 }
 return json({status:'not_found'},404);
}
// Forward with the verified identity only.
export async function withIdentity(request,env){
 const headers=new Headers(request.headers);headers.delete('oai-authenticated-user-id');
 const s=await readSession(request,env);if(s)headers.set('oai-authenticated-user-id',s.uid);
 return new Request(request,{headers});
}
