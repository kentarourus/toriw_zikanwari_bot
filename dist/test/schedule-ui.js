import {merge,collect,shift} from '../assets/js/daybook.js';
import {decideSchedule,scheduleStore,kinds} from './policy.js?v=35';
import {draftTimes,hasTimes,periodHints} from './periods.js?v=35';
import {tokyoDateKey} from './timetable-dates.js?v=3';
const $=id=>document.getElementById(id);
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const clock=()=>new Date(Date.now()+32400000).toISOString().slice(11,16);
const timestamp=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',dateStyle:'short',timeStyle:'short'});
export function setup(render,mark=()=>{}){
 const path=new URL(document.body.dataset.snapshot,location.href);
 path.pathname=path.pathname.replace(/([^/]+\.json)$/,'history-$1');
 const store=scheduleStore();
 const prefs={start:'auto',cutoff:'16:00',history:'3',highlight:true,motion:true,normal:[],...read(store+':prefs',{})};
 if(!['0','1','3'].includes(prefs.history))prefs.history='3';
 delete prefs.review;
 let archive=read(store,[]),manual=null,selected,visible=[],focusDay=true;
 let historyLoading=false,historyLoaded=false,historyQueued=false;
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
 const dateSchedule=(day=tokyoDateKey())=>store+':slots:'+day;
 const todaysTimes=()=>read(dateSchedule(),null)??prefs.normal;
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
 // The optional calculator must not prevent saving independently edited time fields.
 const calculator=document.createElement('form');
 calculator.id='time-helper';
 dialog.append(calculator);
 const bulk=document.createElement('details');
 bulk.id='bulk-times';
 bulk.innerHTML=`<summary>授業時刻を一括入力</summary>
 <label>1限の開始<input id="bulk-start" type="time" form="time-helper" required></label>
 <label>授業時間（分）<input id="bulk-duration" type="number" min="1" inputmode="numeric" form="time-helper" value="50" required></label>
 <label>休憩時間（分）<input id="bulk-break" type="number" min="0" inputmode="numeric" form="time-helper" value="10" required></label>
 <button type="submit" form="time-helper" id="fill-times">8限まで下書きに反映</button>
 <p id="bulk-message" role="status"></p>`;
 rows.before(bulk);
 calculator.onsubmit=e=>{
  e.preventDefault();
  const slots=draftTimes($('bulk-start').value,$('bulk-duration').valueAsNumber,
   $('bulk-break').valueAsNumber,rows.childElementCount);
  if(!slots){
   $('bulk-message').textContent='8限の終了が翌日になります。開始時刻や分数を見直してください。';
   return;
  }
  drafts[activeMode]=slots;
  loadTimes(activeMode);
  $('bulk-message').textContent='昼休みや短縮授業の時刻を下の欄で調整してから、設定を保存してください。';
 };
 // Keep both drafts inside this dialog session. A day change must not move today's override to tomorrow.
 let drafts,bulkDrafts,activeMode,editingDay;
 const bulkFields=[...bulk.querySelectorAll('input')];
 // Until the calculator is edited, use the first period as its starting time.
 bulk.oninput=()=>{bulkDrafts[activeMode]=bulkFields.map(field=>field.value)};
 function captureTimes(){
  drafts[activeMode]=Array.from(rows.children,line=>Array.from(line.querySelectorAll('input'),field=>field.value));
 }
 function loadTimes(mode){
  activeMode=form.mode.value=mode;
  const slots=drafts[mode];
  rows.querySelectorAll('input').forEach((el,i)=>el.value=slots[Math.floor(i/2)]?.[i%2]||'');
  $('bulk-message').textContent='';
  $('time-error').textContent='';
 }
 function chooseMode(mode){
  loadTimes(mode);
  calculator.reset();
  const saved=bulkDrafts[mode];
  if(saved)bulkFields.forEach((field,i)=>{field.value=saved[i]});
  else $('bulk-start').value=drafts[mode][0]?.[0]||'';
 }
 form.mode.onchange=()=>{captureTimes();chooseMode(form.mode.value)};
 function labelEditingDay(){
  const changed=editingDay!==tokyoDateKey();
  const [,month,day]=editingDay.split('-');
  const date=Number(month)+'月'+Number(day)+'日';
  form.mode.querySelector('[value="special"]').textContent=changed?date+'のみ':'今日のみ';
  $('date-rollover').textContent=changed?
   '日付が変わりました。「今日のみ」の設定は'+date+'分として保存されます。今日の分は、保存後に設定を開き直してください。':'';
 }
 function openSettings(){
  for(const k of ['start','cutoff','history'])form.elements[k].value=prefs[k];
  for(const k of ['highlight','motion'])form.elements[k].checked=prefs[k];
  editingDay=tokyoDateKey();
  labelEditingDay();
  drafts={normal:prefs.normal,special:read(dateSchedule(editingDay),[])};
  bulkDrafts={};
  loadCalendar();chooseMode(drafts.special.length?'special':'normal');dialog.showModal();
 }
 $('gear').onclick=openSettings;
 const prompt=document.createElement('button');
 prompt.type='button';prompt.id='time-prompt';prompt.hidden=true;
 prompt.textContent='授業時刻を設定';
 prompt.setAttribute('aria-haspopup','dialog');
 $('lessons').before(prompt);
 const promptKey=store+':time-prompt';
 let prompted=read(promptKey,false),promptDay;
 function updatePrompt(day,kind,today){
  const eligible=prefs.highlight&&kind==='classes'&&day.key>=today&&
   day.lessons.some(l=>l.subject?.trim())&&!hasTimes(day.key===today?todaysTimes():prefs.normal);
  if(!eligible||day.key!==promptDay)promptDay=null;
  if(eligible&&!prompted){
   prompted=true;promptDay=day.key;save(promptKey,true);
  }
  prompt.hidden=!promptDay;
 }
 prompt.onclick=()=>{
  promptDay=null;prompt.hidden=true;
  openSettings();
  rows.closest('details').open=true;
  bulk.open=true;
  bulk.querySelector('summary').focus();
  dialog.addEventListener('close',()=>$('gear').focus({preventScroll:true}),{once:true});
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
     chooseMode(mode);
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
  save(dateSchedule(editingDay),drafts.special.some(([a])=>a)?drafts.special:null);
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
 let stripWidth=0,leadingDay;
 function updateReturnDay(){
  const button=group.querySelector('[aria-pressed=true]');
  if(!button||!selected||!group.clientWidth){returnDay.hidden=true;return}
  const box=group.getBoundingClientRect(),rect=button.getBoundingClientRect();
  // Preserve the nearest leading date, not a pixel offset from the old layout.
  if(stripWidth===box.width){
   const first=group.firstElementChild;
   const step=first.nextElementSibling?.getBoundingClientRect().left-first.getBoundingClientRect().left;
   leadingDay=step?group.children[Math.round(group.scrollLeft/step)]??first:first;
  }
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
  const width=group.getBoundingClientRect().width;
  if(!width||stripWidth===width)return;
  stripWidth=width;
  if(!selected)return;
  if(leadingDay?.isConnected){
   group.scrollLeft=leadingDay.getBoundingClientRect().left-group.firstElementChild.getBoundingClientRect().left;
   positionMarker(group.querySelector('[aria-pressed=true]'));
   updateReturnDay();
  }else scrollToDay();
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
  $('open-timeline').hidden=kind!=='classes'||!day?.lessons.some(l=>l.subject?.trim());
  updatePrompt(day,kind,today);
  $('candidate').hidden=!candidate;
  $('candidate').onclick=candidate?()=>pick(candidate.key):null;
  $('candidate').textContent=candidate?candidate.date+'の記載を見る →':'';
  const wantsToday=prefs.start==='today'||(prefs.start==='auto'&&now<prefs.cutoff);
  const missingToday=day&&day.key!==today&&wantsToday&&day.key!==manual;
  const showing=day?day.date+'（'+day.weekday+'）を表示中':'';
  const status=missingToday
   ?showing+'。'+(historyLoading?'今日の時間割を確認中です。':'今日の分を取得できません。更新ボタンで再試行できます。')
   :[
    day&&day.key>today&&!['off','event'].includes(kind)?showing:'',
    pending?'次の授業日はまだ確認できません':''
   ].filter(Boolean).join(' · ');
  if($('day-status').textContent!==status)$('day-status').textContent=status;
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
  // Disabling the focused arrow drops keyboard focus to the page.
  const focusedArrow=[prev,next].find(button=>button===document.activeElement);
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
  if(focusedArrow?.disabled)group.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  const saved=day.key<today||!live.some(d=>d.key===day.key);
  $('past-note').textContent=saved?'保存分 · '+timestamp.format(new Date(day.capturedAt))+' 取得':'';
  $('week').textContent=day.week;
  $('selected-date').textContent=day.date+'（'+day.weekday+'曜日）';
  return {...day,kind};
 }
 function highlight(){
  $('lessons').querySelectorAll('.lesson-state').forEach(n=>n.remove());
  $('lessons').querySelectorAll('.current-period').forEach(n=>n.classList.remove('current-period'));
  if(!prefs.highlight||selected?.key!==tokyoDateKey()||currentKind!=='classes')return;
  const {active,next,untimed,upcoming,start}=periodHints(selected,clock(),todaysTimes());
  for(const [i,node] of [...$('lessons').children].entries()){
   if(i+1!==active&&i+1!==next&&i+1!==upcoming)continue;
   const label=document.createElement('small');
   label.className='lesson-state';
   if(i+1===upcoming){
    const [hour,minute]=start.split(':');
    label.classList.add('known-start');
    label.textContent=Number(hour)+'時'+(minute==='00'?'':minute+'分')+'開始';
   }else if(i+1===active)label.textContent='授業中';
   else{
    label.textContent='次の授業';
    if(untimed){
     label.classList.add('untimed');
     const note=document.createElement('span');
     note.textContent='時刻未設定';label.append(note);
    }
   }
   node.classList.toggle('current-period',i+1===active);
   node.append(label);
  }
 }
 let lastDay=tokyoDateKey();
 function tick(){
  if(document.hidden)return;
  if(lastDay!==tokyoDateKey()){
   manual=null;lastDay=tokyoDateKey();focusDay=true;prune();
   // Preserve the open form and focus. Only the timetable behind it moves to the new day.
   if(dialog.open)labelEditingDay();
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
 // After the sheet advances, today's entry may exist only in the history file.
 async function refreshHistory(){
  // A refresh or reconnect can arrive after the main sheet finishes but before history does.
  if(historyLoading){historyQueued=true;return}
  const today=tokyoDateKey();
  const hasToday=visible.some(d=>d.key===today);
  if(historyLoaded&&hasToday)return;
  historyLoading=true;
  if(selected&&!hasToday)render();
  try{
   const response=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(7000)});
   if(!response.ok)throw new Error('History unavailable');
   const days=await response.json();
   if(!Array.isArray(days))throw new Error('Invalid history');
   archive=merge(tokyoDateKey(),archive,days);
   historyLoaded=true;
  }catch{historyLoaded=false}
  finally{historyLoading=false}
  if(historyQueued){
   historyQueued=false;
   // The new history is not yet in visible. Retry once only if it didn't resolve the gap.
   const current=tokyoDateKey();
   if(!historyLoaded||!archive.some(d=>d.key===current))return refreshHistory();
  }
  render();
 }
 function timelineDay(){
  if(!selected||currentKind!=='classes')return null;
  return {day:{...selected,kind:currentKind},slots:read(store+':slots:'+selected.key,null)??prefs.normal};
 }
 return {show,highlight,timelineDay,refreshHistory};
}
