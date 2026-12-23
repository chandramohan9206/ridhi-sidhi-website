import { DatabaseSync } from 'node:sqlite';

// Keep the price list and each request separate. Public reads never load bookings.
export function openStore(filename, initial) {
  const db = new DatabaseSync(filename);
  db.exec(`PRAGMA busy_timeout=5000;
   PRAGMA journal_mode=WAL;
   PRAGMA synchronous=FULL;
   CREATE TABLE IF NOT EXISTS shop (id INTEGER PRIMARY KEY, data TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS appointments (id TEXT PRIMARY KEY, data TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS reviews (id TEXT PRIMARY KEY, data TEXT NOT NULL);`);
  const tables={bookings:'appointments',reviews:'reviews'};
  const load=db.prepare('SELECT data FROM shop WHERE id=1');
  const replace=db.prepare('INSERT INTO shop(id,data) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data');
  const update=db.prepare("UPDATE shop SET data=json_set(data, '$.revision', ?) WHERE id=1");
  const access=Object.fromEntries(Object.entries(tables).map(([name,table])=>[name,{
    save:db.prepare('INSERT INTO '+table+'(id,data) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data'),
    remove:db.prepare('DELETE FROM '+table+' WHERE id=?'),
    read:db.prepare('SELECT data FROM '+table+' ORDER BY rowid DESC')
  }]));
  const approved=db.prepare("SELECT data FROM reviews WHERE json_extract(data,'$.status')='Published' AND json_extract(data,'$.permission')=1 ORDER BY rowid DESC");
  db.exec('BEGIN IMMEDIATE');
  try {
    const row=load.get();
    const source=row?JSON.parse(row.data):initial();
    // A copy of the previous single-row database can be upgraded in place.
    if(!row||Array.isArray(source.bookings)||Array.isArray(source.reviews)){
      for(const [name,ops] of Object.entries(access)){
        for(const item of (source[name]||[]).slice().reverse())ops.save.run(item.id,JSON.stringify(item));
        delete source[name];
      }
      replace.run(JSON.stringify(source));
    }
    db.exec('COMMIT');
  }catch(err){db.exec('ROLLBACK');db.close();throw err}
  const parsed=stmt=>stmt.all().map(row=>JSON.parse(row.data));
  const read=(scope='owner')=>{
    const catalog=JSON.parse(load.get().data);
    return {...catalog,bookings:scope==='owner'?parsed(access.bookings.read):[],
            reviews:scope==='owner'?parsed(access.reviews.read):scope==='site'?parsed(approved):[]};
  };
  function write(state,action,record,result) {
    const key=['booking','walkin'].includes(action)?'bookings':action==='review'?'reviews':record.key;
    if(key==='bookings'||key==='reviews'){
      const id=result||record.id;
      const item=state[key].find(row=>row.id===id);
      if(item)access[key].save.run(item.id,JSON.stringify(item));
      else access[key].remove.run(id);
      update.run(state.revision);
    }else{
      const {bookings,reviews,...catalog}=state;
      replace.run(JSON.stringify(catalog));
    }
  }
  const ready=db.prepare('SELECT id FROM shop WHERE id=1');
  return {db,read,write,healthy:()=>ready.get()?.id===1};
}
