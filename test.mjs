import {shopServer,runtime} from './server.mjs';
import {DatabaseSync} from 'node:sqlite';
import {openStore} from './database.mjs';
import {snapshots,checkCopy} from './snapshots.mjs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes,randomUUID} from 'node:crypto';
import {strict as assert} from 'node:assert';
import {once} from 'node:events';
import {rmSync,writeFileSync} from 'node:fs';
import Shop from './dist/shop.js';
const key=randomBytes(26).toString('hex'), filename=join(tmpdir(),'rs-test-'+randomUUID()+'.sqlite');
let app,origin,cookie='';
async function boot(){
  app=shopServer({key,filename,origin:'http://127.0.0.1:0',railway:true});
  app.listen(0,'127.0.0.1');await once(app,'listening');
  origin='http://127.0.0.1:'+app.address().port;
}
async function api(path,body,expect=200,admin=false){
 const r=await fetch(origin+'/api/'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Origin:origin,...(admin?{cookie}:{})},body:body?JSON.stringify(body):undefined});
 if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];
 const obj=await r.json();assert.equal(r.status,expect,obj.error||path);
 return obj;
}
const owner=()=>api('admin',null,200,true);
const edit=async(op,data,code=200)=>api('manage',{revision:(await owner()).revision,op,data},code,true);
const review=(permission,body)=>api('submit',{op:'review',data:{name:'Test',body,service:'car',score:4,permission}});
try{
 const baseEnv={PORT:'9071',NODE_ENV:'production',RAILWAY_ENVIRONMENT_ID:'test',RAILWAY_PUBLIC_DOMAIN:'test.example.org',RS_ADMIN_KEY:key,RAILWAY_VOLUME_MOUNT_PATH:'/data'};
 const options=runtime(baseEnv);
 assert.equal(options.host,'0.0.0.0');assert.equal(options.origin,'https://test.example.org');assert.equal(options.port,9071);
 for(const name of ['RAILWAY_PUBLIC_DOMAIN','RS_ADMIN_KEY','RAILWAY_VOLUME_MOUNT_PATH']){
   const bad={...baseEnv};delete bad[name];assert.throws(()=>runtime(bad));
 }
 assert.throws(()=>runtime({...baseEnv,RS_ADMIN_KEY:'weak'}));
 assert.throws(()=>runtime({...baseEnv,RS_ORIGIN:'http://test.example.org'}));
 assert.equal(runtime({}).host,'127.0.0.1');
 const old=new DatabaseSync(filename);
 old.exec('CREATE TABLE shop(id INTEGER PRIMARY KEY, data TEXT NOT NULL)');
 const initial=Shop.newStore();
 old.prepare('INSERT INTO shop VALUES(1,?)').run(JSON.stringify(initial));old.close();
 const migrated=openStore(filename,()=>Shop.newStore());
 assert.deepEqual(migrated.read(),initial);assert(migrated.healthy());migrated.db.close();
 await boot();
 assert.deepEqual(await (await fetch(origin+'/healthz')).json(),{status:'ok'});
 assert.equal((await fetch(origin+'/database.mjs')).status,404);
 assert.equal((await fetch(origin+'/api/login',{method:'POST',headers:{origin:'https://other.example.org','Content-Type':'application/json'},body:'{}'})).status,403);
 const range=await fetch(origin+'/assets/demo.mp4',{headers:{range:'bytes=2-11'}});
 assert.equal(range.status,206);assert.equal((await range.arrayBuffer()).byteLength,10);
 console.log('PASS: production settings, missing-volume guard, HTTPS origin, health, video ranges and database migration.');
 assert((await (await fetch(origin)).text()).includes('data-shop="shared"'));
 for(const name of ['site.js','shop.js','admin.js','admin.css','site.css','assets/suv.jpg'])assert.equal((await fetch(origin+'/'+name)).status,200);
 assert.equal((await fetch(origin+'/server.mjs')).status,404);
 await api('admin',null,401);await api('login',{secret:'wrong'},401);await api('login',{secret:key});
 await api('backups',null,401);
 await api('backup',{date:'current'},401);
 const first=await api('backups',null,200,true);
 assert.equal(first.rows.length,1);assert(first.current);assert(!first.failed);
 assert(!JSON.stringify(first).includes(filename));
 await api('backup',{date:'../../shop'},404,true);
 const wrongOrigin=await fetch(origin+'/api/backup',{method:'POST',headers:{cookie,origin:'https://other.example.org','Content-Type':'application/json'},body:'{"date":"current"}'});
 assert.equal(wrongOrigin.status,403);
 let data=await api('shop');assert(!data.bookings);assert.equal((await owner()).bookings.length,0);
 const b={customer:'Test',phone:'9000000000',type:'car',ids:['car','polish'],time:600,day:new Date(Date.now()+172800000).toISOString().slice(0,10)};
 b.estimate=Shop.quote(data,b.type,b.ids);
 const submit=()=>api('submit',{op:'booking',data:b});
 const {id:bid}=await submit();
 await api('submit',{op:'booking',data:{...b,estimate:{...b.estimate,total:1}}},400);
 const {id:bid2}=await submit();await edit('status',{key:'bookings',id:bid,status:'Confirmed'});
 await edit('status',{key:'bookings',id:bid2,status:'Confirmed'},400);
 const {id:privateId}=await review(false,'Customer only'),{id:publicId}=await review(true,'Clean and fast');
 await edit('status',{key:'reviews',id:privateId,status:'Published'},400);
 await edit('status',{key:'reviews',id:publicId,status:'Published'});
 const snapshot=JSON.stringify(await api('shop'));assert(snapshot.includes('Clean and fast')&&!snapshot.includes('Customer only')&&!snapshot.includes(b.phone));
 await edit('status',{key:'reviews',id:publicId,status:'Hidden'});assert(!JSON.stringify(await api('shop')).includes('Clean and fast'));
 await edit('save',{key:'services',...data.services[0],price:400});
 const updated=await api('shop');assert.equal(Shop.quote(updated,b.type,b.ids).total,550);assert.equal((await owner()).bookings[0].total,450);
 await edit('save',{key:'packages',...data.packages[0],saving:75});
 assert.equal(Shop.quote(await api('shop'),b.type,b.ids).total,525);
 await edit('toggle',{key:'services',id:'car'});assert(!(await api('shop')).packages.some(p=>p.type==='car'));
 const {id:svc}=await edit('save',{key:'services',title:['Wax','वैक्स'],description:['Hand applied',''],price:115,type:'car',group:'detail',photo:'car'});
 assert((await api('shop')).services.some(s=>s.id===svc));
 const image=await (await fetch(origin+'/assets/foam.jpg')).arrayBuffer();
 const {id:media}=await edit('save',{key:'gallery',title:['New photo',''],type:'cars',image:'data:image/jpeg;base64,'+Buffer.from(image).toString('base64')});
 assert.equal((await api('shop')).gallery[0].id,media);await edit('move',{key:'gallery',id:media,step:1});
 assert.equal((await api('shop')).gallery[1].id,media);await edit('remove',{key:'gallery',id:media});
 await api('manage',{op:'save',revision:0,data:{}},409,true);
 assert.equal((await api('backups',null,200,true)).current,false);
 const getCopy=async date=>{
   const r=await fetch(origin+'/api/backup',{method:'POST',headers:{cookie,origin,'Content-Type':'application/json'},body:JSON.stringify({date})});
   assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');
   assert.match(r.headers.get('Content-Disposition'),/ridhi-sidhi-\d\d-\d\d-\d{4}\.sqlite/);
   return Buffer.from(await r.arrayBuffer());
 };
 const bytes=await getCopy('current');
 assert(!bytes.includes(key));
 const saved=await api('backups',null,200,true);
 assert(saved.current);
 assert.deepEqual(bytes,await getCopy(saved.rows[0].date));
 const restoredFile=filename+'.restore.sqlite';
 writeFileSync(restoredFile,bytes);
 checkCopy(restoredFile);
 const restored=openStore(restoredFile,()=>{throw Error('Missing data')});
 try{
   assert.deepEqual(restored.read(),await owner());
   let now=Date.parse('2026-12-23T18:29:00Z');
   const rolling=snapshots(restored.db,restoredFile,()=>now);
   rolling.tick();assert.equal(rolling.status().rows[0].date,'2026-12-23');
   now+=120000;rolling.tick();assert.equal(rolling.status().rows[0].date,'2026-12-24');
   for(let i=0;i<9;i++){now+=86400000;rolling.tick()}
   assert.equal(rolling.status().rows.length,7);
   assert.equal(rolling.download('2026-12-23'),undefined);
 }finally{restored.db.close()}
 console.log('PASS: owner-only downloads, origin checks, private records restored to a separate DB, IST rollover and retention.');
 await api('logout',{},200,true);await api('admin',null,401,true);
 await api('backup',{date:'current'},401,true);
 app.close();await once(app,'close');
 await boot();await api('login',{secret:key});
 assert.equal((await owner()).bookings.length,2);
 assert((await api('shop')).services.some(s=>s.id===svc));
 console.log('PASS: customer / owner separation, new booking, price snapshot, status conflict, private and approved reviews, rate, service, package and photo updates, version check, sign out, SQLite restart.');
}finally{
 if(app.listening){app.close();await once(app,'close')}
 for(const file of [filename,filename+'.restore.sqlite']){
   for(const suffix of ['','-wal','-shm'])rmSync(file+suffix,{force:true});
   rmSync(file+'.backups',{recursive:true,force:true});
 }
}
