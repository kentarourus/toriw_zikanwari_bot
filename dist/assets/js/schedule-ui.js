import {merge,collect,choose,shift,periodState} from './daybook.js';
import {tokyoDateKey} from './timetable-dates.js?v=3';
const $=id=>document.getElementById(id);
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const clock=()=>new Date(Date.now()+32400000).toISOString().slice(11,16);
export function setup(render,mark=()=>{}){
 const path=new URL(document.body.dataset.snapshot,location.href);
 path.pathname=path.pathname.replace(/([^/]+\.json)$/,'history-$1');
 const store='book:'+path.pathname;
 const prefs={start:'auto',cutoff:'16:00',history:'7',highlight:true,motion:true,review:true,normal:[],...read(store+':prefs',{})};
 let archive=read(store,[]),manual=null,selected,visible=[],focusDay=true;
 let lastSource,lastSaved='',live=[];
 const group=$('days');
 const prev=document.createElement('button'),next=document.createElement('button');
 const bar=document.createElement('div');
 bar.className='day-strip';
 group.before(bar);bar.append(prev,group,next);
 for(const [button,step,label] of [[prev,-1,'前の日'],[next,1,'次の日']]){
  button.type='button';button.textContent=step<0?'‹':'›';
  button.setAttribute('aria-label',label);
  button.onclick=()=>{const day=visible[visible.indexOf(selected)+step];if(day)pick(day.key)};
 }
 const dialog=$('preferences');
 const form=$('options');
 const rows=$('slots');
 function prune(){
  const first=shift(tokyoDateKey(),-7);
  try{
   for(const key of Object.keys(localStorage)){
    if((key.startsWith(store+':review:')||key.startsWith(store+':slots:'))&&key.slice(-10)<first)localStorage.removeItem(key);
   }
  }catch{}
 }
 prune();
 const dateSchedule=()=>store+':slots:'+tokyoDateKey();
 function motion(){
  document.body.dataset.animation=prefs.motion?'on':'off';
  document.dispatchEvent(new Event('scenerychange'));
 }
 motion();
 for(let i=1;i<=8;i++){
  const line=document.createElement('div');
  line.innerHTML='<span>'+i+'限</span><input type="time" aria-label="'+i+'限開始"><input type="time" aria-label="'+i+'限終了">';
  rows.append(line);
 }
 function loadTimes(){
  const slots=form.mode.value==='special'?read(dateSchedule(),[]):prefs.normal;
  rows.querySelectorAll('input').forEach((el,i)=>el.value=slots[Math.floor(i/2)]?.[i%2]||'');
 }
 form.mode.onchange=loadTimes;
 $('gear').onclick=()=>{
  for(const k of ['start','cutoff','history'])form.elements[k].value=prefs[k];
  for(const k of ['highlight','motion','review'])form.elements[k].checked=prefs[k];
  form.mode.value=read(dateSchedule(),null)?'special':'normal';
  loadTimes();$('time-error').textContent='';dialog.showModal();
 };
 $('close-options').onclick=()=>dialog.close();
 form.onsubmit=e=>{
  e.preventDefault();
  let end='';
  const slots=[];
  for(const line of rows.children){
   const [a,b]=[...line.querySelectorAll('input')].map(x=>x.value);
   if((a||b)&&(!a||!b||a>=b||a<end)){
    $('time-error').textContent='開始・終了時刻を重ならないように入力してください。';return;
   }
   slots.push([a,b]);if(b)end=b;
  }
  const reset=form.start.value!==prefs.start||form.cutoff.value!==prefs.cutoff;
  for(const k of ['start','cutoff','history'])prefs[k]=form.elements[k].value;
  for(const k of ['highlight','motion','review'])prefs[k]=form.elements[k].checked;
  if(form.mode.value==='special'&&end)save(dateSchedule(),slots);
  else{
   if(form.mode.value==='normal')prefs.normal=slots;
   save(dateSchedule(),null);
  }
  save(store+':prefs',prefs);motion();dialog.close();
  if(reset)manual=null;
  focusDay=true;render();
 };
 function pick(key){
  if(key===selected?.key){manual=key;return}
  manual=key;focusDay=true;
  const today=tokyoDateKey();
  if(key<today)mark('past');
  if(key===today&&clock()>=prefs.cutoff)mark('returnToday');
  if(key===shift(today,1))mark('tomorrow');
  mark('dateChange');render();
 }
 let start;
 $('lessons').addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
 $('lessons').addEventListener('touchend',e=>{
  if(!start)return;
  const x=e.changedTouches[0].clientX-start.clientX,y=e.changedTouches[0].clientY-start.clientY;
  start=null;
  if(Math.abs(x)<50||Math.abs(x)<Math.abs(y)*1.6)return;
  const next=visible[visible.indexOf(selected)+(x<0?1:-1)];
  if(next)pick(next.key);
 },{passive:true});
 function scrollToDay(){
  if(!group.clientWidth)return;
  const button=group.querySelector('[aria-pressed=true]');
  if(!button)return;
  const i=visible.indexOf(selected);
  const left=i>0&&selected.key>tokyoDateKey()?i-1:i;
  group.scrollLeft=left*(button.offsetWidth+5);
  focusDay=false;
 }
 document.addEventListener('tabchange',()=>{if(focusDay)scrollToDay()});
 new ResizeObserver(()=>{
  if(selected&&group.clientWidth)scrollToDay();
 }).observe(group);
 function show(data){
  const today=tokyoDateKey(),now=clock();
  if(lastSource!==data){live=collect(data);lastSource=data}
  const all=merge(today,archive,live);
  archive=all.filter(d=>d.key<=today);
  const revision=archive.map(d=>d.key+d.capturedAt).join('|');
  if(revision!==lastSaved){save(store,archive);lastSaved=revision}
  visible=all.filter(d=>d.key>=shift(today,-Number(prefs.history)));
  if(!visible.length)visible=all.slice(-1);
  const day=choose(visible,today,now,prefs,manual);
  if(!day){
   group.replaceChildren();$('lessons').textContent='この期間の時間割を取得できません。更新してください。';
   $('past-note').textContent='';$('week').textContent='';$('count').textContent='';
   $('review').hidden=true;$('plan').hidden=true;selected=null;return null;
  }
  if(day.key!==selected?.key)focusDay=true;
  selected=day;
  prev.disabled=day===visible[0];next.disabled=day===visible.at(-1);
  const old=group.scrollLeft;
  group.replaceChildren();
  for(const d of visible){
   const b=document.createElement('button');
   b.classList.toggle('is-today',d.key===today);
   b.setAttribute('aria-label',d.date+' '+d.weekday+'曜日');
   b.setAttribute('aria-pressed',String(d===day));
   if(d.key===today)b.setAttribute('aria-current','date');
   const label=d.key===today?'今日':d.key===shift(today,1)?'明日':d.weekday+'曜日';
   for(const [tag,text] of [['span',Number(d.key.slice(5,7))+'月'],['strong',Number(d.key.slice(8))],['span',label]]){
    const part=document.createElement(tag);part.textContent=text;b.append(part);
   }
   b.onclick=()=>pick(d.key);group.append(b);
  }
  if(focusDay)scrollToDay();else group.scrollLeft=old;
  $('past-note').textContent=day.key<today||!live.some(d=>d.key===day.key)?'保存した時間割 · '+day.date+'（'+day.weekday+'）':'';
  $('week').textContent=day.week;
  $('selected-date').textContent=day.date+'（'+day.weekday+'曜日）';
  const review=$('review'),root=$('review-list');
  const target=day.key<today?day:all.find(d=>d.key===today);
  const lessons=target?.lessons.filter(l=>l.subject)||[];
  review.hidden=!prefs.review||!lessons.length;
  root.replaceChildren();
  if(!review.hidden){
   const id=store+':review:'+target.key,checks=read(id,{});
   const update=()=>{$('review-title').textContent=(target.key===today?'今日':target.date)+'の振り返り　'+lessons.filter(l=>checks[l.period]===l.subject).length+' / '+lessons.length};
   for(const l of lessons){
    const label=document.createElement('label'),box=document.createElement('input');
    box.type='checkbox';box.checked=checks[l.period]===l.subject;
    box.onchange=()=>{checks[l.period]=box.checked?l.subject:null;save(id,checks);mark('reviewCheck');update()};
    label.append(box,l.period+'限　'+l.subject.split('\n')[0]);root.append(label);
   }
   update();
  }
  return day;
 }
 $('review').ontoggle=()=>{if($('review').open)mark('reviewOpen')};
 function highlight(){
  $('lessons').querySelectorAll('.lesson-state').forEach(n=>n.remove());
  $('lessons').querySelectorAll('.current-period').forEach(n=>n.classList.remove('current-period'));
  if(!prefs.highlight||selected?.key!==tokyoDateKey())return;
  const slots=read(dateSchedule(),prefs.normal);
  const {active,next}=periodState(selected,clock(),slots);
  for(const [i,node] of [...$('lessons').children].entries()){
   if(i+1!==active&&i+1!==next)continue;
   const label=document.createElement('small');
   label.className='lesson-state';label.textContent=i+1===active?'授業中':'次の授業';
   node.classList.toggle('current-period',i+1===active);
   node.append(label);
  }
 }
 let lastDay=tokyoDateKey();
 function tick(){
  if(document.hidden)return;
  if(lastDay!==tokyoDateKey()){
   manual=null;lastDay=tokyoDateKey();focusDay=true;prune();
   if(dialog.open)dialog.close();
   document.dispatchEvent(new Event('daychange'));
  }
  if(selected!==choose(visible,lastDay,clock(),prefs,manual)||focusDay)render();
  else highlight();
 }
 function nextMinute(){
  setTimeout(()=>{tick();nextMinute()},60050-Date.now()%60000);
 }
 nextMinute();
 document.addEventListener('visibilitychange',tick);
 fetch(path,{cache:'no-store',signal:AbortSignal.timeout(7000)}).then(r=>r.json()).then(days=>{
  if(!Array.isArray(days))return;
  archive=merge(tokyoDateKey(),archive,days);focusDay=true;render();
 }).catch(()=>{});
 return {show,highlight};
}
