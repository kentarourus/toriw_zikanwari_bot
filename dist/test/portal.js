import {scheduleStore} from './policy.js';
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
export function decorateDay(day){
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
  let row=list.children[lesson.period-1];
  if(row?.querySelector('.period'))row.dataset.period=lesson.period;
  if(!change||change.now!==lesson.subject)continue;
  if(!row?.querySelector('.period')){
   list.querySelector('.empty')?.remove();
   row=document.createElement('li');
   const period=document.createElement('span');
   period.className='period';period.textContent=lesson.period+'限';
   const detail=document.createElement('div');detail.className='lesson-detail';
   detail.textContent='未登録';
   row.append(period,detail);list.append(row);
  }
  const panel=document.createElement('details');
  panel.className='revision';
  const tag=document.createElement('summary');
  tag.textContent='変更';
  const prior=document.createElement('span');
  prior.textContent='変更前　'+(change.was||'未登録');
  panel.append(tag,prior);row.querySelector('.lesson-detail').append(panel);
  if(change.fresh){
   row.classList.add('revised');
   const subject=row.querySelector('.subject');
   if(subject&&change.was){
    const ghost=document.createElement('span');
    ghost.className='old-subject';ghost.setAttribute('aria-hidden','true');
    ghost.textContent=change.was;
    subject.before(ghost);
    setTimeout(()=>ghost.remove(),360);
   }
   change.fresh=false;
  }
 }
 showTime(list);
}
