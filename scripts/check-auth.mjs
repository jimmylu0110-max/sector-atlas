// Google sign-in: token verification, session cookie, identity header stripping.
import assert from 'node:assert/strict';
const {authRoute,withIdentity,readSession,verifyGoogleToken}=await import('../auth-worker.js');
const b64=b=>Buffer.from(b).toString('base64url');
const kp=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...(await crypto.subtle.exportKey('jwk',kp.publicKey)),kid:'k1',alg:'RS256',use:'sig'};
globalThis.fetch=async url=>{if(String(url).includes('googleapis.com/oauth2/v3/certs'))return Response.json({keys:[jwk]});throw Error('unexpected '+url)};
async function token(payload,kid='k1'){const h=b64(JSON.stringify({alg:'RS256',kid,typ:'JWT'})),p=b64(JSON.stringify(payload));const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',kp.privateKey,new TextEncoder().encode(h+'.'+p));return h+'.'+p+'.'+b64(sig)}
const now=Math.floor(Date.now()/1000),good={iss:'https://accounts.google.com',aud:'cid.apps.googleusercontent.com',sub:'1234567890',email:'a@b.com',email_verified:true,name:'Tester',iat:now,exp:now+3600};
assert.equal((await verifyGoogleToken(await token(good),good.aud)).sub,'1234567890');
await assert.rejects(verifyGoogleToken(await token({...good,aud:'other'}),good.aud),/audience/);
await assert.rejects(verifyGoogleToken(await token({...good,exp:now-10}),good.aud),/expired/);
const t=await token(good);await assert.rejects(verifyGoogleToken(t.slice(0,-4)+'AAAA',good.aud),/signature/);
// minimal D1 mock
const store=new Map();const DB={prepare:sql=>({bind:(...a)=>({first:async()=>sql.includes('SELECT')?(store.has('session')?{value:store.get('session')}:null):null,run:async()=>{if(sql.includes('INSERT')&&!store.has('session'))store.set('session',a[0])}}),run:async()=>{},first:async()=>store.has('session')?{value:store.get('session')}:null})};
const env={DB,GOOGLE_CLIENT_ID:good.aud};
const login=await authRoute(new Request('https://site.test/auth/google',{method:'POST',headers:{origin:'https://site.test','content-type':'application/json'},body:JSON.stringify({credential:t})}),env);
assert.equal(login.status,200);const cookie=login.headers.get('set-cookie');assert.match(cookie,/^sa_session=[^;]+; Path=\/; HttpOnly; Secure; SameSite=Lax/);
const value=cookie.split(';')[0];
const s=await readSession(new Request('https://site.test/',{headers:{cookie:value}}),env);assert.equal(s.uid,'google:1234567890');
// cross-site login refused
assert.equal((await authRoute(new Request('https://site.test/auth/google',{method:'POST',headers:{origin:'https://evil.test'},body:'{}'}),env)).status,403);
// identity header: spoofed one removed, verified one added
const anon=await withIdentity(new Request('https://site.test/api/member',{headers:{'oai-authenticated-user-id':'attacker'}}),env);assert.equal(anon.headers.get('oai-authenticated-user-id'),null);
const signed=await withIdentity(new Request('https://site.test/api/member',{headers:{cookie:value,'oai-authenticated-user-id':'attacker'}}),env);assert.equal(signed.headers.get('oai-authenticated-user-id'),'google:1234567890');
// tampered cookie rejected
assert.equal(await readSession(new Request('https://site.test/',{headers:{cookie:value.slice(0,-3)+'xyz'}}),env),null);
assert.equal((await (await authRoute(new Request('https://site.test/auth/me',{headers:{cookie:value}}),env)).json()).email,'a@b.com');
console.log('Google sign-in: verified tokens only, signed session, spoofed identity stripped');
