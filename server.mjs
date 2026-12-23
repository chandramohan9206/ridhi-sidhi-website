// Run with Node.js 24 or later. The local server never serves database files.
import {createServer} from 'node:http';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {openStore} from './database.mjs';
import {snapshots} from './snapshots.mjs';
import {createReadStream} from 'node:fs';
import {isIP} from 'node:net';
import {readFileSync,existsSync,mkdirSync,chownSync,lstatSync} from 'node:fs';
import {join,dirname,resolve,isAbsolute} from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
const here=dirname(fileURLToPath(import.meta.url));
const root=existsSync(join(here,'dist','shop.js'))?join(here,'dist'):here;
const Shop=createRequire(import.meta.url)(join(root,'shop.js'));
const random=()=>randomBytes(32).toString('base64url');
const mime={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',jpg:'image/jpeg',mp4:'video/mp4',svg:'image/svg+xml',ttf:'font/ttf',txt:'text/plain'};
const types=new Set(['booking','review']);
export function shopServer({key,filename,origin,railway=false}){
 if(!key||key.length<20)throw Error('Set an owner key of at least 20 characters.');
 const {db,read,write,healthy}=openStore(filename,()=>Shop.newStore());
 const backups=snapshots(db,filename);
 backups.start();
 const sessions=new Map(), limits=new Map(), secure=origin.startsWith('https://');
 function limited(remote,type,number){
   const minute=Math.floor(Date.now()/60000);
   if(limits.size>4096)for(const [k,c] of limits)if(c.minute!==minute)limits.delete(k);
   const name=remote+'-'+type;
   const prev=limits.get(name);
   if(!prev||prev.minute!==minute)limits.set(name,{minute,n:1});
   else if(++prev.n>number)return true;
   return false;
 }
 const server=createServer(async(req,res)=>{
  const send=(status,data)=>{res.writeHead(status,{'content-type':'application/json;charset=utf-8'});res.end(JSON.stringify(data))};
  if(secure)res.setHeader('Strict-Transport-Security','max-age=31536000');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; media-src 'self'; frame-src https://www.google.com; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  try{
   const path=new URL(req.url,'http://localhost').pathname;
   const expected=origin.endsWith(':0')?origin.slice(0,-1)+server.address().port:origin;
   const host=new URL(expected).host;
   if(path==='/healthz'&&req.method==='GET'&&(req.headers.host===host||railway&&req.headers.host==='healthcheck.railway.app')){
     return healthy()?send(200,{status:'ok'}):send(503,{status:'unavailable'});
   }
   if(req.headers.host!==host)return send(403,{error:'Unexpected host.'});
   if(!path.startsWith('/api/')){
    const f=path==='/'?'index.html':path.slice(1);
    if(!['GET','HEAD'].includes(req.method)||!(/^(index\.html|(?:shop|site|admin)\.js|(?:site|admin)\.css|assets\/[a-zA-Z0-9_-]+\.(?:jpg|mp4|ttf|txt|svg))$/.test(f))||!existsSync(join(root,f)))return send(404,{error:'Not found.'});
    if(f.startsWith('assets/'))res.setHeader('Cache-Control','public, max-age=3600');
    let bytes=readFileSync(join(root,f));
    if(f==='index.html')bytes=Buffer.from(bytes.toString('utf8').replace('<html lang="en-IN">','<html lang="en-IN" data-shop="shared">'));
    const headers={'Content-Type':mime[f.split('.').pop()],'Content-Length':bytes.length};
    if(f.endsWith('.mp4')&&req.headers.range){
      const m=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
      const start=m?Number(m[1]):NaN,end=m?.[2]?Math.min(Number(m[2]),bytes.length-1):bytes.length-1;
      if(!(start>=0&&start<=end))return send(416,{error:'Invalid range.'});
      res.writeHead(206,{...headers,'Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+end+'/'+bytes.length,'Content-Length':end-start+1});
      return res.end(bytes.subarray(start,end+1));
    }
    res.writeHead(200,headers);return res.end(bytes);
   }
   const sid=/(?:^|;\s*)rs_owner=([\w-]+)/.exec(req.headers.cookie||'')?.[1];
   const owner=sessions.get(sid)>Date.now();
   const unauthorized=()=>send(401,{error:'Owner sign-in required.'});
   if(req.method==='GET'){
    if(path==='/api/shop')return send(200,Shop.publicData(read('site')));
    if(path==='/api/admin')return owner?send(200,read()):unauthorized();
    if(path==='/api/backups')return owner?send(200,backups.status()):unauthorized();
    return send(404,{error:'Unknown page.'});
   }
   if(req.method!=='POST'||req.headers.origin!==expected||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return send(403,{error:'Invalid request.'});
   if((path==='/api/manage'||path==='/api/backup')&&!owner)return unauthorized();
   const forwarded=req.headers['x-real-ip'];
   const ip=railway&&typeof forwarded==='string'&&isIP(forwarded)?forwarded:req.socket.remoteAddress;
   if(limited(ip,path==='/api/login'?'login':'write',path==='/api/login'?8:owner?160:24))return send(429,{error:'Too many requests. Please wait a minute.'});
   let body=[],size=0;
   for await(const chunk of req){
    size+=chunk.length;
    if(size>(owner?850000:22000))return send(413,{error:'Request too large.'});
    body.push(chunk);
   }
   let input;
   try{input=JSON.parse(Buffer.concat(body).toString('utf8'))}catch{return send(400,{error:'Invalid data.'})}
   if(!input||typeof input!=='object')return send(400,{error:'Invalid request.'});
   const cookie=(value,age)=>res.setHeader('Set-Cookie','rs_owner='+value+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age+(secure?'; Secure':''));
   if(path==='/api/login'){
    const actual=Buffer.from(typeof input.secret==='string'?input.secret:''),wanted=Buffer.from(key);
    if(actual.length!==wanted.length||!timingSafeEqual(actual,wanted))return send(401,{error:'Check the access key.'});
    for(const [k,v] of sessions)if(v<=Date.now())sessions.delete(k);
    sessions.delete(sid);
    const token=random();sessions.set(token,Date.now()+28800000);
    cookie(token,28800);return send(200,{ok:true});
   }
   if(path==='/api/logout'){sessions.delete(sid);cookie('',0);return send(200,{ok:true})}
   if(path==='/api/backup'){
     if(limited(ip,'backup',10))return send(429,{error:'Wait a minute before downloading another copy.'});
     let file;
     try{file=backups.download(input.date)}
     catch{return send(503,{error:'Unable to make a copy. Check available storage.'})}
     if(!file)return send(404,{error:'Copy unavailable. Refresh the dashboard.'});
     const name='ridhi-sidhi-'+file.date.split('-').reverse().join('-')+'.sqlite';
     res.setHeader('Content-Type','application/octet-stream');
     res.setHeader('Content-Disposition','attachment; filename="'+name+'"');
     const stream=createReadStream(file.path);
     stream.on('error',()=>res.destroy());
     res.on('close',()=>stream.destroy());
     stream.pipe(res);
     return;
   }
   const admin=path==='/api/manage';
   if(!admin&&(path!=='/api/submit'||!types.has(input.op)))return send(403,{error:'Unsupported request.'});
   db.exec('BEGIN IMMEDIATE');
   let state,id;
   try{
    state=read(admin?'owner':'submit');
    if(admin&&state.revision!==input.revision){
      db.exec('ROLLBACK');return send(409,{error:'A newer update is available. Refresh the dashboard before saving.'});
    }
    try{id=Shop.mutate(state,input.op,input.data,admin)}
    catch(err){db.exec('ROLLBACK');return send(400,{error:err.message})}
    state.revision++;
    write(state,input.op,input.data,id);
    db.exec('COMMIT');
   }catch(e){db.exec('ROLLBACK');throw e}
   return send(200,admin?{state,id}:{id});
  }catch(err){if(!res.headersSent)send(500,{error:'Could not process the request.'});else res.end()}
 });
 server.on('close',()=>{backups.stop();db.close()});
 return server;
}
export function runtime(env){
 const port=Number(env.PORT||3000);
 const railway=!!env.RAILWAY_ENVIRONMENT_ID||!!env.RAILWAY_PROJECT_ID;
 const production=railway||env.NODE_ENV==='production'||!!env.RS_ORIGIN;
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid PORT.');
 const origin=env.RS_ORIGIN||(env.RAILWAY_PUBLIC_DOMAIN?'https://'+env.RAILWAY_PUBLIC_DOMAIN:'http://127.0.0.1:'+port);
 if(production){
   if(!origin.startsWith('https://')||new URL(origin).origin!==origin)
     throw Error('Generate a public HTTPS domain or set RS_ORIGIN to the exact HTTPS origin.');
   if(!env.RS_ADMIN_KEY||env.RS_ADMIN_KEY.length<32||env.RS_ADMIN_KEY.length>256||env.RS_ADMIN_KEY.includes('${{'))
     throw Error('Set RS_ADMIN_KEY to a private random value of 32 to 256 characters.');
   if(railway&&(!env.RAILWAY_VOLUME_MOUNT_PATH||env.RAILWAY_VOLUME_MOUNT_PATH!=='/data'))
     throw Error('Mount a persistent Railway volume at /data before starting the service.');
   if(!railway&&(!env.RS_DATA_DIR||!isAbsolute(env.RS_DATA_DIR)))
     throw Error('Set RS_DATA_DIR to an absolute persistent directory.');
 }
 const base=railway?env.RAILWAY_VOLUME_MOUNT_PATH:env.RS_DATA_DIR;
 const dir=base?join(base,'ridhi-sidhi'):join(homedir(),'.ridhi-sidhi');
 if(resolve(dir).startsWith(resolve(root)))throw Error('Keep shop data outside the public site.');
 return {port,railway,production,dir,origin,key:env.RS_ADMIN_KEY||random(),host:production?'0.0.0.0':'127.0.0.1'};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const config=runtime(process.env);
 const {dir,port,host,origin}=config;
 process.umask(0o077);
 mkdirSync(dir,{recursive:true,mode:0o700});
 if(lstatSync(dir).isSymbolicLink())throw Error('Use a dedicated database directory.');
 if(process.env.RS_CONTAINER==='1'&&process.getuid?.()===0){
   chownSync(dir,1000,1000);
   process.setgroups([]);process.setgid(1000);process.setuid(1000);
 }
 const server=shopServer({...config,filename:join(dir,'shop.sqlite')});
 server.listen(port,host,()=>{
   console.log('Ridhi Sidhi',origin);
   if(!config.production&&!process.env.RS_ADMIN_KEY)console.log('Local owner key for this run (keep private):',config.key);
 });
 const close=()=>server.close();
 process.once('SIGTERM',close);process.once('SIGINT',close);
}
