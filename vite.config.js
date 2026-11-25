import {defineConfig} from 'vite';
import worker from './dist/server/index.js';
const cache=new Map();globalThis.caches={default:{async match(req){return cache.get(req.url)?.clone()},async put(req,res){cache.set(req.url,res.clone())}}};
export default defineConfig({root:'dist/client',publicDir:false,server:{host:'0.0.0.0',allowedHosts:['terminal.local']},plugins:[{name:'worker-api',configureServer(server){server.middlewares.use(async(req,res,next)=>{if(!req.url.startsWith('/api/'))return next();try{const r=await worker.fetch(new Request('http://localhost'+req.url),{});res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))}catch(e){res.writeHead(502,{'Content-Type':'application/json'});res.end(JSON.stringify({error:e.message}))}})}}]});
