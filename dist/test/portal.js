import {scheduleStore} from './policy.js?v=35';
import {parseDays,tokyoDateKey} from './timetable-dates.js?v=3';

const edits=new Map();
const daysOf=data=>parseDays(data.sheets['時間割'],{referenceDate:data.capturedAt});
const id=(key,period)=>key+'/'+period;

// Keep changes only for this visit. A missing day is not a cancellation.
export function compareLessons(before,after){
 if(Date.parse(before.capturedAt)>Date.parse(after.capturedAt))return;
 const previous=new Map(daysOf(before).map(day=>[day.key,day]));
 const current=daysOf(after);
 for(const key of edits.keys())if(!current.some(day=>key.startsWith(day.key+'/')))edits.delete(key);
 for(const day of current){
  const old=previous.get(day.key);
  if(!old)continue;
  for(const lesson of day.lessons){
   const was=old.lessons.find(l=>l.period===lesson.period)?.subject;
   if(was===undefined||was===lesson.subject)continue;
   const prior=edits.get(id(day.key,lesson.period));
   if(prior?.was===was&&prior.now===lesson.subject)continue;
   edits.set(id(day.key,lesson.period),{was,now:lesson.subject,fresh:true});
  }
 }
}
const minutes=clock=>Number(clock.slice(0,2))*60+Number(clock.slice(3));
const read=key=>{try{return JSON.parse(localStorage.getItem(key))}catch{return null}};
let observed=false,selectedKey,activeKey;
function showTime(list){
 const today=tokyoDateKey();
 const store=scheduleStore();
 const prefs=read(store+':prefs');
 const slots=read(store+':slots:'+today)??prefs?.normal;
 const now=(Date.now()/60000+540)%1440;
 let active=null;
 for(const row of list.querySelectorAll('li[data-period]')){
  const slot=selectedKey===today&&prefs?.highlight!==false&&slots?.[Number(row.dataset.period)-1];
  const [start,end]=slot||[];
  const timed=start&&end&&start<end;
  row.classList.toggle('ended',Boolean(timed&&now>=minutes(end)));
  const badge=row.querySelector('.lesson-state');
  if(!timed||!row.classList.contains('current-period')||!badge){
   row.style.removeProperty('--progress');continue;
  }
  active=id(today,row.dataset.period);
  const remaining=minutes(end)-now;
  const fraction=Math.max(0,Math.min(1,1-remaining/(minutes(end)-minutes(start))));
  row.style.setProperty('--progress',fraction);
  const text='授業中 · 残り'+Math.max(0,Math.ceil(remaining))+'分';
  if(badge.textContent!==text)badge.textContent=text;
  if(active!==activeKey){
   row.classList.add('just-started');
   setTimeout(()=>row.classList.remove('just-started'),500);
  }
 }
 activeKey=active;
}
export function transitionDay(day){
 const list=document.getElementById('lessons');
 if(list.dataset.day!==day.key){
  list.classList.remove('forward','backward','first-day');
  void list.offsetWidth;
  list.classList.add(!list.dataset.day?'first-day':list.dataset.day<day.key?'forward':'backward');
  list.dataset.day=day.key;
 }
}
// Keep a disclosure tied to this exact edit. A new edit gets a new object.
const revisions=new WeakMap();
export function rememberRevisions(){
 let focused;
 for(const panel of document.querySelectorAll('#lessons .revision')){
  const change=revisions.get(panel);
  if(!change)continue;
  change.open=panel.open;
  if(panel.contains(document.activeElement))focused=change;
 }
 return focused;
}
const room=/^(?:第?[0-9０-９一二三四五六七八九]*教室|講堂|図書室|体育館|[^\s、。]{1,12}(?:教室|実習室|実験室|教場))$/u;
export function describeChange(was,now){
 const [before,...notes]=was.split(/\r?\n/);
 const [after,...next]=now.split(/\r?\n/);
 const previousRoom=notes.length===1&&room.test(notes[0]);
 const newRoom=next.length===1&&room.test(next[0]);
 if(before!==after){
  return {label:!before?'教科を追加':!after?'記載を削除':before+'から変更',
   prior:was||'未登録',current:(now||'未登録')+(after&&previousRoom&&!next.length?'（教室の記載なし）':'')};
 }
 return {label:previousRoom&&newRoom?'教室変更':'注記変更',prior:notes.join('\n')||'記載なし',current:next.join('\n')||'記載なし'};
}
function changeLine(label,content){
 const line=document.createElement('div');
 const key=document.createElement('span');
 key.textContent=label;
 line.append(key,content);
 return line;
}
export function decorateDay(day,focusedRevision){
 const list=document.getElementById('lessons');
 if(!observed){
  // The shared scheduler replaces state badges at the minute boundary and on resume.
  new MutationObserver(records=>{
   if(records.some(r=>r.target===list||r.target.tagName==='LI'))showTime(list);
  }).observe(list,{childList:true,subtree:true});
  observed=true;
 }
 selectedKey=day.kind==='classes'?day.key:null;
 for(const lesson of day.lessons){
  const change=edits.get(id(day.key,lesson.period));
  if(!change||change.now!==lesson.subject)continue;
  let target=list.querySelector('li[data-period="'+lesson.period+'"]');
  if(!target){
   list.querySelector('.empty')?.remove();
   target=document.createElement('li');
   target.dataset.period=lesson.period;
   const period=document.createElement('span');
   period.className='period';period.textContent=lesson.period+'限';
   const detail=document.createElement('div');detail.className='lesson-detail';
   detail.textContent='未登録';
   target.append(period,detail);list.append(target);
  }
  const panel=document.createElement('details');
  panel.className='revision';
  const tag=document.createElement('summary');
  const delta=describeChange(change.was,change.now);
  tag.textContent=delta.label;
  const content=document.createElement('div');
  content.className='revision-body';
  content.append(changeLine('変更前',delta.prior),changeLine('変更後',delta.current));
  const labels=target.querySelectorAll('.change-label');
  if(labels.length){
   const marks=document.createElement('div');
   marks.append(...labels);
   content.append(changeLine('シートの印',marks));
  }
  panel.append(tag,content);
  panel.open=Boolean(change.open);
  revisions.set(panel,change);
  target.append(panel);
  if(focusedRevision===change)tag.focus({preventScroll:true});
  if(change.fresh){
   target.classList.add('revised');
   change.fresh=false;
  }
 }
 showTime(list);
}
