// Loopback only. No Cloudflare calls, real credentials or persistent data.
// Test widgets are injected in memory and never included in site/ or the Worker.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {extname} from 'node:path';
import {journalDatabase} from '../../tests/journal-database.js';
import {createJournalApi} from '../site/journal-api.mjs';
import entries from '../../site/journal-ids.json' with {type:'json'};

const port=Number(process.env.PORT || 5508);
const address='127.0.0.1:'+port, origin='http://'+address;
const env={JOURNAL_DB:journalDatabase(),TURNSTILE_SITE_KEY:'preview',TURNSTILE_SECRET_KEY:'preview',
  JOURNAL_ADMIN_TOKEN:randomBytes(32).toString('hex')};
const api=createJournalApi(entries,{equal:timingSafeEqual,verifyToken:async token=>token==='local-review'});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp',
  '.avif':'image/avif','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2'};
const preview=`
  window.turnstile={render:(target,options)=>{queueMicrotask(()=>options.callback('local-review'));return 'mock';},remove(){}};
  window.addEventListener('load',()=>{
    document.title='[Local] '+document.title;
    const main=document.querySelector('.moderation') || document.querySelector('#comments');
    if(!main)return;
    const label=document.createElement('small');
    label.textContent='LOCAL · Demo · No public posts';
    main.prepend(label);
    if(main.matches('.moderation')){
      main.querySelector('input').value=${JSON.stringify(env.JOURNAL_ADMIN_TOKEN)};
      main.querySelector('form').requestSubmit();
    }
  });`;

createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('X-Frame-Options','SAMEORIGIN');
  const end=status=>{res.writeHead(status);res.end();};
  if(req.headers.host!==address || req.headers['sec-fetch-site']==='cross-site')return end(403);
  try{
    let path=new URL(req.url,origin).pathname;
    if(path.startsWith('/api/journal/')){
      const response=await api(new Request(origin+path+new URL(req.url,origin).search,{
        headers:req.headers,method:req.method,...(req.method==='POST'?{body:req,duplex:'half'}:{}),
      }),env);
      res.writeHead(response.status,Object.fromEntries(response.headers));
      res.end(await response.text());
      return;
    }
    if(req.method!=='GET')return end(405);
    if(path==='/review-only.js'){
      res.setHeader('Content-Type','text/javascript');
      res.end(preview);
      return;
    }
    if(path.endsWith('/'))path+='index.html';
    const type=mime[extname(path)];
    if(!type || !/^\/[a-zA-Z0-9_/.\-]+$/.test(path) || path.includes('..') || path.startsWith('//'))return end(404);
    const file=await readFile(new URL('../../site'+path,import.meta.url));
    res.setHeader('Content-Type',type+(type.startsWith('text/')?'; charset=utf-8':''));
    res.end(type==='text/html'?file.toString().replace('</head>','<script src="/review-only.js"></script></head>'):file);
  }catch{end(404);}
}).listen(port,'127.0.0.1',()=>console.log(origin+'/journal/feedback/#comments',origin+'/journal-admin/'));
