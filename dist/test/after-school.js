import {parseDays} from './timetable-dates.js?v=3';
import {clock,lessonSteps} from './timeline.js?v=36';

const others=['2-1','2-5','1-1','1-5','3-1'];
const name=id=>id.replace('-','年')+'組';

// Only the matching date may be compared. An updated but empty column also
// supersedes older entries; don't revive a removed lesson from history.
export function classDay(key,snapshot,history=[]){
 const candidates=Array.isArray(history)?history.filter(d=>d?.key===key):[];
 if(Array.isArray(snapshot?.sheets?.時間割)){
  const day=parseDays(snapshot.sheets.時間割,{referenceDate:snapshot.capturedAt}).find(d=>d.key===key);
  if(day)candidates.push({...day,capturedAt:snapshot.capturedAt});
 }
 return candidates.filter(d=>Array.isArray(d.lessons)&&Number.isFinite(Date.parse(d.capturedAt)))
  .sort((a,b)=>Date.parse(a.capturedAt)-Date.parse(b.capturedAt)).at(-1);
}

export function schoolEnd(day,slots){
 if(!day||day.kind==='off'||day.kind==='event')return null;
 const {steps,timed}=lessonSteps(day,slots);
 if(!steps.length)return null;
 const confirmed=day.kind==='classes';
 // A holiday name can be split across cells, e.g. 元 / 日. With no
 // confirmation, don't turn these fragments into a count of lessons.
 if(!confirmed&&steps.every(l=>l.subject.normalize('NFKC').replace(/\d+(?:組|年生)/g,'').trim().length<2))return null;
 const last=steps.at(-1);
 return {period:last.period,confirmed,end:confirmed&&timed?last.end:null};
}

export function sharedEnd(a,b){
 return Number.isInteger(a?.end)&&Number.isInteger(b?.end)?Math.max(a.end,b.end):null;
}

function classSettings(id,key){
 // The class app stores its own normal and date-specific timetable locally.
 // Never substitute the times of 2-3 for a class with no settings.
 const store='book:'+new URL('../data/history-'+id+'.json',document.baseURI).pathname;
 try{
  const prefs=JSON.parse(localStorage.getItem(store+':prefs'));
  const special=JSON.parse(localStorage.getItem(store+':slots:'+key));
  return {slots:special??prefs?.normal,kind:prefs?.calendar?.[key]};
 }catch{return {}}
}

async function loadDay(id,key,signal){
 const read=async file=>{
  const response=await fetch('../data/'+file+'.json',{cache:'no-store',signal});
  if(!response.ok)throw Error();
  return response.json();
 };
 let snapshot;
 try{snapshot=await read(id)}catch{if(signal.aborted)throw Error()}
 const day=classDay(key,snapshot);
 if(day)return day;
 const history=await read('history-'+id);
 const archived=classDay(key,null,history);
 if(!archived&&!snapshot)throw Error();
 return archived;
}

function renderComparison(result,left,right,id){
 const end=sharedEnd(left,right);
 const labels=[name('2-3'),name(id)];
 result.innerHTML=`<div class="after-pair"></div>
 <svg aria-hidden="true" viewBox="0 0 200 55" preserveAspectRatio="none">
   <path/><path/><path/><path/>
 </svg><div class="after-result"><strong></strong><small></small></div>`;
 const graphic=result.querySelector('svg');
 const extent=Math.max(left.period,right.period);
 for(const [i,entry] of [left,right].entries()){
  const line=document.createElement('div');
  const label=document.createElement('span'),count=document.createElement('strong'),hint=document.createElement('small');
  label.textContent=labels[i];
  count.textContent=entry.period+'限まで'+(entry.confirmed?'':'記載');
  hint.textContent=!entry.confirmed?'授業日未確認':entry.end===null?'終了時刻未確認':clock(entry.end)+' 終了';
  line.append(label,count,hint);result.querySelector('.after-pair').append(line);
  const x=i===0?50:150;
  const y=end===null?30*entry.period/extent:30-Math.min(23,(end-entry.end)/3);
  const path=graphic.children[i],dot=graphic.children[i+2];
  path.setAttribute('d','M'+x+' 0 V'+y+(end===null?'':' C'+x+' 47 100 35 100 55'));
  dot.setAttribute('d','M'+x+' '+y+'h.01');
 }
 result.querySelector('.after-result strong').textContent=end===null?'終了時刻は比較できません':'両クラスの授業終了　'+clock(end);
 result.querySelector('.after-result small').textContent=end===null?'授業日と時刻を両方のクラスで確認できた場合に表示します。':
  'この端末に登録した時刻で比較しています。部活などを含む下校時刻は分かりません。';
}

export function openAfterSchool({day,slots,fresh}){
 const left=schoolEnd(day,slots);
 const dialog=document.createElement('dialog');
 dialog.className='experiment-dialog after-school-dialog';
 dialog.setAttribute('aria-labelledby','after-title');
 dialog.innerHTML=`<header><h2 id="after-title">放課後を比べる</h2><button type="button" aria-label="閉じる">×</button></header>
 <div class="after-school-body">
  <p class="after-date"></p>
  <label>比べるクラス<select></select></label>
  <label class="after-confirm" hidden><input type="checkbox"><span></span></label>
  <div class="after-info" role="status"></div>
  <div class="after-data"><small></small><button type="button" hidden>再取得</button></div>
 </div>`;
 const get=s=>dialog.querySelector(s);
 const select=get('select'),result=get('.after-info'),source=get('.after-data small'),retry=get('.after-data button');
 const confirm=get('.after-confirm input');
 get('.after-date').textContent=day.date+'（'+day.weekday+'） · 2年3組'+(fresh===false?' · 保存分':'');
 for(const id of others)select.add(new Option(name(id),id));
 let request;
 async function compare(){
  request?.abort();
  const id=select.value;
  const controller=request=new AbortController();
  const timer=setTimeout(()=>controller.abort(),8000);
  retry.hidden=true;
  confirm.checked=false;
  confirm.parentElement.hidden=true;
  confirm.onchange=null;
  result.textContent=name(id)+'の時間割を確認中…';
  source.textContent='';
  try{
   const other=await loadDay(id,day.key,controller.signal);
   if(controller!==request||!dialog.open)return;
   const settings=classSettings(id,day.key);
   const right=other&&schoolEnd({...other,kind:other.kind??settings.kind},settings.slots);
   if(!right){
    result.textContent=name(id)+'はこの日の授業を確認できません。別のクラスを選んでください。';
    retry.hidden=false;
    return;
   }
   renderComparison(result,left,right,id);
   // Public class pages have saved times, but not a per-day calendar.
   // A confirmation applies to this one comparison only. A known holiday
   // or event has already returned above and cannot be overridden.
   if(!right.confirmed&&left.end!==null&&lessonSteps(other,settings.slots).timed){
    confirm.parentElement.hidden=false;
    get('.after-confirm span').textContent=name(id)+'もこの日は授業日と確認済み';
    confirm.onchange=()=>renderComparison(result,left,confirm.checked?
     schoolEnd({...other,kind:'classes'},settings.slots):right,id);
   }
   const when=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
   source.textContent=name(id)+'の保存分 · '+when.format(new Date(other.capturedAt))+' 取得';
  }catch{
   if(controller!==request||!dialog.open)return;
   result.textContent='時間割を取得できませんでした。接続を確認して再取得してください。';
   retry.hidden=false;
  }finally{clearTimeout(timer)}
 }
 get('header button').onclick=()=>dialog.close();
 dialog.onclose=()=>{request?.abort();dialog.remove()};
 select.onchange=retry.onclick=compare;
 document.body.append(dialog);dialog.showModal();
 if(left)compare();
 else{
  select.parentElement.hidden=true;
  result.textContent='2年3組の授業を確認できる日を選んでください。';
 }
}
