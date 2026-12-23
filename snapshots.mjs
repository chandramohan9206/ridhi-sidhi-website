import {DatabaseSync} from 'node:sqlite';
import {mkdirSync, readdirSync, statSync, statfsSync, renameSync, unlinkSync, chmodSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';

const MiB=1024**2, day=86400000;
const dayIST=ms=>new Date(ms+19800000).toISOString().slice(0,10);
const pattern=/^shop-(\d{4}-\d{2}-\d{2})\.sqlite$/;

// Validate a complete, standalone copy before publishing it to the backup list.
export function checkCopy(path){
  const copy=new DatabaseSync(path,{readOnly:true});
  try{
    if(copy.prepare('PRAGMA quick_check').get().quick_check!=='ok')throw Error('Incomplete database copy');
    const data=JSON.parse(copy.prepare('SELECT data FROM shop WHERE id=1').get().data);
    if(![data.services,data.packages,data.gallery].every(Array.isArray))throw Error('Missing shop data');
    for(const table of ['appointments','reviews']){
      if(copy.prepare('SELECT count(*) AS n FROM '+table+' WHERE NOT json_valid(data)').get().n)throw Error('Incomplete records');
    }
    return data.revision;
  }finally{copy.close()}
}

export function snapshots(db,filename,now=Date.now){
  const folder=filename+'.backups';
  const revision=db.prepare("SELECT json_extract(data,'$.revision') AS n FROM shop WHERE id=1");
  let saved=-1, savedDay='', failed=false, timer;
  function directory(){
    mkdirSync(folder,{mode:0o700,recursive:true});
  }
  function copies(){
    directory();
    return readdirSync(folder).filter(file=>pattern.test(file)).sort().reverse().map(file=>{
      const path=join(folder,file),{size,mtimeMs}=statSync(path);
      return {path,date:pattern.exec(file)[1],size,updated:Math.floor(mtimeMs)};
    });
  }
  function prune(){
    let total=0;
    const oldest=dayIST(now()-6*day);
    for(const [i,row] of copies().entries()){
      if(i>0&&(row.date<oldest||i>=7||total+row.size>96*MiB))unlinkSync(row.path);
      else total+=row.size;
    }
  }
  function save(){
    directory();
    const date=dayIST(now()),path=join(folder,'shop-'+date+'.sqlite');
    const temp=join(folder,'.writing-'+randomUUID()+'.sqlite');
    const size=db.prepare('PRAGMA page_count').get().page_count*db.prepare('PRAGMA page_size').get().page_size;
    const disk=statfsSync(folder);
    if(size>48*MiB||disk.bavail*disk.bsize<size+64*MiB)throw Error('Insufficient backup space');
    try{
      db.prepare('VACUUM INTO ?').run(temp);
      chmodSync(temp,0o600);
      const copyRevision=checkCopy(temp);
      renameSync(temp,path);
      saved=copyRevision;savedDay=date;
      prune();
      failed=false;
    }finally{rmSync(temp,{force:true})}
  }
  function tick(){
    try{
      if(saved!==revision.get().n||savedDay!==dayIST(now())||failed||
         !copies().some(copy=>copy.date===savedDay))save();
    }catch{failed=true;console.error('Shop backup failed. Check storage and file permissions.')}
  }
  function status(){
    try{
      const rows=copies().map(({date,size,updated})=>({date,size,updated}));
      return {rows,failed,current:!failed&&rows.length>0&&saved===revision.get().n&&savedDay===dayIST(now())};
    }catch{return {rows:[],failed:true,current:false}}
  }
  function download(date){
    if(date==='current'){
      tick();
      if(failed)throw Error('Backup unavailable');
      date=savedDay;
    }
    return copies().find(row=>row.date===date);
  }
  function start(){
    try{
      directory();
      // Only unfinished copies belonging to this single-instance service.
      for(const f of readdirSync(folder))if(/^\.writing-[0-9a-f-]{36}\.sqlite$/.test(f))unlinkSync(join(folder,f));
    }catch{failed=true}
    tick();
    if(!failed)console.info('Shop recovery copy verified. Checking for changes every five minutes.');
    timer=setInterval(tick,5*60*1000);
    timer.unref();
  }
  return {start,stop:()=>clearInterval(timer),status,tick,download};
}
