import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
const rootArg=process.argv.indexOf('--root');
const root=rootArg>=0?path.resolve(process.argv[rootArg+1])+path.sep:fileURLToPath(new URL('../dist/',import.meta.url));
const arg=process.argv.indexOf('--port');const port=arg>=0?Number(process.argv[arg+1]):4173;
const url=`http://127.0.0.1:${port}`;
const open=()=>{if(!process.argv.includes('--no-open'))spawn('open',['-a','Microsoft Edge',url],{stdio:'ignore'});};
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff':'font/woff','.woff2':'font/woff2','.json':'application/json','.glb':'model/gltf-binary'};
const server=http.createServer(async(req,res)=>{
 try{const pathname=decodeURIComponent(new URL(req.url,url).pathname);const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));if(!file.startsWith(root)){res.writeHead(403);res.end('Forbidden');return;}const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(data);}catch{res.writeHead(404);res.end('File not found');}
});
server.on('error',async error=>{if(error.code==='EADDRINUSE'){try{const response=await fetch(url);const html=await response.text();if(html.includes('Lakeside Pavilion')){console.log(`Viewer is already running: ${url}`);open();return;}}catch{}console.error(`Port ${port} is in use. Run with --port 4174 to choose another port.`);}else console.error(error.message);process.exitCode=1;});
try{if(rootArg<0)await fs.access(path.join(root,'index.html'));server.listen(port,'127.0.0.1',()=>{console.log(`Lakeside Pavilion is ready: ${url}\nKeep this window open. Press Control-C to stop.`);open();});}catch{console.error('Built viewer missing. Run npm install and npm run build in this folder first.');process.exitCode=1;}
