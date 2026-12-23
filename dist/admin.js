"use strict";
(()=>{
const dialog=$('#admin'),main=$('#admin-main'),side=$('#admin-sidebar'),feedback=$('#admin-feedback');
const shared=document.documentElement.dataset?.shop==='shared';
const cacheKey='rs-dashboard-v1';
let adminData=null,localData=null,limited=false,view='overview',editing=null,busy=false,filter='',search='',pendingReload=false;
const headings=()=>({overview:tr('Overview','सारांश'),bookings:tr('Bookings','बुकिंग'),services:tr('Services & prices','सर्विस और रेट'),packages:tr('Packages','पैकेज'),reviews:tr('Reviews','रिव्यू'),gallery:tr('Gallery','गैलरी')});
const label=v=>({Pending:tr('Pending','लंबित'),Confirmed:tr('Confirmed','तय'),Completed:tr('Completed','पूरी'),Cancelled:tr('Cancelled','रद्द'),Published:tr('Published','प्रकाशित'),Hidden:tr('Hidden','छिपा हुआ'),Active:tr('Active','चालू'),Paused:tr('Paused','बंद'),Private:tr('Private','निजी'),cars:tr('Cars','कार'),bikes:tr('Bikes','बाइक'),tractors:tr('Tractors','ट्रैक्टर'),videos:tr('Videos','वीडियो'),wash:tr('Washing','धुलाई'),detail:tr('Detailing','डिटेलिंग'),service:tr('Servicing','सर्विस'),all:tr('All vehicles','सभी गाड़ियाँ')})[v]||(vehicles[v]?tr(...vehicles[v]):v);
const money=n=>n==null?tr('Quote','रेट पूछें'):inRupees(n);
const photo=r=>r.image||galleryAsset(r.photo+'.jpg');
const status=s=>'<span class="owner-status s-'+s+'">'+esc(label(s))+'</span>';
const sample=r=>r.sample?'<small class="demo-chip">'+tr('Demo','डेमो')+'</small>':'';
const btn=(action,title,id='',cls='')=>'<button type="button" class="owner-btn '+cls+'" data-action="'+action+'" data-id="'+esc(id)+'">'+title+'</button>';
const blank=text=>'<p class="owner-empty">'+text+'</p>';
const empty=()=>blank(tr('No records here yet.','अभी कोई रिकॉर्ड नहीं है।'));
const dateText=r=>displayDate(r.day)+' · '+labelFor(r.time);
const stamp=()=>displayDate(iso(indianTime()));
const activeKey=()=>view==='overview'?'bookings':view;
function tell(message,error=false){feedback.textContent=message;feedback.className=error?'failure':''}
function local(){
 if(limited)return localData;
 try{
  const raw=localStorage.getItem(cacheKey);
  if(raw)return JSON.parse(raw);
  localData=Shop.newStore(true);
  localStorage.setItem(cacheKey,JSON.stringify(localData));
 }catch{limited=true;localData??=Shop.newStore(true)}
 return localData;
}
async function api(path,body){
 const res=await fetch('/api/'+path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},cache:'no-store',body:body?JSON.stringify(body):undefined});
 const result=await res.json();
 if(!res.ok){const e=new Error(result.error||'Unable to save.');e.code=res.status;throw e}
 return result;
}
async function commit(op,data,owner=true){
 let id;
 if(shared){
   const result=await api(owner?'manage':'submit',{op,data,revision:owner?adminData.revision:undefined});
   if(owner)adminData=result.state;
   id=result.id;
 }else{
   const next=structuredClone(local());
   if(owner&&adminData.revision!==next.revision)throw Error(tr('New changes are available. Refresh before saving.','पहले रीफ़्रेश करें।'));
   if(op==='booking'){
     id=Shop.mutate(next,'walkin',data,true);
     next.bookings[0].sample=true;
   }else id=Shop.mutate(next,op,data,owner);
   next.revision++;
   if(!limited){
    try{localStorage.setItem(cacheKey,JSON.stringify(next))}
    catch{throw Error(tr('Storage is full. Remove an uploaded photo or use a smaller one.','स्टोरेज भर गया। कोई फ़ोटो हटाएँ या छोटी फ़ोटो जोड़ें।'))}
   }
   localData=next;if(owner)adminData=next;
 }
 if(owner)useData(Shop.publicData(adminData));
 return id;
}
function syncNotices(){
 for(const key of ['booking','review']){
   const booking=key==='booking';
   $('#submit-'+key).textContent=shared?(booking?tr('Request a booking','बुकिंग का अनुरोध भेजें'):tr('Send review to shop','सेंटर को रिव्यू भेजें')):(booking?tr('Save demo booking','डेमो बुकिंग सेव करें'):tr('Save demo review','डेमो रिव्यू सेव करें'));
   $('#notice-'+key).textContent=shared?(booking?tr('Or request a callback from the shop. Your time is pending until confirmed.','या सेंटर से कॉल का अनुरोध करें। समय की पुष्टि सेंटर करेगा।'):tr('Or send directly to the shop for review.','या सीधे सेंटर को भेजें।')):tr('Demo only. Use sample details. Saved in this browser and visible in Admin.','सिर्फ़ डेमो के लिए। नमूना जानकारी यहाँ सेव होगी और एडमिन में दिखेगी।');
 }
 $('#callback-field').hidden=!shared;
}
function snapshot(){
 const type=vehicle,ids=chosen().map(s=>s.id);
 return {customer:customer.value,phone:$('#callback-number').value,day:day.value,time:Number(time.value),type,ids,note:$('#note').value,estimate:Shop.quote(storefront,type,ids)};
}
for(const key of ['booking','review']){
 const button=$('#submit-'+key);
 button.onclick=async()=>{
   if(button.disabled)return;
   const out=$('#receipt-'+key);
   button.disabled=true;
   try{
    const data=key==='booking'?snapshot():{name:$('#review-name').value,body:comment.value,score:currentRating(),service:reviewService.value,permission:$('#share-review').checked};
    const id=await commit(key,data,false);
    out.textContent=(shared?tr('Received by the shop.','सेंटर को मिल गया।'):tr('Demo saved. Open Admin to view it.','डेमो सेव हो गया। एडमिन में देखें।'))+' #'+id.slice(0,8);
    if(key==='booking')$('#callback-number').value='';
   }catch(e){button.disabled=false;out.textContent=e.message}
 };
}
async function refreshShop(){
 if(dialog.open||modal.open||viewer.open||reviewDialog.open){pendingReload=true;return}
 try{
  const data=shared?await api('shop'):Shop.publicData(local());
  if(!dialog.open&&!modal.open&&!viewer.open&&!reviewDialog.open){useData(data);syncNotices();pendingReload=false;$('#shop-warning').hidden=true}
  else pendingReload=true;
 }catch{if(shared)$('#shop-warning').hidden=false}
}
function layout(){
 const names=headings();
 if(shared)names.backups=tr('Backups','बैकअप');
 const icons=['i-detail','i-date','i-tool','i-check','i-star','i-expand','i-copy'];
 side.innerHTML='<div class="owner-logo"><b>RS</b> Ridhi Sidhi</div><div class="owner-tabs">'+(adminData?Object.keys(names).map((k,i)=>'<button type="button" data-action="goto" data-id="'+k+'" aria-pressed="'+(view===k)+'"><svg class="icon" aria-hidden="true"><use href="#'+icons[i]+'"/></svg>'+names[k]+'</button>').join(''):'')+'</div><div class="owner-foot">'+(shared&&adminData?btn('logout',tr('Sign out','लॉग आउट')):'')+btn('back',tr('View website','वेबसाइट देखें'))+'</div>';
 if(adminData&&shared){
   side.insertAdjacentHTML('afterbegin','<select id="admin-section" aria-label="'+tr('Dashboard section','डैशबोर्ड सेक्शन')+'">'+options(Object.keys(names),view,k=>names[k])+'</select>');
 }
 $('#admin-title').textContent=adminData?names[view]:tr('Owner sign-in','एडमिन लॉगिन');
 $('#admin-kicker').textContent=(shared?tr('Shop management','सेंटर प्रबंधन'):limited?tr('Temporary demo · this tab','अस्थायी डेमो'):tr('Demo · this browser only','डेमो · सिर्फ़ यह ब्राउज़र'))+'   /   '+stamp();
 $('#admin-language').textContent=tr('हिंदी','English');
 $('#admin-refresh').setAttribute('aria-label',tr('Refresh','रीफ़्रेश'));
 $('#admin-close').setAttribute('aria-label',tr('Close dashboard','डैशबोर्ड बंद करें'));
 $('#admin-refresh').title=tr('Refresh','रीफ़्रेश');
}
function login(){
 adminData=null;layout();
 main.innerHTML='<form class="owner-edit owner-auth" id="owner-auth"><h3>'+tr('Open dashboard','डैशबोर्ड खोलें')+'</h3><label>'+tr('Owner access key','एडमिन एक्सेस की')+'<input name="secret" type="password" required maxlength="256" autocomplete="current-password"></label><button class="owner-btn primary">'+tr('Sign in','लॉगिन करें')+'</button></form>';
}
side.addEventListener('change',e=>{
 if(e.target.id==='admin-section')navigate(e.target.value);
});
async function loadAdmin(){
 tell('');editing=null;main.innerHTML=blank(tr('Loading…','लोड हो रहा है…'));
 try{
  const loaded=shared?await api('admin'):local();
  if(!dialog.open)return;
  adminData=loaded;useData(Shop.publicData(adminData));render()
 }
 catch(e){login();if(e.code!==401)tell(e.message,true)}
}
function navigate(next,choice=''){
 view=next;filter=choice;search='';editing=null;tell('');render();
}
function bookingRow(r){
 const titles=r.items.map(i=>tr(...i.title)).join(' + ');
 return '<article class="owner-row"><div class="owner-copy"><strong>'+esc(r.customer)+' '+sample(r)+'</strong><small>'+esc(titles)+'</small></div><div class="owner-copy"><b>'+dateText(r)+'</b><small>'+esc(label(r.type))+' · '+(r.total?money(r.total)+(r.pending?' + '+money(null):''):money(null))+'</small></div>'+status(r.status)+btn('edit',tr('Details','विवरण'),r.id)+'</article>';
}
function overview(){
 const {bookings,services:all,reviews}=adminData;
 const upcoming=bookings.filter(r=>['Pending','Confirmed'].includes(r.status)).sort((a,b)=>a.day.localeCompare(b.day)||a.time-b.time);
 const stats=[
  [tr('Today’s visits','आज की बुकिंग'),upcoming.filter(r=>r.day===iso(indianTime())).length,'bookings','Today'],
  [tr('Awaiting confirmation','पुष्टि बाकी'),upcoming.filter(r=>r.status==='Pending').length,'bookings','Pending'],
  [tr('Reviews to check','नए रिव्यू'),reviews.filter(r=>r.status==='Pending').length,'reviews','Pending'],
  [tr('Active services','चालू सर्विस'),all.filter(r=>r.active).length,'services','']
 ];
 return '<div class="owner-stats">'+stats.map(([title,total,key,choice])=>'<button type="button" data-action="stat" data-id="'+key+'" data-choice="'+choice+'"><span>'+title+'</span><b>'+total+'</b></button>').join('')+'</div>'+
 '<div class="owner-tools"><h3>'+tr('Upcoming requests','आने वाली बुकिंग')+'</h3>'+btn('new',tr('Add booking','बुकिंग जोड़ें'),'','primary')+'</div>'+
 '<div class="owner-list">'+(upcoming.slice(0,5).map(bookingRow).join('')||empty())+'</div><div class="owner-tools">'+btn('goto',tr('All bookings','सभी बुकिंग'),'bookings')+'</div>'+
 '<p class="owner-note">'+(shared?tr('Direct website requests appear here. Add phone and WhatsApp bookings manually.','वेबसाइट की बुकिंग यहाँ दिखेगी। फ़ोन और WhatsApp की बुकिंग खुद जोड़ें।'):tr('Preview with sample data. Changes stay in this browser. WhatsApp messages are separate.','यह डेमो है। बदलाव इसी ब्राउज़र में सेव होंगे। WhatsApp मैसेज अलग हैं।'))+'</p>'+
 (shared?'<div class="owner-tools">'+btn('goto',tr('View backups','बैकअप देखें'),'backups')+'</div>':'');
}
function backupView(){
 return '<section class="owner-backup"><h3>'+tr('Save a private copy','निजी कॉपी सेव करें')+'</h3>'+
 '<p>'+tr('This file includes customer names, phone numbers, bookings, reviews, prices and uploaded photos. Store it on a secure device. The file is not encrypted.','इस फ़ाइल में ग्राहकों के नाम, फ़ोन नंबर, बुकिंग, रिव्यू, रेट और अपलोड की गई फ़ोटो हैं। फ़ाइल एन्क्रिप्टेड नहीं है। इसे सुरक्षित डिवाइस पर रखें।')+'</p>'+
 btn('download',tr('Download current copy','अभी की कॉपी डाउनलोड करें'),'current','primary')+'</section>'+
 '<div class="owner-tools"><h3>'+tr('Copies on this server','इस सर्वर पर कॉपियाँ')+'</h3></div>'+
 '<p class="owner-note">'+tr('Changes are copied every five minutes. Up to seven daily copies stay on the same disk, space permitting. Download a copy regularly in case the disk is lost.','हर पाँच मिनट में बदलाव सेव होते हैं। जगह होने पर इसी डिस्क पर सात दिनों तक की कॉपियाँ रहती हैं। डिस्क खराब होने की स्थिति के लिए नियमित रूप से एक कॉपी डाउनलोड करें।')+'</p>'+
 '<div id="owner-snapshots" aria-live="polite">'+blank(tr('Checking copies…','कॉपियाँ जाँची जा रही हैं…'))+'</div>';
}
async function loadCopies(){
 const box=$('#owner-snapshots');
 if(!box)return;
 try{
   const info=await api('backups');
   if(!box.isConnected)return;
   const message=info.failed?tr('Backup failed. Check server storage.','बैकअप नहीं हुआ। सर्वर की जगह जाँचें।'):info.current?tr('Latest changes saved','सभी बदलाव सेव हुए'):tr('New changes awaiting backup','अगले बैकअप में नए बदलाव सेव होंगे');
   box.innerHTML='<p class="owner-status '+(info.failed?'s-Cancelled':info.current?'s-Completed':'s-Pending')+'">'+message+'</p>'+
    '<div class="owner-list">'+(info.rows.map(row=>{
      const time=new Date(row.updated).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kolkata'});
      const size=row.size<1048576?Math.ceil(row.size/1024)+' KB':(row.size/1048576).toFixed(1)+' MB';
      return '<div class="copy-row"><div class="owner-copy"><b>'+displayDate(row.date)+'</b><small>'+time+' IST · '+size+'</small></div>'+btn('download',tr('Download','डाउनलोड'),row.date)+'</div>';
    }).join('')||empty())+'</div>';
 }catch(e){if(box.isConnected){if(e.code===401)login();else box.textContent=tr('Refresh to try again.','दोबारा कोशिश के लिए रीफ़्रेश करें।')}}
}
async function downloadCopy(date){
 const r=await fetch('/api/backup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({date}),cache:'no-store'});
 if(!r.ok){
   const err=Error(r.status===401?tr('Sign in again.','फिर से लॉगिन करें।'):tr('Copy unavailable. Refresh or check storage.','कॉपी नहीं मिली। रीफ़्रेश करें या स्टोरेज जाँचें।'));
   err.code=r.status;throw err;
 }
 const file=await r.blob();
 if(!dialog.open||!adminData)return;
 const a=document.createElement('a');
 a.download=r.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1]||'ridhi-sidhi.sqlite';
 a.href=URL.createObjectURL(file);
 dialog.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(a.href),60000);
 tell(tr('Download requested. Check your downloads folder.','डाउनलोड फ़ोल्डर में फ़ाइल देखें।'));
 await loadCopies();
}
function listView(){
 let rows=adminData[view];
 if(view==='bookings')rows=[...rows].sort((a,b)=>a.day.localeCompare(b.day)||a.time-b.time);
 const states=view==='bookings'?['Today',...Shop.statuses]:view==='reviews'?['Pending','Published','Hidden','Private']:[];
 const text=search.trim().toLocaleLowerCase();
 rows=rows.filter(r=>(!filter||(filter==='Today'?r.day===iso(indianTime())&&['Pending','Confirmed'].includes(r.status):filter==='Private'?!r.permission:r.status===filter))&&(!text||[r.id,r.name,r.customer,r.phone,r.body,r.title,r.day&&dateText(r),r.status,r.items?.map(i=>i.title)].join(' ').toLocaleLowerCase().includes(text)));
 const add={bookings:tr('Add booking','बुकिंग जोड़ें'),services:tr('Add service','सर्विस जोड़ें'),packages:tr('Add package','पैकेज जोड़ें'),gallery:tr('Add photo','फ़ोटो जोड़ें')};
 const tools='<div class="owner-tools"><input id="admin-search" type="search" value="'+esc(search)+'" placeholder="'+tr('Search','खोजें')+'" aria-label="'+tr('Search','खोजें')+'">'+(states.length?'<select id="admin-filter" aria-label="'+tr('Filter','फ़िल्टर')+'">'+options(['',...states],filter,v=>v==='Today'?tr('Today','आज'):v?label(v):tr('All','सभी'))+'</select>':'')+(add[view]?btn('new',add[view],'','primary'):'')+'</div>';
 return tools+'<div class="owner-list '+(view==='gallery'?'owner-gallery':'')+'" id="admin-results">'+(rows.map(row).join('')||empty())+'</div>';
}
function row(r){
 if(view==='bookings')return bookingRow(r);
 const edit=btn('edit',tr('Edit','बदलें'),r.id);
 const toggle=btn('toggle',r.active?tr('Pause','रोकें'):tr('Enable','चालू करें'),r.id);
 const remove=btn('remove',tr('Delete','हटाएँ'),r.id,'danger');
 if(view==='reviews'){
  const name=r.name||tr('Customer','ग्राहक');
  const service=reviewOptions().find(([key])=>key===r.service)?.[1]||'';
  return '<article class="owner-review"><div><strong>'+esc(name)+' · '+r.score+' / 5</strong> '+sample(r)+' '+status(r.status)+' '+(!r.permission?status('Private'):'')+'</div><p>'+esc(r.sample?tr(...r.body):r.body)+'</p><small>'+esc(service)+'</small><div class="owner-actions">'+(r.permission&&r.status!=='Published'?btn('publish',tr('Publish','दिखाएँ'),r.id,'primary'):'')+(r.status!=='Hidden'?btn('hide',tr('Hide','छिपाएँ'),r.id):'')+(!r.sample?remove:'')+'</div></article>';
 }
 if(view==='gallery'){
  const i=adminData.gallery.indexOf(r);
  return '<article class="owner-media"><img src="'+esc(photo(r))+'" alt=""><strong>'+esc(tr(...r.name))+'</strong><small>'+label(r.type)+' '+sample(r)+' '+status(r.active?'Active':'Paused')+'</small><div class="owner-actions">'+edit+toggle+(i?btn('earlier',tr('Earlier','पहले'),r.id):'')+(i<adminData.gallery.length-1?btn('later',tr('Later','बाद में'),r.id):'')+(!r.sample?remove:'')+'</div></article>';
 }
 const svc=view==='services',item=svc?r:packages.find(p=>p.id===r.id),available=r.active&&!!item;
 const summary=svc?label(r.group)+' · '+label(r.type):r.ids.map(id=>nameOf(adminData.services.find(s=>s.id===id))).join(' + ');
 return '<article class="owner-row"><div class="owner-copy"><strong>'+esc(nameOf(r))+'</strong><small>'+esc(summary)+'</small></div><div class="owner-copy"><b>'+(item?money(item.price):'—')+'</b>'+(!svc?'<small>'+tr('Saving ','छूट ')+money(r.saving)+'</small>':'')+'</div>'+status(available?'Active':'Paused')+'<div class="owner-actions">'+edit+toggle+(!svc?remove:'')+'</div>'+(!available&&r.active?'<small class="owner-reason">'+tr('Check prices and service availability.','रेट और सर्विस जाँचें।')+'</small>':'')+'</article>';
}
function options(arr,selected,describe=label){return arr.map(v=>'<option value="'+esc(v)+'"'+(v===selected?' selected':'')+'>'+esc(describe(v))+'</option>').join('')}
function field(name,title,v='',extra='required',type='text'){
 return '<label>'+title+'<input type="'+type+'" name="'+name+'" value="'+esc(v??'')+'" '+extra+'></label>';
}
function select(name,title,opts){return '<label>'+title+'<select name="'+name+'">'+opts+'</select></label>'}
function checks(type,selected=[]){
 const eligible=services.filter(s=>Shop.fits(s,type)&&(view!=='packages'||s.price));
 return eligible.map(s=>'<label class="owner-check"><input type="checkbox" name="items" value="'+s.id+'" '+(selected.includes(s.id)?'checked':'')+'>'+esc(nameOf(s))+' <span>'+esc(price(s))+'</span></label>').join('')||empty();
}
function editor(){
 const r=editing,kind=activeKey(),title=r.title||r.name||[],type=r.type||'car',booking=kind==='bookings';
 let form='';
 if(booking&&r.id){
   form='<div class="owner-details"><h3>'+esc(r.customer)+' '+sample(r)+'</h3><p>'+dateText(r)+' · '+label(r.type)+'</p>'+
   (r.phone?'<a href="tel:+91'+esc(r.phone)+'">+91 '+esc(r.phone)+'</a>':'')+
   '<p>#'+r.id.slice(0,8)+'</p><ul>'+r.items.map(s=>'<li>'+esc(tr(...s.title))+' · '+money(s.price)+'</li>').join('')+'</ul>'+
   (r.saving?'<p>'+esc(tr(...r.offer))+' −'+money(r.saving)+'</p>':'')+
   '<strong>'+tr('Estimate','अनुमान')+' · '+(r.total?money(r.total)+(r.pending?' + '+money(null):''):money(null))+'</strong><p>'+esc(r.note)+'</p></div>'+select('status',tr('Booking status','बुकिंग की स्थिति'),options(Shop.statuses,r.status));
 }else{
   if(!booking)form+='<div class="owner-pair">'+field('en',tr('Name in English','अंग्रेज़ी में नाम'),title[0],'required maxlength="60"')+field('hi',tr('Name in Hindi (optional)','हिंदी में नाम (वैकल्पिक)'),title[1],'maxlength="60"')+'</div>';
   if(kind==='services'){
     form+=field('price',tr('Price in ₹ · leave blank for a quote','रेट ₹ में · बाद में बताने के लिए खाली छोड़ें'),r.price,'min="1" max="1000000" step="1"','number');
     if(!r.id)form+='<div class="owner-pair">'+select('group',tr('Category','श्रेणी'),options(['detail','wash','service'],'detail'))+select('type',tr('Vehicle','गाड़ी'),options(['all',...Shop.types],'all'))+'</div>';
     form+=field('desc',tr('Description','विवरण'),r.description?.[0],'required maxlength="240"')+field('trans',tr('Description in Hindi (optional)','हिंदी में विवरण (वैकल्पिक)'),r.description?.[1],'maxlength="240"')+select('photo',tr('Service photo','सर्विस फ़ोटो'),options(Shop.newStore().services.map(s=>s.photo),r.photo||'car',id=>nameOf(Shop.newStore().services.find(s=>s.photo===id))));
   }else if(kind==='gallery'){
     if(!r.video)form+=select('type',tr('Vehicle','गाड़ी'),options(['cars','bikes','tractors'],r.type||'cars'))+field('upload',tr('Photo · JPEG, PNG or WebP','फ़ोटो · JPEG, PNG या WebP'),'',(r.id?'':'required ')+'accept="image/jpeg,image/png,image/webp"','file');
     form+='<img id="owner-preview" alt="" '+(r.id?'src="'+esc(photo(r))+'"':'hidden')+'>';
   }else{
    if(booking){
      form+='<div class="owner-pair">'+field('customer',tr('Customer','ग्राहक'),'','required maxlength="55"')+field('phone',tr('Mobile (optional)','मोबाइल (वैकल्पिक)'),'','maxlength="20"','tel')+'</div>';
      form+='<div class="owner-pair">'+field('day',tr('Date · DD-MM-YYYY','तारीख़ · DD-MM-YYYY'),displayDate(iso(new Date(+indianTime()+(available(iso(indianTime())).length?0:86400000)))),'required maxlength="10" placeholder="DD-MM-YYYY"')+select('time',tr('Time (IST)','समय (IST)'),options(slots,available(iso(indianTime()))[0]||420,labelFor))+'</div>';
      form+=field('note',tr('Notes (optional)','जानकारी (वैकल्पिक)'),'','maxlength="250"');
    }
    form+=select('type',tr('Vehicle','गाड़ी'),options(Shop.types,type))+'<div id="owner-choices">'+checks(type,r.ids)+'</div>';
    if(!booking)form+=field('saving',tr('Discount in ₹','छूट ₹ में'),r.saving,'required min="1" step="1"','number');
    form+='<strong id="owner-total" aria-live="polite"></strong>';
   }
 }
 return '<form class="owner-edit" id="owner-editor">'+form+'<div class="owner-actions"><button class="owner-btn primary" type="submit">'+tr('Save','सेव करें')+'</button>'+btn('cancel',tr('Cancel','वापस'))+(booking&&r.id?btn('remove',tr('Delete booking','बुकिंग हटाएँ'),r.id,'danger'):'')+'</div></form>';
}
function previewTotal(form){
 if(!$('#owner-total'))return;
 const fields=new FormData(form),ids=fields.getAll('items');
 let value='—';
 if(ids.length){
  const quote=Shop.quote(storefront,fields.get('type'),ids);
  const net=view==='packages'?quote.total+quote.saving-Number(fields.get('saving')):quote.total;
  value=(net?money(net):'')+(quote.pending?(net?' + ':'')+money(null):'')||'—';
 }
 $('#owner-total').textContent=tr('Estimated total','अनुमानित कुल')+' · '+value;
}
function render(){
 layout();
 if(typeof side.querySelector==='function'){
  const current=side.querySelector('[aria-pressed=true]');
  if(current)current.parentElement.scrollLeft=Math.max(0,current.offsetLeft-30);
 }
 main.innerHTML=editing?editor():view==='overview'?overview():view==='backups'?backupView():listView();
 if(view==='backups')loadCopies();
 if(editing)previewTotal($('#owner-editor'));
 $('.admin-area').scrollTop=0;
}
async function uploadImage(file){
 if(!file||!file.size)return '';
 if(file.size>12000000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error(tr('Select a JPEG, PNG or WebP up to 12 MB.','12 MB तक की फ़ोटो चुनें।'));
 const image=await createImageBitmap(file);
 try{
   const canvas=document.createElement('canvas');
   for(const limit of [1400,1000,720]){
     const scale=Math.min(1,limit/Math.max(image.width,image.height));
     canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
     const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
     ctx.drawImage(image,0,0,canvas.width,canvas.height);
     const encoded=canvas.toDataURL('image/jpeg',.85);
     if(encoded.length<=700000)return encoded;
   }
   throw Error('Use a smaller image.');
 }finally{image.close()}
}
async function perform(action){
 if(busy)return;
 busy=true;tell('');
 try{await action()}
 catch(e){if(e.code===401)login();tell(e.message,true)}
 finally{busy=false}
}
async function save(action,p){
 await commit(action,p);
 if(!dialog.open)return;
 editing=null;render();tell(shared?tr('Changes saved.','बदलाव सेव हुए।'):tr('Saved in this browser.','इसी ब्राउज़र में सेव हुआ।'));
}
main.addEventListener('submit',e=>{
 e.preventDefault();
 const f=new FormData(e.target),d=Object.fromEntries(f);
 perform(async()=>{
   if(e.target.id==='owner-auth'){await api('login',{secret:d.secret});await loadAdmin();return}
   const key=activeKey(),common={key,id:editing.id,title:[d.en,d.hi],type:d.type},ids=f.getAll('items');
   if(key==='bookings'){
    if(editing.id)await save('status',{...common,status:d.status});
    else await save('walkin',{...d,ids,time:Number(d.time),day:parseDate(d.day)});
   }else if(key==='services')await save('save',{...common,photo:d.photo,group:d.group,description:[d.desc,d.trans],price:d.price===''?null:Number(d.price)});
   else if(key==='packages')await save('save',{...common,ids,saving:Number(d.saving)});
   else await save('save',{...common,image:await uploadImage(d.upload)});
 });
});
main.addEventListener('input',e=>{
 const field=e.target;
 if(field.id==='admin-search'){
   search=field.value;
   const box=$('#admin-results');
   const tmp=document.createElement('div');tmp.innerHTML=listView();
   box.innerHTML=tmp.querySelector('#admin-results').innerHTML;
 }else if(field.form&&field.name!=='type')previewTotal(field.form);
});
main.addEventListener('change',async e=>{
 const field=e.target;
 if(field.id==='admin-filter'){filter=field.value;render();return}
 if(field.name==='upload'){
  const photo=$('#owner-preview');
  try{
   const encoded=await uploadImage(field.files[0]);
   if(encoded){photo.src=encoded;photo.hidden=false}
  }catch(err){tell(err.message,true)}
 }
 if(field.name==='type'&&$('#owner-choices')){
    $('#owner-choices').innerHTML=checks(field.value);
    previewTotal(field.form);
 }
});
dialog.addEventListener('click',e=>{
 const button=e.target.closest('[data-action]');
 if(!button||busy)return;
 const {action,id,choice}=button.dataset,key=activeKey();
 if(action==='back'){dialog.close();return}
 if(action==='download'){perform(()=>downloadCopy(id));return}
 if(action==='goto'||action==='stat'){navigate(id,choice);return}
 if(action==='new'||action==='edit'){
   tell('');editing=action==='new'?{}:adminData[key].find(r=>r.id===id);
   render();$('#owner-editor input:not([type="checkbox"]), #owner-editor select')?.focus();return;
 }
 if(action==='cancel'){editing=null;tell('');render();return}
 if(action==='logout'){
   perform(async()=>{await api('logout',{});login()});return;
 }
 if(action==='remove'&&!confirm(tr('Permanently delete this record?','यह रिकॉर्ड हमेशा के लिए हटाएँ?')))return;
 if(action==='toggle'&&key==='services'&&services.length===1&&services[0].id===id){
   tell(tr('Keep at least one service active.','कम से कम एक सर्विस चालू रखें।'),true);return;
 }
 perform(async()=>{
  if(action==='publish'||action==='hide')await save('status',{key,id,status:action==='publish'?'Published':'Hidden'});
  else if(action==='earlier'||action==='later')await save('move',{key,id,step:action==='earlier'?-1:1});
  else await save(action,{key,id});
 });
});
$('#open-admin').onclick=()=>{
 if(dialog.open)return;
 view='overview';filter='';search='';adminData=null;layout();dialog.showModal();loadAdmin();
};
$('#admin-language').onclick=()=>{
 if(editing||busy){tell(tr('Save or cancel before changing the language.','पहले सेव करें या वापस जाएँ।'));return}
 language.click();syncNotices();if(adminData)render();else login();
};
$('#admin-close').onclick=()=>dialog.close();
$('#admin-refresh').onclick=()=>{
 if(!busy&&(!editing||confirm(tr('Discard unsaved edits and refresh?','बिना सेव किए रीफ़्रेश करें?'))))loadAdmin();
};
dialog.addEventListener('close',()=>{
 adminData=null;editing=null;main.replaceChildren();side.replaceChildren();tell('');
 if(pendingReload)refreshShop();
});
for(const d of [modal,reviewDialog,viewer])d.addEventListener('close',()=>{if(pendingReload)refreshShop()});
language.addEventListener('click',syncNotices);
addEventListener('storage',e=>{if(!shared&&e.key===cacheKey)refreshShop()});
addEventListener('focus',()=>{if(shared&&!dialog.open)refreshShop()});
syncNotices();
refreshShop();
})();
