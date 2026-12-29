import {merge,collect,shift,periodState} from '../assets/js/daybook.js';
import {decideSchedule,scheduleStore,kinds} from './policy.js?v=34';
import {tokyoDateKey} from './timetable-dates.js?v=3';
const $=id=>document.getElementById(id);
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const clock=()=>new Date(Date.now()+32400000).toISOString().slice(11,16);
export function setup(render,mark=()=>{}){
 const path=new URL(document.body.dataset.snapshot,location.href);
 path.pathname=path.pathname.replace(/([^/]+\.json)$/,'history-$1');
 const store=scheduleStore();
 const prefs={start:'auto',cutoff:'16:00',history:'3',highlight:true,motion:true,normal:[],...read(store+':prefs',{})};
 if(!['0','1','3'].includes(prefs.history))prefs.history='3';
 delete prefs.review;
 let archive=read(store,[]),manual=null,selected,visible=[],focusDay=true;
 let lastSource,lastSaved='',live=[],currentKind,pendingNext=false;
 if(!Array.isArray(archive))archive=[];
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
 prev.disabled=next.disabled=true;
 const dialog=$('preferences');
 const form=$('options');
 const rows=$('slots');
 function prune(){
  const first=shift(tokyoDateKey(),-3);
  try{
   for(const key of Object.keys(localStorage)){
    if(key.startsWith(store+':review:')||(key.startsWith(store+':slots:')&&key.slice(-10)<first))localStorage.removeItem(key);
   }
  }catch{}
 }
 prune();
 const calendar={...prefs.calendar,...kinds};
 function loadCalendar(){
  const list=$('day-kinds');
  list.replaceChildren();
  $('calendar-options').hidden=!visible.length;
  for(const day of visible){
   const label=document.createElement('label');
   label.textContent=day.date+'（'+day.weekday+'）';
   const field=document.createElement('select');
   field.dataset.date=day.key;
   for(const [value,name] of [['unknown','未確認'],['classes','授業日'],['event','行事'],['off','休業']]){
    field.add(new Option(name,value));
   }
   field.value=calendar[day.key]||'unknown';
   field.disabled=Object.hasOwn(kinds,day.key);
   label.append(field);
   list.append(label);
  }
 }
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
 // Keep both drafts inside this dialog session. A day change must not move today's override to tomorrow.
 let drafts,activeMode,specialKey;
 function captureTimes(){
  drafts[activeMode]=Array.from(rows.children,line=>Array.from(line.querySelectorAll('input'),field=>field.value));
 }
 function loadTimes(mode){
  activeMode=form.mode.value=mode;
  const slots=drafts[mode];
  rows.querySelectorAll('input').forEach((el,i)=>el.value=slots[Math.floor(i/2)]?.[i%2]||'');
  $('time-error').textContent='';
 }
 form.mode.onchange=()=>{captureTimes();loadTimes(form.mode.value)};
 $('gear').onclick=()=>{
  for(const k of ['start','cutoff','history'])form.elements[k].value=prefs[k];
  for(const k of ['highlight','motion'])form.elements[k].checked=prefs[k];
  specialKey=dateSchedule();
  drafts={normal:prefs.normal,special:read(specialKey,[])};
  loadCalendar();loadTimes(drafts.special.length?'special':'normal');dialog.showModal();
 };
 $('close-options').onclick=()=>dialog.close();
 form.onsubmit=e=>{
  e.preventDefault();
  captureTimes();
  for(const mode of ['normal','special']){
   let end='';
   for(const [i,[a,b]] of drafts[mode].entries()){
    if(!a&&!b)continue;
    if(!a||!b||a>=b||a<end){
     loadTimes(mode);
     rows.closest('details').open=true;
     const label=form.mode.selectedOptions[0].textContent;
     $('time-error').textContent=label+'の'+(i+1)+'限の開始・終了時刻を重ならないように入力してください。';
     rows.children[i].querySelectorAll('input')[!a||a<end?0:1].focus();
     return;
    }
    end=b;
   }
  }
  const reset=form.start.value!==prefs.start||form.cutoff.value!==prefs.cutoff;
  for(const k of ['start','cutoff','history'])prefs[k]=form.elements[k].value;
  for(const k of ['highlight','motion'])prefs[k]=form.elements[k].checked;
  prefs.normal=drafts.normal;
  save(specialKey,drafts.special.some(([a])=>a)?drafts.special:null);
  for(const field of $('day-kinds').querySelectorAll('select:enabled')){
   if(field.value==='unknown')delete calendar[field.dataset.date];
   else calendar[field.dataset.date]=field.value;
  }
  const first=shift(tokyoDateKey(),-3);
  prefs.calendar=Object.fromEntries(Object.entries(calendar).filter(([date])=>date>=first&&!Object.hasOwn(kinds,date)));
  save(store+':prefs',prefs);motion();dialog.close();
  if(reset)manual=null;
  focusDay=true;render();
 };
 function pick(key){
  if(key===selected?.key&&manual===key)return;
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
 function positionMarker(button){
  if(!button||!group.clientWidth)return;
  const x=button.getBoundingClientRect().left-group.getBoundingClientRect().left+group.scrollLeft;
  group.style.setProperty('--day-left',x+'px');
 }
 // Keep the selected day discoverable when browsing beyond the four visible dates.
 const returnDay=$('return-day');
 function updateReturnDay(){
  const button=group.querySelector('[aria-pressed=true]');
  if(!button||!selected||!group.clientWidth){returnDay.hidden=true;return}
  const box=group.getBoundingClientRect(),rect=button.getBoundingClientRect();
  const left=rect.right-rect.width/2<box.left;
  returnDay.hidden=!left&&rect.left+rect.width/2<=box.right;
  if(!returnDay.hidden){
   const label=selected.date+'に戻る';
   const text=left?'← '+label:label+' →';
   if(returnDay.textContent!==text)returnDay.textContent=text;
  }
 }
 returnDay.onclick=()=>{
  scrollToDay();
  group.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
 };
 group.addEventListener('scroll',updateReturnDay,{passive:true});
 function scrollToDay(){
  if(!group.clientWidth)return;
  const button=group.querySelector('[aria-pressed=true]');
  if(!button)return;
  const viewport=group.getBoundingClientRect(),rect=button.getBoundingClientRect();
  const delta=Math.min(0,rect.left-viewport.left)+Math.max(0,rect.right-viewport.right);
  if(Math.abs(delta)>.5)group.scrollLeft+=delta;
  positionMarker(button);
  updateReturnDay();
  focusDay=false;
 }
 document.addEventListener('tabchange',()=>{if(focusDay)scrollToDay()});
 new ResizeObserver(()=>{
  if(selected&&group.clientWidth)scrollToDay();
 }).observe(group);
 function decide(today,now){
  return decideSchedule({today,clock:now,prefs,manual,archive,live,calendar});
 }
 function show(data){
  const today=tokyoDateKey(),now=clock();
  if(lastSource!==data){live=data?collect(data):[];lastSource=data}
  const all=merge(today,archive,live);
  archive=all.filter(d=>d.key<=today);
  const revision=archive.map(d=>d.key+d.capturedAt).join('|');
  if(revision!==lastSaved){save(store,archive);lastSaved=revision}
  const {days,chosen:day,pending,candidate,kind}=decide(today,now);
  visible=days;currentKind=kind;pendingNext=pending;
  $('candidate').hidden=!candidate;
  $('candidate').onclick=candidate?()=>pick(candidate.key):null;
  $('candidate').textContent=candidate?candidate.date+'の記載を見る →':'';
  $('day-status').textContent=[
   day&&day.key>today&&!['off','event'].includes(kind)?day.date+'（'+day.weekday+'）を表示中':'',
   pending?'次の授業日は未確認です':''
  ].filter(Boolean).join(' · ');
  if(!day){
   returnDay.hidden=true;
   prev.disabled=next.disabled=true;
   $('selected-date').textContent='';
   focusDay=false;
   group.replaceChildren();group.style.removeProperty('--day-left');$('lessons').textContent='この期間の時間割を取得できません。更新してください。';
   $('past-note').textContent='';$('week').textContent='';$('count').textContent='';
   $('plan').hidden=true;selected=undefined;return null;
  }
  if(day.key!==selected?.key)focusDay=true;
  selected=day;
  prev.disabled=day===visible[0];next.disabled=day===visible.at(-1);
  const old=new Map([...group.children].map(b=>[b.dataset.key,b]));
  const anchor=group.querySelector('[aria-pressed=true]');
  const before=anchor?.getBoundingClientRect().left;
  const keys=new Set(visible.map(d=>d.key));
  for(const [key,b] of old)if(!keys.has(key))b.remove();
  visible.forEach((d,i)=>{
   let b=old.get(d.key);
   if(!b){
    b=document.createElement('button');
    b.dataset.key=d.key;
    b.innerHTML='<span></span><strong></strong><span></span>';
    b.onclick=()=>pick(b.dataset.key);
   }
   if(group.children[i]!==b)group.insertBefore(b,group.children[i]??null);
   b.classList.toggle('is-today',d.key===today);
   b.setAttribute('aria-label',d.date+' '+d.weekday+'曜日');
   b.setAttribute('aria-pressed',String(d===day));
   if(d.key===today)b.setAttribute('aria-current','date');else b.removeAttribute('aria-current');
   b.children[0].textContent=Number(d.key.slice(5,7))+'月';
   b.children[1].textContent=Number(d.key.slice(8));
   b.children[2].textContent=d.key===today?'今日':d.key===shift(today,1)?'明日':d.weekday+'曜日';
  });
  if(anchor?.isConnected)group.scrollLeft+=anchor.getBoundingClientRect().left-before;
  else group.scrollLeft=group.querySelector('[aria-pressed=true]').offsetLeft;
  if(focusDay)scrollToDay();
  else{positionMarker(group.querySelector('[aria-pressed=true]'));updateReturnDay()}
  $('past-note').textContent=day.key<today||!live.some(d=>d.key===day.key)?'保存した時間割 · '+day.date+'（'+day.weekday+'）':'';
  $('week').textContent=day.week;
  $('selected-date').textContent=day.date+'（'+day.weekday+'曜日）';
  return {...day,kind};
 }
 function highlight(){
  $('lessons').querySelectorAll('.lesson-state').forEach(n=>n.remove());
  $('lessons').querySelectorAll('.current-period').forEach(n=>n.classList.remove('current-period'));
  if(!prefs.highlight||selected?.key!==tokyoDateKey()||currentKind!=='classes')return;
  const slots=read(dateSchedule(),null)??prefs.normal;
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
  const decision=decide(lastDay,clock());
  if(selected!==decision.chosen||focusDay||pendingNext!==decision.pending)render();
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
