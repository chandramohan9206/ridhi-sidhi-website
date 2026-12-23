"use strict";
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
let hindi=false, category="wash";
const tr=(en,hi)=>hindi?hi:en;
const icon = name => '<svg class="icon" aria-hidden="true"><use href="#i-'+name+'"/></svg>';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let storefront=Shop.publicData(Shop.newStore()),services=storefront.services;
const price=s=>s.price?'₹'+s.price:tr("Price on request","रेट पूछें");
const nameOf=s=>tr(...s.title);
const vehicles={car:["Car","कार"],bike:["Bike","बाइक"],tractor:["Tractor","ट्रैक्टर"]};
const vehicleName=()=>vehicle?tr(...vehicles[vehicle]):"";
let vehicle="", requested="";
const picks=new Set();
const compatible=Shop.fits;
const chosen=()=>services.filter(s=>compatible(s,vehicle)&&picks.has(s.id));
let packages=storefront.packages;
const inRupees=n=>"₹"+n.toLocaleString("en-IN");
let bySaving=packages.slice().sort((a,b)=>b.saving-a.saving);
function bestPackage(items){
  const ids=new Set(items.map(s=>s.id));
  return bySaving.find(p=>p.type===vehicle&&p.ids.every(id=>ids.has(id)));
}
function renderPackages(){
  const book=tr("Book Package","पैकेज बुक करें");
  $("#package-list").innerHTML=packages.map(p=>
    '<article class="package-offer">'+
    '<div class="package-info"><h3>'+icon(p.type)+'<span>'+esc(nameOf(p))+'</span></h3>'+
    '<div class="package-price"><strong>'+inRupees(p.price)+'</strong>'+
    '<del><span class="sr-price">'+tr("Booked separately ","अलग-अलग रेट ")+'</span>'+inRupees(p.regular)+'</del>'+
    '<span class="saving">'+tr("Save "+inRupees(p.saving),inRupees(p.saving)+" की बचत")+'</span></div></div>'+
    '<button type="button" data-book="'+p.id+'" aria-haspopup="dialog" aria-label="'+book+' · '+esc(nameOf(p))+'">'+book+'</button></article>'
  ).join('');
  $("#packages").hidden=!packages.length;
}
const packageLine=p=>tr("Demo package","डेमो पैकेज")+" · "+nameOf(p);
function showDiscount(selector,offer){
  $(selector).hidden=!offer;
  $(selector+" span").textContent=offer?packageLine(offer):"";
  $(selector+" strong").textContent=offer?"−"+inRupees(offer.saving):"";
}
const suggestion=$("#package-suggestion");
function suggestPackage(active){
  const saved=active?.saving||0;
  // Show the difference from the current estimate, including any existing discount.
  const next=bySaving.find(p=>p.type===vehicle&&p.saving>saved&&p.ids.filter(id=>!picks.has(id)).length===1);
  suggestion.hidden=!next;
  suggestion.textContent="";
  suggestion.dataset.add="";
  if(!next)return;
  const service=services.find(s=>next.ids.includes(s.id)&&!picks.has(s.id));
  const extraDiscount=next.saving-saved;
  if(service.price<=extraDiscount){suggestion.hidden=true;return}
  const cost=inRupees(service.price-extraDiscount);
  const more=tr("Add "+nameOf(service)+" for "+cost+" more",cost+" और देकर "+nameOf(service)+" जोड़ें");
  const saving=tr((saved?"Save another ":"Save ")+inRupees(extraDiscount),inRupees(extraDiscount)+(saved?" की अतिरिक्त बचत":" की बचत"));
  suggestion.dataset.add=service.id;
  suggestion.textContent=more+" · "+saving+tr(" (demo)"," (डेमो)");
}
suggestion.onclick=()=>{
  const id=suggestion.dataset.add;
  if(!id||suggestion.hidden)return;
  picks.add(id);
  selectVehicle(vehicle);
  $('#choices input[value="'+id+'"]').focus();
};
function estimate(items){
  const priced=items.filter(s=>Number.isFinite(s.price));
  const pending=items.filter(s=>!Number.isFinite(s.price));
  const offer=bestPackage(items);
  const subtotal=priced.reduce((sum,s)=>sum+s.price,0)-(offer?.saving||0);
  if(!items.length)return {label:tr("Estimated total","अनुमानित कुल"),value:"—",extra:""};
  if(!priced.length)return {label:tr("Estimated total","अनुमानित कुल"),value:tr("Price on request","रेट पूछें"),extra:""};
  return {
    label:pending.length?tr("Priced services subtotal","तय रेट वाली सर्विस का जोड़"):tr("Estimated total","अनुमानित कुल"),
    offer,
    value:inRupees(subtotal),
    extra:pending.length?tr("Extra cost to confirm — ","अतिरिक्त रेट की पुष्टि बाकी — ")+pending.map(nameOf).join(", "):""
  };
}
function updateEstimate(){
  const items=chosen(), total=estimate(items);
  showDiscount("#package-discount",total.offer);
  suggestPackage(total.offer);
  $("#total-label").textContent=total.label;
  $("#total-value").textContent=total.value;
  $("#quote-hint").textContent=total.extra;
  $("#continue").disabled=items.length===0;
}
function selectVehicle(type){
  vehicle=Object.hasOwn(vehicles,type)?type:"";
  for(const box of $$('input[name="vehicle"]'))box.checked=box.value===vehicle;
  for(const s of services)if(!compatible(s,vehicle))picks.delete(s.id);
  const initial=services.find(s=>s.id===requested);
  const firstPrompt=initial?tr("Choose a vehicle for ","गाड़ी चुनें — ")+nameOf(initial):tr("Choose a vehicle to see its services and prices.","सर्विस और रेट देखने के लिए अपनी गाड़ी चुनें।");
  $("#vehicle-prompt").textContent=vehicle?"":firstPrompt;
  $("#vehicle-prompt").hidden=!!vehicle;
  $("#service-options").hidden=!vehicle;
  $(".selection-bottom").hidden=!vehicle;
  if(initial&&compatible(initial,vehicle)){
    picks.add(initial.id);
    requested="";
  }
  $("#choices").innerHTML=services.filter(s=>compatible(s,vehicle)).map(s=>
    '<label class="service-check"><input type="checkbox" name="items" value="'+s.id+'"'+(picks.has(s.id)?' checked':'')+'>'+
    '<span>'+esc(nameOf(s))+'</span><span class="item-price'+(s.price?'':' on-request')+'">'+price(s)+'</span></label>'
  ).join('');
  updateEstimate();
}
$("#vehicle-options").addEventListener('change',e=>{
  if(e.target.name==="vehicle")selectVehicle(e.target.value);
});
$("#choices").addEventListener('change',e=>{
  const field=e.target;
  if(field.name!=="items")return;
  if(field.checked)picks.add(field.value);
  else picks.delete(field.value);
  updateEstimate();
});
function showSummary(){
  const items=chosen(),total=estimate(items);
  $("#summary-vehicle").textContent=vehicleName();
  showDiscount("#summary-discount",total.offer);
  $("#summary-items").textContent=items.map(s=>nameOf(s)+" ("+price(s)+")").join(" · ");
  $("#summary-total").textContent=total.label+" — "+total.value+(total.extra?"\n"+total.extra:"");
}

function renderServices(){
  if(!services.some(s=>s.group===category))category=services[0]?.group||"wash";
  $$("[data-filter]").forEach(b=>b.hidden=!services.some(s=>s.group===b.dataset.filter));
  $('#results [data-book="car"]').hidden=!services.some(s=>s.id==='car');
  $$("[data-filter]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.filter===category)));
  $("#cards").innerHTML=services.filter(s=>s.group===category).map(s=>
    '<article class="card"><div class="photo"><img src="assets/'+(s.photo||s.id)+'.jpg" alt="" loading="lazy"></div>'+
    '<div class="card-info"><div class="card-head"><h3>'+esc(nameOf(s))+'</h3><span class="price'+(s.price?'':' variable')+'">'+price(s)+'</span></div>'+
    '<p>'+esc(tr(...s.description))+'</p><button data-book="'+s.id+'" aria-label="'+tr('Request ','अनुरोध करें ')+esc(nameOf(s))+'">'+
    icon('date')+tr('Book Service','सर्विस बुक करें')+'</button></div></article>').join('');
}
$$('[data-filter]').forEach(b=>b.addEventListener('click',()=>{category=b.dataset.filter;renderServices()}));

const language=$('#language');
$$('[data-hi]').forEach(node=>node.dataset.en=node.textContent);
function applyLanguage(){
  document.documentElement.lang=tr("en-IN","hi-IN");
  document.title=tr('Ridhi Sidhi Washing & Service Center | Aligarh, Rajasthan','रिद्धि सिद्धि धुलाई एंड सर्विस सेंटर | अलीगढ़, राजस्थान');
  $$('[data-hi]').forEach(node=>node.textContent=tr(node.dataset.en,node.dataset.hi));
  $('#language span').textContent=tr("हिंदी","English");
  $('#language span').lang=tr("hi","en");
  language.setAttribute('aria-label',tr("हिंदी में देखें","View in English"));
  $('#menu').setAttribute('aria-label',tr("Menu","मेन्यू"));
  $('#nav').setAttribute('aria-label',tr("Main navigation","मुख्य मेन्यू"));
  $('#filters').setAttribute('aria-label',tr("Service categories","सर्विस की श्रेणियाँ"));
  $('#reveal').setAttribute('aria-label',tr("Compare before and after washing","धुलाई से पहले और बाद की तुलना"));
  $('.call').setAttribute('aria-label',tr("Call now","कॉल करें"));
  $('#quick-contact').setAttribute('aria-label',tr("Quick contact","सीधा संपर्क"));
  $('.quick-chat').setAttribute('aria-label',tr("Chat on WhatsApp","WhatsApp पर बात करें"));
  $('.quick-chat').title=tr("Chat on WhatsApp","WhatsApp पर बात करें");
  $('.call').title=tr("Call now","कॉल करें");
  $('#address-status').textContent="";
  updateMap();
  $('#dismiss').setAttribute('aria-label',tr("Close","बंद करें"));
  $('#pick-day').setAttribute('aria-label',tr("Open calendar","कैलेंडर खोलें"));
  $('#day').setAttribute('aria-label',tr("Calendar","कैलेंडर"));
  renderFanReviews();
  setReviewLanguage();
  renderGallery();
  renderPackages();
  renderServices();
  compare();
}
language.addEventListener("click",()=>{
  hindi=!hindi;
  try{localStorage.setItem("rs-lang",hindi?'hi':'en')}catch{}
  applyLanguage();
});
function setNav(open){
  $("#menu").setAttribute('aria-expanded',String(open));
  $("#nav").classList.toggle("open",open);
}
$("#menu").onclick=()=>setNav(!$("#nav").classList.contains('open'));
document.addEventListener('click',event=>{
  if(!event.target.closest('#menu'))setNav(false);
  const button=event.target.closest("[data-book]");
  if(button) openBooking(button.dataset.book);
});
document.addEventListener('keydown',e=>{
  if(e.key==="Escape"&&$('#nav').classList.contains('open')){setNav(false);$("#menu").focus()}
});
$("#topbar").addEventListener("focusout",e=>{if(!$("#topbar").contains(e.relatedTarget))setNav(false)});
const links=$$('#nav a');
const topbar=$('#topbar');
function syncSection(){
  const bottom=window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-4;
  const line=topbar.offsetHeight+Math.min(innerHeight*.31,230);
  const current=bottom?links.at(-1):links.filter(a=>!a.hidden&&$(a.hash).getBoundingClientRect().top<=line).at(-1)||links[0];
  topbar.classList.toggle('floating',current.hash!=='#home'&&current.hash!=='#contact');
  for(const a of links){
    if(a===current)a.setAttribute("aria-current","location");
    else a.removeAttribute("aria-current");
  }
}
addEventListener("scroll",syncSection,{passive:true});
addEventListener("resize",()=>{if(innerWidth>1050)setNav(false);syncSection()});

const mapFrame=$('#shop-map');
const mapSource=mapFrame.getAttribute('src');
function updateMap(){
  const offline=window.navigator?.onLine===false;
  mapFrame.hidden=offline;
  $('#map-unavailable').hidden=!offline;
  mapFrame.title=tr("Ridhi Sidhi on Google Maps, Aligarh, Rajasthan","Google Maps पर रिद्धि सिद्धि, अलीगढ़, राजस्थान");
  if(offline){
    mapFrame.removeAttribute('src');
    return;
  }
  const src=hindi?mapSource.replace("hl=en","hl=hi"):mapSource;
  if(mapFrame.getAttribute('src')!==src)mapFrame.setAttribute('src',src);
}
addEventListener("offline",updateMap);
addEventListener("online",updateMap);
$('#copy-address').onclick=async()=>{
  const address=$('#shop-address'),status=$('#address-status');
  try{
    await navigator.clipboard.writeText(address.textContent);
    status.textContent=tr("Address copied.","पता कॉपी हो गया।");
  }catch{
    const selection=window.getSelection?.();
    if(selection){selection.removeAllRanges();selection.selectAllChildren(address)}
    status.textContent=tr("Use Copy on the address above.","ऊपर दिए गए पते को कॉपी करें।");
  }
};
function compare(){
  const amount=$('#reveal').value;
  $('.comparison').style.setProperty('--cut',amount+'%');
  $('#reveal').setAttribute('aria-valuetext',tr(amount+'% before, '+(100-amount)+'% after',amount+'% पहले, '+(100-amount)+'% बाद में'));
}
$("#reveal").addEventListener("input",compare);

const modal=$("#booking"),form=$("#request"),day=$("#day"),time=$("#time"),customer=$("#customer");
const dateEntry=$("#date-entry"),pickDay=$("#pick-day");
// Keep availability checks in ISO order. Display and type day first in both languages.
function displayDate(value){
  return value ? value.split('-').reverse().join('-') : '';
}
function parseDate(value){
  const text=value.trim().replace(/[०-९]/g,c=>String(c.charCodeAt(0)-0x0966));
  const parts=text.match(/^(\d{2})(\d{2})(\d{4})$/)||text.match(/^(\d{1,2})[-./ ](\d{1,2})[-./ ](\d{4})$/);
  if(!parts)return '';
  const [,d,m,y]=parts;
  const result=y+'-'+m.padStart(2,'0')+'-'+d.padStart(2,'0');
  const date=new Date(result+'T00:00:00Z');
  return Number.isFinite(+date)&&date.toISOString().slice(0,10)===result?result:'';
}
const invalidDate=()=>tr("Enter a valid date in DD-MM-YYYY format.","सही तारीख़ DD-MM-YYYY में लिखें।");
const indianTime=()=>new Date(Date.now()+330*60000);
const iso=d=>d.toISOString().slice(0,10);
const nowMinutes=d=>d.getUTCHours()*60+d.getUTCMinutes();
const slots=Array.from({length:26},(_,i)=>420+30*i);
const labelFor=mins=>{
  const h=Math.floor(mins/60);
  return (h%12||12)+':'+String(mins%60).padStart(2,'0')+(h<12?' AM':' PM');
};
function available(date,now=indianTime()){
  if(!date||date<iso(now))return [];
  return slots.filter(min=>date!==iso(now)||min>nowMinutes(now));
}
function setTimes(){
  const now=indianTime();
  day.min=iso(now);
  const previous=time.value;
  const times=available(day.value,now);
  time.replaceChildren(new Option(times.length?tr("Select time","समय चुनें"):tr("No slots","समय उपलब्ध नहीं"),""),...times.map(m=>new Option(labelFor(m),String(m))));
  time.disabled=times.length===0;
  if(times.includes(Number(previous)))time.value=previous;
  if(day.value&&day.value<day.min) fail(dateEntry,tr('Please choose today or a future date.','आज की या आगे की तारीख़ चुनें।'),false);
  else if(day.value&&!times.length)fail(dateEntry,tr('No times left today. Please choose a later date.','आज का समय निकल गया है। आगे की तारीख़ चुनें।'),false);
}
function clearError(){
  $("#error").textContent="";
  $$('#request [aria-invalid]').forEach(el=>{el.removeAttribute('aria-invalid');el.removeAttribute('aria-describedby')});
}
function fail(field,message,focus=true){
  clearError();
  $("#error").textContent=message;
  field.setAttribute('aria-invalid','true');
  field.setAttribute('aria-describedby','error');
  if(focus)field.focus();
  return false;
}
function showStep(step){
  resetSubmission('booking');
  clearError();
  $("#selection").hidden=step!=="services";
  form.hidden=step!=="details";
  $("#review").hidden=step!=="review";
  $("#feedback").textContent="";
  if(step!=="review"){
    $("#send").removeAttribute("href");
    $("#message").textContent="";
  }
  const titles={
    services:tr("Choose Services","सर्विस चुनें"),
    details:tr("Your Appointment","अपॉइंटमेंट का विवरण"),
    review:tr("Your Request","आपका अनुरोध")
  };
  $("#book-title").textContent=titles[step];
  if(step==="details"){
    showSummary();
    setTimes();
  }
  modal.scrollTop=0;
  if(modal.open)$("#book-title").focus({preventScroll:true});
}
function openBooking(id=""){
  picks.clear();
  const offer=packages.find(p=>p.id===id);
  if(offer)offer.ids.forEach(serviceId=>picks.add(serviceId));
  requested=offer?"":id;
  const preset=services.find(s=>s.id===id);
  const defaultType=offer?.type||(preset?.type&&preset.type!=='all'?preset.type:'');
  selectVehicle(defaultType);
  const now=indianTime();
  const first=available(iso(now),now).length?iso(now):iso(new Date(+now+86400000));
  if(!day.value||day.value<first)day.value=first;
  dateEntry.value=displayDate(day.value);
  showStep("services");
  modal.showModal();
  $("#book-title").focus({preventScroll:true});
}
$("#continue").onclick=()=>{if(chosen().length)showStep("details")};
$("#change").onclick=()=>showStep("services");
$('#dismiss').onclick=()=>modal.close();
modal.addEventListener('click',e=>{if(e.target===modal)modal.close()});
form.addEventListener('input',clearError,true);
function calendarChanged(){
  clearError();
  dateEntry.value=displayDate(day.value);
  setTimes();
}
day.addEventListener('change',calendarChanged);
function typeDate(){
  const value=parseDate(dateEntry.value);
  if(value!==day.value){day.value=value;setTimes()}
  if(value&&/^\d{8}$/.test(dateEntry.value))dateEntry.value=displayDate(value);
}
dateEntry.addEventListener('input',typeDate);
dateEntry.addEventListener('change',()=>{
  typeDate();
  if(day.value)dateEntry.value=displayDate(day.value);
  else if(dateEntry.value)fail(dateEntry,invalidDate(),false);
});
if(typeof day.showPicker==='function'){
  pickDay.onclick=()=>{
    day.min=iso(indianTime());
    try{day.showPicker()}catch{dateEntry.focus()}
  };
}else{
  $('.date-control').classList.add('native');
  day.tabIndex=0;
  pickDay.tabIndex=-1;
  pickDay.setAttribute('aria-hidden','true');
}
function valid(){
  clearError();
  if(!chosen().length){showStep("services");return false;}
  if(!/\p{L}/u.test(customer.value.trim()))return fail(customer,tr("Please enter your name.","अपना नाम भरें।"));
  const now=indianTime();
  if(!day.value||day.value!==parseDate(dateEntry.value))return fail(dateEntry,invalidDate());
  if(day.value<iso(now))return fail(dateEntry,tr("Choose today or a future date.","आज की या आगे की तारीख़ चुनें।"));
  dateEntry.value=displayDate(day.value);
  if(!available(day.value,now).includes(Number(time.value))){
    setTimes();
    if(time.disabled)return fail(dateEntry,tr("No times left today. Choose a later date.","आज का समय निकल गया है। आगे की तारीख़ चुनें।"));
    return fail(time,tr("Select an upcoming time during business hours.","दुकान के समय में आगे का समय चुनें।"));
  }
  return true;
}
function message(){
  const items=chosen(), total=estimate(items);
  const name=customer.value.trim(),note=$("#note").value.trim();
  const date=displayDate(day.value);
  const when=date+', '+labelFor(Number(time.value))+' IST';
  return [
    tr('Hello Ridhi Sidhi, my name is '+name+'.','नमस्ते रिद्धि सिद्धि, मेरा नाम '+name+' है।'),
    tr('Vehicle — ','गाड़ी — ')+vehicleName(),
    ...items.map(s=>'• '+esc(nameOf(s))+' — '+price(s)),
    total.offer?packageLine(total.offer)+' (−'+inRupees(total.offer.saving)+')':"",
    total.label+' — '+total.value,
    total.extra,
    tr('Preferred time — ','समय — ')+when,
    note?tr('Notes — ','अन्य जानकारी — ')+note:"",
    tr('Please confirm the services, final price and time for one visit.','कृपया एक ही विज़िट में इन सभी सर्विस, कुल रेट और समय की पुष्टि करें।')
  ].filter(Boolean).join('\n');
}
form.onsubmit=e=>{
  e.preventDefault();
  if(!valid())return;
  const text=message();
  $('#message').textContent=text;
  $('#send').href='https://wa.me/919672101384?text='+encodeURIComponent(text);
  showStep("review");
};
$('#edit').onclick=()=>showStep('details');
$('#send').onclick=e=>{
  if(!available(day.value).includes(Number(time.value))){
    e.preventDefault();showStep("details");valid();
  }
};
async function copyDraft(source,status){
  try{
    await navigator.clipboard.writeText(source.textContent);
    status.textContent=tr("Message copied.","मैसेज कॉपी हो गया।");
  }catch{
    const selection=getSelection();selection.removeAllRanges();selection.selectAllChildren(source);
    status.textContent=tr("Select Copy on your device to copy this text.","चुने हुए मैसेज को अपने फ़ोन पर कॉपी करें।");
  }
}
$('#copy').onclick=()=>copyDraft($('#message'),$('#feedback'));

// Customer reviews use a separate, private WhatsApp draft. No public post is created.
const reviewDialog=$('#customer-review'),reviewForm=$('#review-form');
const reviewService=$('#review-service'),comment=$('#review-comment');
const reviewStars=$$('input[name="stars"]');
const currentRating=()=>Number(reviewStars.find(el=>el.checked)?.value||0);
const reviewOptions=()=>[
  ['',tr('Select a service','सर्विस चुनें')],
  ...services.map(s=>[s.id,nameOf(s)]),
  ['multiple',tr('Multiple services','एक से अधिक सर्विस')],
  ['other',tr('Overall experience','कुल अनुभव')]
];
function showRating(){
  const n=currentRating();
  $('#rating-value').textContent=n?tr(n+' / 5','5 में से '+n):'';
}
function setReviewLanguage(){
  $('#close-review').setAttribute('aria-label',tr("Close review","रिव्यू बंद करें"));
  $$('.stars[data-score]').forEach(s=>{
    const n=s.dataset.score;
    s.setAttribute('aria-label',tr(n+' out of 5 stars','5 में से '+n+' स्टार'));
  });
  reviewStars.forEach(r=>r.setAttribute('aria-label',tr(r.value+(r.value==='1'?' star':' stars'),r.value+' स्टार')));
  const previous=reviewService.value;
  reviewService.replaceChildren(...reviewOptions().map(([id,title])=>new Option(title,id)));
  reviewService.value=previous;
  showRating();
}
function clearReviewError(){
  $('#review-error').textContent='';
  $$('#review-form [aria-invalid]').forEach(el=>{
    el.removeAttribute('aria-invalid');
    el.removeAttribute('aria-describedby');
  });
}
function reviewIssue(field,text){
  $('#review-error').textContent=text;
  field.setAttribute('aria-invalid','true');
  field.setAttribute('aria-describedby','review-error');
  field.focus();
}
function reviewStep(preview){
  resetSubmission('review');
  clearReviewError();
  $('#review-intro').hidden=preview;
  reviewForm.hidden=preview;
  $('#review-preview').hidden=!preview;
  $('#review-heading').textContent=preview?tr("Your Review","आपका रिव्यू"):tr("Write a Review","रिव्यू लिखें");
  $('#review-status').textContent='';
  if(!preview){
    $('#share-feedback').removeAttribute('href');
    $('#review-draft').textContent='';
  }
  reviewDialog.scrollTop=0;
  if(reviewDialog.open)$(preview?'#review-draft':'#review-heading').focus({preventScroll:true});
}
$('#write-review').onclick=()=>{
  $('#share-review').checked=false;
  reviewStep(false);
  reviewDialog.showModal();
  $('#review-heading').focus({preventScroll:true});
};
$('#close-review').onclick=()=>reviewDialog.close();
reviewDialog.addEventListener('click',e=>{if(e.target===reviewDialog)reviewDialog.close()});
reviewForm.addEventListener('input',clearReviewError);
reviewStars.forEach(r=>r.addEventListener('change',showRating));
reviewForm.onsubmit=e=>{
  e.preventDefault();
  clearReviewError();
  const n=currentRating();
  if(!n)return reviewIssue(reviewStars[0],tr('Select a star rating.','स्टार रेटिंग चुनें।'));
  const service=reviewOptions().find(([id])=>id&&id===reviewService.value);
  if(!service)return reviewIssue(reviewService,tr('Select a service or your overall experience.','सर्विस या कुल अनुभव चुनें।'));
  const body=comment.value.trim(), displayName=$('#review-name').value.trim();
  if(!body)return reviewIssue(comment,tr('Write a few words about your visit.','अपने अनुभव के बारे में कुछ लिखें।'));
  const permission=$('#share-review').checked;
  const draft=[
    tr('Ridhi Sidhi · Customer review','रिद्धि सिद्धि · ग्राहक का रिव्यू'),
    tr('Rating — ','रेटिंग — ')+n+'/5',
    tr('Service — ','सर्विस — ')+service[1],
    displayName?tr('Display name — ','नाम — ')+displayName:'',
    tr('Review — ','रिव्यू — ')+body,
    permission
      ?tr('You may publish this review and my chosen display name on your website.','आप यह रिव्यू और मेरा दिया हुआ नाम अपनी वेबसाइट पर दिखा सकते हैं।')
      :tr('Please keep this review private.','कृपया यह रिव्यू निजी रखें।')
  ].filter(Boolean).join('\n');
  $('#review-draft').textContent=draft;
  $('#share-feedback').href='https://wa.me/919672101384?text='+encodeURIComponent(draft);
  reviewStep(true);
};
$('#revise-review').onclick=()=>reviewStep(false);
$('#copy-review').onclick=()=>copyDraft($('#review-draft'),$('#review-status'));
// The gallery uses only the local demo set. Its filters are independent of bookings.
let galleryItems=storefront.gallery;
const galleryAsset=file=>'assets/'+file;
const galleryGrid=$('#gallery-grid'),galleryMore=$('#gallery-more'),galleryFilters=$$('[data-gallery-filter]');
const viewer=$('#gallery-viewer'),stage=$('#gallery-stage'),largePhoto=$('#gallery-image'),movie=$('#gallery-video');
const galleryLimit=6;
let galleryCategory='all',expanded=false,group=galleryItems,slide=0,touchOrigin=null;
function renderGallery(){
  if(!galleryItems.some(i=>i.type===galleryCategory))galleryCategory="all";
  galleryFilters.forEach(b=>b.hidden=b.dataset.galleryFilter!=='all'&&!galleryItems.some(i=>i.type===b.dataset.galleryFilter));
  $('.gallery-note').textContent=galleryItems.some(i=>i.sample)?tr('This gallery includes demo media.','इस गैलरी में डेमो फ़ोटो या वीडियो भी हैं।'):'';
  $('#gallery').hidden=!galleryItems.length;
  $('#nav a[href="#gallery"]').hidden=!galleryItems.length;
  group=galleryItems.filter(item=>galleryCategory==='all'||item.type===galleryCategory);
  const visible=expanded?group:group.slice(0,galleryLimit);
  galleryFilters.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.galleryFilter===galleryCategory)));
  $('#gallery-filters').setAttribute('aria-label',tr('Gallery categories','गैलरी की श्रेणियाँ'));
  $('#gallery-close').setAttribute('aria-label',tr('Close gallery','गैलरी बंद करें'));
  $('#gallery-prev').setAttribute('aria-label',tr('Previous item','पिछला'));
  $('#gallery-next').setAttribute('aria-label',tr('Next item','अगला'));
  galleryGrid.innerHTML=visible.map((item,i)=>{
    const name=esc(tr(...item.name)),isVideo=!!item.video;
    const action=isVideo?tr('Play video','वीडियो चलाएँ'):tr('Enlarge photo','फ़ोटो बड़ा करके देखें');
    const time=isVideo?'<span class="clip-time">'+item.duration+'</span>':'';
    return '<button type="button" class="gallery-tile'+(isVideo?' clip-tile':'')+'" data-slide="'+i+
      '" aria-haspopup="dialog" aria-label="'+action+' · '+name+(isVideo?' · '+item.duration:'')+'">'+
      '<img loading="lazy" decoding="async" width="786" height="488" src="'+(item.image||galleryAsset(item.photo+'.jpg'))+'" alt="'+esc(tr(...item.alt))+'">'+
      '<span class="gallery-tool">'+icon(isVideo?'play':'expand')+'</span>'+
      '<span class="tile-name">'+name+'</span>'+time+'</button>';
  }).join('');
  $('#gallery-count').textContent=tr('Showing '+visible.length+' of '+group.length,'कुल '+group.length+' में से '+visible.length+' दिख रहे हैं');
  galleryMore.hidden=group.length<=galleryLimit;
  galleryMore.setAttribute('aria-expanded',String(expanded));
  $('#gallery-more span').textContent=expanded?tr('Show less','कम देखें'):tr('View All','सभी देखें')+' ('+group.length+')';
}
galleryFilters.forEach(b=>b.addEventListener('click',()=>{
  if(galleryCategory===b.dataset.galleryFilter)return;
  galleryCategory=b.dataset.galleryFilter;
  expanded=false;
  renderGallery();
}));
galleryMore.onclick=()=>{
  expanded=!expanded;
  renderGallery();
  if(expanded)$('#gallery-grid [data-slide="'+galleryLimit+'"]').focus();
  else $('#gallery').scrollIntoView({block:'start'});
};
function clearMedia(){
  touchOrigin=null;
  if(movie.hasAttribute('src')){
    movie.pause();
    movie.removeAttribute('src');
    movie.removeAttribute('poster');
    movie.load();
  }
  movie.hidden=true;
  largePhoto.hidden=true;
  largePhoto.removeAttribute('src');
  $('#gallery-error').hidden=true;
}
function showSlide(index){
  clearMedia();
  slide=(index+group.length)%group.length;
  const item=group[slide],src=(item.image||galleryAsset(item.photo+'.jpg'));
  $('#gallery-caption').textContent=tr(...item.name);
  $('#gallery-position').textContent=(slide+1)+' / '+group.length;
  $('#gallery-prev').hidden=$('#gallery-next').hidden=group.length===1;
  if(item.video){
    movie.setAttribute('aria-label',tr(...item.alt));
    movie.poster=src;
    movie.src=galleryAsset(item.video);
    movie.hidden=false;
  }else{
    largePhoto.alt=tr(...item.alt);
    largePhoto.src=src;
    largePhoto.hidden=false;
  }
}
movie.addEventListener('error',()=>{
  if(!movie.error||!movie.hasAttribute('src'))return;
  movie.hidden=true;
  $('#gallery-error').hidden=false;
});
galleryGrid.addEventListener('click',event=>{
  const tile=event.target.closest('[data-slide]');
  if(!tile)return;
  showSlide(Number(tile.dataset.slide));
  viewer.showModal();
  if(!movie.hidden)movie.play().catch(()=>{}); // Keep native controls if playback requires a second tap.
});
$('#gallery-prev').onclick=()=>showSlide(slide-1);
$('#gallery-next').onclick=()=>showSlide(slide+1);
$('#gallery-close').onclick=()=>viewer.close();
viewer.addEventListener('close',clearMedia);
viewer.addEventListener('keydown',e=>{
  if(e.target===movie||group.length<2||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();
    showSlide(slide+(e.key==='ArrowLeft'?-1:1));
  }
});
stage.addEventListener('touchstart',e=>{
  const finger=e.touches.length===1?e.touches[0]:null;
  const onControls=finger&&e.target===movie&&finger.clientY>=movie.getBoundingClientRect().bottom-68;
  touchOrigin=onControls?null:finger;
},{passive:true});
stage.addEventListener('touchcancel',()=>{touchOrigin=null},{passive:true});
stage.addEventListener('touchend',e=>{
  const start=touchOrigin;
  touchOrigin=null;
  if(!start||group.length<2||e.touches.length)return;
  const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;
  if(Math.abs(dx)>45&&Math.abs(dx)>1.5*Math.abs(dy))showSlide(slide+(dx<0?1:-1));
},{passive:true});

function renderFanReviews(){
  $$('.review-list .review-card').forEach((node,i)=>{
    node.hidden=!storefront.reviews.some(r=>r.id==='sample-'+i);
  });
  const visible=storefront.reviews.filter(r=>!r.sample);
  $('#approved-reviews').innerHTML=visible.map(r=>{
    const stars=Array.from({length:5},(_,i)=>'<svg aria-hidden="true" class="icon'+(i<r.score?' filled':'')+'"><use href="#i-star"/></svg>').join('');
    const label=reviewOptions().find(([key])=>key===r.service)?.[1]||tr("Service","सर्विस");
    return '<article class="review-card"><div class="review-top"><span class="stars" role="img" aria-label="'+r.score+' / 5">'+stars+'</span></div><p>“'+esc(r.body)+'”</p><h3>'+esc(r.name||tr("Customer","ग्राहक"))+' · '+esc(label)+'</h3></article>';
  }).join('');
  $('.review-list').hidden=!storefront.reviews.some(r=>r.sample);
  $('#no-reviews').hidden=!!storefront.reviews.length;
}
function useData(data){
  storefront=data;services=data.services;packages=data.packages;
  bySaving=packages.slice().sort((a,b)=>b.saving-a.saving);
  galleryItems=data.gallery;applyLanguage();
}
function resetSubmission(which){
  $('#submit-'+which).disabled=false;
  $('#receipt-'+which).textContent='';
}
try{hindi=localStorage.getItem('rs-lang')==='hi'}catch{}
applyLanguage();
syncSection();
