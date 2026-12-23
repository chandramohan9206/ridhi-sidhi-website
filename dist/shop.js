"use strict";
const Shop=(()=>{
const initialServices=[
  {id:"car",group:"wash",title:["Car Wash","कार वॉश"],price:300,description:["A foam soak and high-pressure rinse to lift road dust and dirt from the bodywork.","फोम और प्रेशर वॉश से कार की बॉडी पर जमी धूल और मिट्टी की सफ़ाई।"]},
  {id:"bike",group:"wash",title:["Bike Wash","बाइक वॉश"],price:50,description:["Foam and water wash for the tank, panels and wheels of your bike.","फोम और पानी से बाइक के टैंक, पैनल और पहियों की धुलाई।"]},
  {id:"tractor",group:"wash",title:["Tractor Wash","ट्रैक्टर वॉश"],price:300,description:["Pressure washing to clear caked-on mud from the body and heavy tyre treads.","प्रेशर वॉश से ट्रैक्टर की बॉडी और टायरों में फँसी मिट्टी की सफ़ाई।"]},
  {id:"interior",group:"detail",title:["Interior Cleaning","इंटीरियर क्लीनिंग"],price:50,description:["A clean-up for your seats, floor mats and dashboard.","कार की सीटों, फ़्लोर मैट और डैशबोर्ड की सफ़ाई।"]},
  {id:"polish",group:"detail",title:["Polishing","पॉलिश"],price:200,description:["Body polishing to restore gloss and reduce the appearance of fine surface marks.","बॉडी की चमक बढ़ाने और हल्के निशान कम करने के लिए पॉलिश।"]},
  {id:"coating",photo:"after",group:"detail",title:["Coating","कोटिंग"],price:null,description:["A protective layer for the paintwork. Ask for a quote for your vehicle.","पेंट पर सुरक्षा की परत। अपनी गाड़ी का मॉडल बताकर रेट पूछें।"]},
  {id:"oil",group:"service",title:["Oil Change","ऑयल चेंज"],price:null,description:["Engine oil replacement for your vehicle. Share your model to check the oil type and price.","इंजन ऑयल बदलवाने के लिए गाड़ी का मॉडल बताएँ और सही तेल व रेट की जानकारी लें।"]}
];
const initialPacks=[
  {id:"pack-car",type:"car",title:["Car Wash & Polish","कार वॉश और पॉलिश"],ids:["car","polish"],saving:50},
  {id:"pack-full",type:"car",title:["Car Wash, Polish & Interior Cleaning","कार वॉश, पॉलिश और अंदर की सफ़ाई"],ids:["car","polish","interior"],saving:70},
  {id:"pack-bike",type:"bike",title:["Bike Wash & Polish","बाइक वॉश और पॉलिश"],ids:["bike","polish"],saving:25},
  {id:"pack-tractor",type:"tractor",title:["Tractor Wash & Polish","ट्रैक्टर वॉश और पॉलिश"],ids:["tractor","polish"],saving:50}
];
const initialMedia=[
  {type:'cars',photo:'suv',name:['SUV rinse','एसयूवी की धुलाई'],alt:['Graphite SUV covered in water droplets','स्लेटी एसयूवी पर पानी की बूँदें']},
  {type:'bikes',photo:'moto',name:['Bike wash','बाइक वॉश'],alt:['Clean green motorcycle with a chrome exhaust','धुलाई के बाद हरी बाइक का चमकता साइलेंसर']},
  {type:'tractors',photo:'field',name:['Tractor wash','ट्रैक्टर वॉश'],alt:['Blue tractor after a wash','धुलाई के बाद नीला ट्रैक्टर']},
  {type:'bikes',photo:'spokes',name:['Wheel rinse','बाइक के पहिए की धुलाई'],alt:['Water rinsing foam from motorcycle spokes','बाइक के पहिए से झाग हटाती पानी की धार']},
  {type:'videos',photo:'foam',video:'demo.mp4',duration:'0:12',name:['Wash & polish highlights','धुलाई और पॉलिश की झलक'],alt:['Slideshow of car, bike and tractor care','कार, बाइक और ट्रैक्टर की देखभाल का स्लाइड शो']},
  {type:'cars',photo:'buffer',name:['Paint polishing','कार पॉलिश'],alt:['Polisher with a yellow pad on a dark blue bonnet','गहरे नीले बोनट पर पीले पैड से पॉलिश']},
  {type:'tractors',photo:'tread',name:['Tyre cleaning','टायर की सफ़ाई'],alt:['Pressure washing mud off a tractor tyre','ट्रैक्टर के टायर से मिट्टी हटाती पानी की धार']},
  {type:'cars',photo:'foam',name:['Foam wash','फ़ोम वॉश'],alt:['White foam on a red hatchback','लाल कार पर सफ़ेद झाग']},
  {type:'cars',photo:'alloy',name:['Alloy detailing','अलॉय व्हील की सफ़ाई'],alt:['Brush cleaning the spokes of a black alloy wheel','काले अलॉय व्हील की ब्रश से सफ़ाई']}
];
const samples=[{"id":"sample-0","name":"Car wash & polish","score":5,"body":["“I booked the wash and polish together. The dusty patches around the door handles were gone, and the paint looked glossy again.”","“मैंने धुलाई और पॉलिश एक साथ करवाई। दरवाज़ों के हैंडल के आसपास की धूल साफ़ हो गई और पेंट फिर से चमकने लगा।”"],"status":"Published","sample":true,"permission":true},{"id":"sample-1","name":"Bike wash","score":4,"body":["“The wheels were covered in mud after the rain. They came out clean, though I had to wait a little longer than I expected.”","“बारिश के बाद पहियों पर काफ़ी कीचड़ था। पहिए अच्छी तरह साफ़ हो गए, बस उम्मीद से थोड़ा ज़्यादा इंतज़ार करना पड़ा।”"],"status":"Published","sample":true,"permission":true},{"id":"sample-2","name":"Tractor wash","score":5,"body":["“I brought my tractor in straight from the field. They got the dried mud out of the tyre grooves and cleaned the steps too.”","“मैं खेत से सीधे ट्रैक्टर लेकर आया था। टायरों के खाँचों में फँसी सूखी मिट्टी निकल गई और चढ़ने के पायदान भी साफ़ हो गए।”"],"status":"Published","sample":true,"permission":true}];

const types=['car','bike','tractor'];
const statuses=['Pending','Confirmed','Completed','Cancelled'];
const fits=(s,type)=>types.includes(type)&&(!s.type||s.type==='all'||s.type===type);
const id=()=>crypto.randomUUID?.()??Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
const localNow=()=>new Date(Date.now()+19800000);
const dateISO=d=>d.toISOString().slice(0,10);
function newStore(demo=false){
 const result={
  version:1,revision:0,services:initialServices.map(s=>({...s,active:true,type:types.includes(s.id)?s.id:s.id==='interior'?'car':'all',photo:s.photo||s.id})),
  packages:initialPacks.map(p=>({...p,active:true})),
  gallery:initialMedia.map((m,i)=>({...m,active:true,id:'media-'+i,sample:true})),
  reviews:structuredClone(samples),bookings:[]
 };
 if(demo){
   const date=dateISO(new Date(+localNow()+86400000));
   for(const [i,name] of ['Aarav','Kavita'].entries()){
     const b=makeBooking(result,{customer:name,phone:'',day:date,time:600+i*120,type:i?'bike':'car',ids:i?['bike']:['car','polish']},false);
     result.bookings.push({...b,status:statuses[i],sample:true});
   }
 }
 return result;
}
function publicData(state){
 const services=state.services.filter(s=>s.active);
 const packages=[];
 for(const p of state.packages){
   const items=p.ids.map(id=>services.find(s=>s.id===id));
   if(!p.active||!items.every(s=>s&&s.price&&fits(s,p.type)))continue;
   const regular=items.reduce((a,s)=>a+s.price,0);
   if(regular>p.saving)packages.push({...p,regular,price:regular-p.saving});
 }
 return {services,packages,gallery:state.gallery.filter(s=>s.active),
  reviews:state.reviews.filter(r=>r.permission&&r.status==='Published').map(r=>({id:r.id,name:r.name,body:r.body,score:r.score,sample:!!r.sample,service:r.service}))};
}
function check(ok,msg){if(!ok)throw new Error(msg)}
function str(value,limit,required=true){
 const val=typeof value==='string'?value.trim():'';
 check((!required||val.length>0)&&val.length<=limit,'Check the length of the required fields.');
 return val;
}
const pair=(values,limit)=>{const en=str(values?.[0],limit);return [en,str(values?.[1],limit,false)||en]};
function number(n,max=1000000){check(Number.isSafeInteger(n)&&n>0&&n<=max,'Use a positive whole number.');return n}
function one(v,options){check(options.includes(v),'Choose a valid option.');return v}
function list(ids){
 check(Array.isArray(ids)&&ids.length>0&&ids.length<=100&&new Set(ids).size===ids.length,'Choose the services.');
 return ids;
}
function quote(data,type,ids){
 one(type,types);list(ids);
 const items=ids.map(id=>data.services.find(s=>s.id===id&&fits(s,type)));
 check(items.every(Boolean),'Services changed. Refresh and choose again.');
 const offer=data.packages.filter(p=>p.type===type&&p.ids.every(v=>ids.includes(v))).sort((a,b)=>b.saving-a.saving)[0];
 return {items:items.map(s=>({title:s.title,price:s.price})),saving:offer?.saving||0,offer:offer?.title||null,
  total:items.reduce((a,s)=>a+(s.price||0),0)-(offer?.saving||0),pending:items.some(s=>s.price==null)};
}
function makeBooking(state,input,online){
 const day=str(input.day,10),time=input.time,now=localNow();
 check(/^\d{4}-\d{2}-\d{2}$/.test(day)&&!isNaN(Date.parse(day))&&dateISO(new Date(day))===day,'Check the date.');
 check(Number.isInteger(time)&&time>=420&&time<=1170&&time%30===0,'Choose a time during working hours.');
 check(day>dateISO(now)||day===dateISO(now)&&time>=now.getUTCHours()*60+now.getUTCMinutes(),'Choose an upcoming time.');
 const contact=str(input.phone,25,online).replace(/[\s()-]/g,'').replace(/^(?:\+91|91)(?=\d{10}$)/,'');
 check((!online&&!contact)||/^[6-9]\d{9}$/.test(contact),'Enter a 10-digit mobile number.');
 const calculation=quote(publicData(state),input.type,input.ids);
 if(online)check(JSON.stringify(input.estimate)===JSON.stringify(calculation),'Prices changed. Refresh and check your estimate.');
 return {id:id(),customer:str(input.customer,55),phone:contact,day,time,type:input.type,ids:input.ids,
   note:str(input.note,250,false),status:'Pending',...calculation,created:Date.now()};
}
function mutate(state,op,p,owner=false){
 check(p&&typeof p==='object','Missing details.');
 if(op==='booking'||op==='walkin'&&owner){
  const b=makeBooking(state,p,op==='booking');
  state.bookings.unshift(b);return b.id;
 }
 if(op==='review'){
  const service=one(p.service,['multiple','other',...state.services.filter(s=>s.active).map(s=>s.id)]);
  const review={id:id(),name:str(p.name,50,false),body:str(p.body,500),score:number(p.score,5),service,
    permission:p.permission===true,created:Date.now(),status:'Pending'};
  state.reviews.unshift(review);return review.id;
 }
 check(owner,'Sign in first.');
 const key=one(p.key,['services','packages','gallery','reviews','bookings']);
 const rows=state[key],idx=rows.findIndex(s=>s.id===p.id),old=rows[idx];
 if(p.id||op!=='save')check(old,'The record has changed. Refresh the dashboard.');
 if(op==='status'&&key==='bookings'){
   const next=one(p.status,statuses);
   if(next==='Confirmed')check(!rows.some(b=>b.id!==p.id&&b.status==='Confirmed'&&b.day===old.day&&b.time===old.time),'Another booking is already confirmed for that time.');
   old.status=next;return;
 }
 if(op==='status'&&key==='reviews'){
   const next=one(p.status,['Pending','Published','Hidden']);
   check(next!=='Published'||old.permission,'This customer requested privacy.');
   old.status=next;return;
 }
 if(op==='toggle'&&['services','packages','gallery'].includes(key)){
  if(key==='services'&&old.active)check(rows.some(s=>s.active&&s!==old),'Keep at least one service active.');
  old.active=!old.active;return;
 }
 if(op==='move'&&key==='gallery'){
  const pos=idx+one(p.step,[-1,1]);
  if(pos>=0&&pos<rows.length)[rows[idx],rows[pos]]=[rows[pos],rows[idx]];
  return;
 }
 if(op==='remove'&&['gallery','reviews','packages','bookings'].includes(key)){
  if(key==='reviews'&&old.sample){old.status='Hidden';return}
  rows.splice(idx,1);return;
 }
 check(op==='save'&&['services','packages','gallery'].includes(key),'Unsupported change.');
 const item={id:old?.id||id(),active:old?.active??true};
 if(key==='services'){
  item.title=pair(p.title,65);item.description=pair(p.description,240);
  item.price=p.price===null?null:number(p.price);
  item.group=old?.group||one(p.group,['wash','detail','service']);
  item.type=old?.type||one(p.type,['all',...types]);
  item.photo=one(p.photo,initialServices.map(s=>s.photo||s.id));
 }else if(key==='packages'){
  item.title=pair(p.title,70);item.type=one(p.type,types);
  item.ids=list(p.ids);item.saving=number(p.saving);
  check(item.ids.length>=2,'Select at least two services.');
  const items=item.ids.map(id=>state.services.find(s=>s.id===id));
  check(items.every(s=>s&&s.active&&s.price&&fits(s,item.type)),'Choose priced services for this vehicle.');
  check(item.saving<items.reduce((total,s)=>total+s.price,0),'Savings must be smaller than the regular price.');
  check(!rows.some(r=>r.id!==item.id&&r.type===item.type&&r.ids.length===item.ids.length&&r.ids.every(i=>item.ids.includes(i))),'This combination already exists.');
 }else{
  if(old)Object.assign(item,old);
  item.type=old?.video?'videos':one(p.type,['cars','bikes','tractors']);
  item.name=pair(p.title,60);item.alt=item.name;
  if(p.image){
    check(!old?.video&&typeof p.image==='string'&&p.image.length<=700000&&/^data:image\/jpeg;base64,\/9j\/[a-z0-9+/]+=*$/i.test(p.image),'Choose a smaller JPEG photo.');
    item.image=p.image;item.sample=false;
  }
  check(item.image||item.photo,'Select a gallery photo.');
 }
 if(old)rows[idx]=item;else if(key==='gallery')rows.unshift(item);else rows.push(item);
 return item.id;
}
return {newStore,publicData,mutate,quote,fits,types,statuses};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=Shop;
