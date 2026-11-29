// Build a faster production page: one JS bundle + two CSS bundles (head / body, keeping cascade order).
// Source of truth stays dist/client/index.html; output is dist/client/index.bundled.html (served for "/").
// No minifier is downloaded: Cloudflare already compresses responses; bundling removes ~115 separate requests.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {execFileSync} from 'node:child_process';
const dir='dist/client',src=fs.readFileSync(path.join(dir,'index.html'),'utf8'),bodyAt=src.indexOf('<body');
const hash=t=>crypto.createHash('sha1').update(t).digest('hex').slice(0,10);
const file=u=>path.join(dir,u.replace(/^\//,'').split('?')[0]);
const linkRe=/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>|<link\b[^>]*href="([^"]+)"[^>]*rel="stylesheet"[^>]*>/g,scriptRe=/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/g;
const local=u=>!/^(https?:)?\/\//.test(u);
const links=[...src.matchAll(linkRe)].map(m=>({tag:m[0],url:m[1]||m[2],at:m.index})).filter(l=>local(l.url));
const scripts=[...src.matchAll(scriptRe)].map(m=>({tag:m[0],url:m[1],at:m.index})).filter(s=>local(s.url));
for(const x of [...links,...scripts])if(!fs.existsSync(file(x.url)))throw Error('missing '+x.url);
const css=group=>group.map(l=>`/* ${l.url} */\n`+fs.readFileSync(file(l.url),'utf8')).join('\n');
const headLinks=links.filter(l=>l.at<bodyAt),bodyLinks=links.filter(l=>l.at>bodyAt);
// 每個檔案仍以「獨立的 classic script」執行（和原本分檔相同的作用域與錯誤隔離），只是一次下載。
const sources=scripts.map(s=>[s.url.split('?')[0],fs.readFileSync(file(s.url),'utf8')]);
const js=`(()=>{const here=document.currentScript,files=${JSON.stringify(sources).replace(/<\/script/gi,'<\\/script')};for(const [name,code] of files){const s=document.createElement('script');s.text=code+'\\n//# sourceURL='+name;here.parentNode.insertBefore(s,here)}})();`;
const tmp=path.join(process.env.RUNNER_TEMP||'/tmp','atlas-bundle-check.js');fs.writeFileSync(tmp,js);execFileSync(process.execPath,['--check',tmp]);
for(const f of fs.readdirSync(dir))if(/^(app|head|body)\.[0-9a-f]{10}\.(js|css)$/.test(f))fs.rmSync(path.join(dir,f));
const out=(name,ext,text)=>{const f=`${name}.${hash(text)}.${ext}`;fs.writeFileSync(path.join(dir,f),text);return '/'+f};
const jsUrl=out('app','js',js),headUrl=headLinks.length?out('head','css',css(headLinks)):null,bodyUrl=bodyLinks.length?out('body','css',css(bodyLinks)):null;
const first={head:true,body:true,js:true};
let html=src.replace(linkRe,(tag,a,b,offset)=>{const u=a||b;if(!local(u))return tag;const k=offset>bodyAt?'body':'head';if(first[k]){first[k]=false;return `<link rel="stylesheet" href="${k==='body'?bodyUrl:headUrl}">`}return ''});
html=html.replace(scriptRe,(tag,u)=>{if(!local(u))return tag;if(first.js){first.js=false;return `<script src="${jsUrl}"></script>`}return ''});
fs.writeFileSync(path.join(dir,'index.bundled.html'),html);
console.log(JSON.stringify({scripts:scripts.length,css:links.length,js:jsUrl,jsKB:Math.round(js.length/1024),headCss:headUrl,bodyCss:bodyUrl,htmlKB:Math.round(html.length/1024)}));
