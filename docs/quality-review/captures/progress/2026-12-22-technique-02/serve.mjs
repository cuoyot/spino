import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const directory=resolve(process.argv[2]);
const pages=new Set(['index.html','technique.html','snapshot.html','layouts.html']);
const server=createServer(async (req,res)=>{
  try {
    const url=new URL(req.url,'http://127.0.0.1');
    const name=url.pathname.slice(1)||'index.html';
    const sample=/^arcade-grand\/[A-G]b?[2-5]\.mp3$/.test(name);
    if(!pages.has(name)&&!sample){res.writeHead(404).end();return;}
    const body=await readFile(resolve(sample?'public':directory,name));
    res.writeHead(200,{'Content-Type':sample?'audio/mpeg':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    res.end(body);
  }catch{res.writeHead(404).end();}
});
server.listen(5527,'127.0.0.1',()=>console.log('SPino review at http://127.0.0.1:5527/?section=technique'));
