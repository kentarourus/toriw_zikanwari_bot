import {decorateDay,compareLessons,transitionDay,rememberRevisions} from './portal.js?v=35';
import {setup} from './schedule-ui.js?v=36';
import {kinds,noticeDay,scheduleOK,noticesOK,newest} from './policy.js?v=35';
import {mark} from './usage.js';
import {parseDays} from './timetable-dates.js?v=3';
export {parseDays} from './timetable-dates.js?v=3';
import {noticeItems} from './notices.js';
import {labelsFor,applyColor} from './colors.js';
const page=typeof document==='undefined'?{}:document.body.dataset;
const SHEET_ID=page.sheetId??'1H4x9oAtptNot0MAiy-uahZb0Cp6czbAjat3g28bqP98';
const SNAPSHOT=page.snapshot??'data/2-3.json';
const $=id=>document.getElementById(id);
let data=null,loading=false;
let lastAttempt=0;
let noticesData=null,refError=false,checked=false;
const timestamp=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',dateStyle:'short',timeStyle:'short'});
const cell=(rows,r,c)=>String(rows[r]?.[c]??'').trim();
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}

const book=typeof document==='undefined'?null:setup(()=>{if(checked||data||noticesData)render()},mark);
let tools,openDay,fresh=false;
function syncTools(){
 if(tools)tools.update({...book.schedule(),day:openDay??null,fresh:fresh&&navigator.onLine!==false});
}
// Optional tools load independently, so the first timetable never waits on them.
if(book)import('./experiments.js?v=36').then(({createExperiments})=>{
 tools=createExperiments();
 syncTools();
}).catch(()=>{
 const trigger=$('tools');
 trigger.hidden=false;
 trigger.textContent='ツールを再読込';
 trigger.onclick=()=>location.reload();
});
let noticeVersion;
function render(){
 try{renderSchedule()}finally{syncTools()}
}
function renderSchedule(){
// A rolling date range can remove the focused day during a refresh.
const days=$('days');
const focusedDay=days.contains(document.activeElement)?document.activeElement.getAttribute('aria-label'):null;
const focusedRevision=rememberRevisions();
const chosen=book.show(data);
openDay=chosen;
updateNotices(chosen);
if(!chosen)return;
if(focusedDay){
 const sameDay=[...days.children].find(button=>button.getAttribute('aria-label')===focusedDay);
 (sameDay??days.querySelector('[aria-pressed=true]'))?.focus({preventScroll:true});
}
const entries=chosen.lessons.filter(l=>l.subject);
const label={classes:entries.length?entries.length+'コマ':'',event:'行事',off:'休業',unknown:entries.length?'授業日未確認':''};
$('count').textContent=label[chosen.kind];
$('count').hidden=['off','event'].includes(chosen.kind);
$('lessons').replaceChildren();
transitionDay(chosen);
if(chosen.kind==='off'||chosen.kind==='event'){
 const summary=el('li',undefined,'day-summary');
 if(!$('plan').classList.contains('vacation')){
  summary.append(el('strong',chosen.kind==='off'?'休業日':'行事日'),chosen.date+'（'+chosen.weekday+'）');
 }
 const original=entries.map(l=>l.subject).join('\n');
 if(original){
  const details=el('details');
  details.append(el('summary','シートの記載'),el('p',original,'schedule-entry'));
  summary.append(details);
 }
 if(summary.hasChildNodes())$('lessons').append(summary);
 return;
}
if(!entries.length)$('lessons').append(el('li','この日の授業はシートに登録されていません。','empty'));
else{
 const last=chosen.lessons.findLastIndex(l=>l.subject);
 for(const lesson of chosen.lessons.slice(0,last+1)){
  const row=el('li',undefined,lesson.subject?'':'blank');
  row.dataset.period=lesson.period;
  const [name,...notes]=lesson.subject.split(/\r?\n/);
  const subject=el('span',name||'未登録','subject');
  if(notes.length)subject.append(el('small',notes.join('\n')));
  const details=el('div',undefined,'lesson-detail');
  details.append(subject);
  for(const entry of labelsFor(lesson.style,chosen.legend)){
   const label=el('span',entry.label,'change-label');
   applyColor(label,entry);
   details.append(label);
  }
  row.append(el('span',lesson.period+'限','period'),details);
  $('lessons').append(row);
 }
}

book.highlight();
decorateDay(chosen,focusedRevision);
}
// Only a continuous run of confirmed days off may inherit the notice's end date.
export function vacationPeriod(day,text){
 const m=text.normalize('NFKC').match(/^(春季|夏季|冬季|冬期|夏期)休業\s*\(?\s*[~〜]\s*(\d{1,2})[\/月](\d{1,2})日?\s*\)?$/);
 if(!day||!m)return null;
 const month=Number(m[2]),date=Number(m[3]);
 const year=Number(day.key.slice(0,4))+(month<Number(day.key.slice(5,7))?1:0);
 const end=year+'-'+String(month).padStart(2,'0')+'-'+String(date).padStart(2,'0');
 if(!noticeDay(year+'年'+month+'月'+date+'日')||end<day.key)return null;
 const confirmed=new Set();
 for(let t=Date.parse(end);;t-=86400000){
  const key=new Date(t).toISOString().slice(0,10);
  if(kinds[key]!=='off')break;
  confirmed.add(key);
 }
 return {name:m[1]+'休業',until:month+'月'+date+'日まで',includes:key=>confirmed.has(day.key)&&confirmed.has(key)};
}
function updateNotices(chosen){
 const rows=noticesData?.sheets?.['連絡']??[];
 const day=noticeDay(cell(rows,0,1));
 const plan=$('plan'),text=cell(rows,3,2);
 const vacation=vacationPeriod(day,text);
 const inBreak=chosen?.kind==='off'&&vacation?.includes(chosen.key);
 plan.hidden=!inBreak&&(!day||day.key!==chosen?.key||!text);
 plan.classList.toggle('vacation',Boolean(inBreak));
 const title=plan.querySelector('span');
 title.textContent=plan.hidden?'':text;
 if(inBreak){
  title.replaceChildren(el('small',chosen.date+'（'+chosen.weekday+'）　休業日'),
   el('strong',vacation.name+'　'+vacation.until));
 }
 const mismatch=day&&chosen&&day.key!==chosen.key;
 $('notice-context').textContent=mismatch?'選択中の'+chosen.date+'とは別の日の連絡です。':'';
 const links=noticesData?.links?.['連絡']??{};
 const version=JSON.stringify([rows,links,refError,checked]);
 if(version===noticeVersion)return;
 noticeVersion=version;
 renderRelatedLinks(rows,links);
 if(!noticesData){
  $('notice-date').textContent='';
  $('notice-content').textContent=!checked?'連絡を確認中…':refError?'元のシートの参照エラー（#REF!）で連絡を表示できません。':'連絡を取得できませんでした。更新するか、元のシートをご確認ください。';
  return;
 }
 renderNotices(rows,day,vacation);
}
function renderRelatedLinks(rows,links){
 const entries=[
  ['lesson-change-link',links.D2,cell(rows,1,3)||'授業時間変更'],
  ['health-link',links.G2,cell(rows,1,6)||'健康観察フォーム'],
  ['feedback-link',links.B15,'電子版意見箱']
 ];
 for(const [id,href,label] of entries){
  const link=$(id);
  link.hidden=true;
  link.removeAttribute('href');
  try{if(!['http:','https:'].includes(new URL(href).protocol))continue}catch{continue}
  link.href=href;link.target='_blank';link.rel='noopener';link.firstElementChild.textContent=label;
  link.hidden=false;
 }
}
function renderNotices(rows,day,vacation){
 $('notice-date').textContent=day?day.label+'の連絡':'連絡日未確認';
 const root=$('notice-content');
const previous=new Map([...root.querySelectorAll('details')].map(d=>[d.querySelector('summary').textContent,d.open]));
root.replaceChildren();
const add=(section,title,texts)=>{const entries=texts.map(v=>String(v??'').trim()).filter(Boolean);const block=el('section',undefined,'notice-block');block.append(el('h3',title));if(entries.length){if(section==='plan'){for(const t of entries)block.append(el('p',t));}else{const list=el('ul',undefined,'notice-items');for(const text of entries.flatMap(noticeItems)){const item=el('li');item.append(el('p',text));list.append(item);}block.append(list);}}else{const empty=el('p',' ','notice-empty');empty.setAttribute('aria-label','現在、連絡はありません');block.append(empty);}
if(section!=='plan'&&entries.length){
 const details=el('details');
 const stateKey='toriw-test-v2:notice:'+SHEET_ID+':'+section;
 let expanded=section==='class';
 try{
  const value=localStorage.getItem(stateKey);
  if(value!==null)expanded=value==='open';
 }catch{}
 details.open=previous.get(title)??expanded;
 let lastOpen=details.open;
 details.addEventListener('toggle',()=>{
  if(!details.isConnected||details.open===lastOpen)return;
  lastOpen=details.open;
  try{localStorage.setItem(stateKey,details.open?'open':'closed')}catch{}
 });
 block.querySelector('h3').remove();
 details.append(el('summary',title),...block.childNodes);
 block.append(details);
}
root.append(block);};
const sourceStatus=cell(rows,0,0);
if(sourceStatus&&!/^\d+$/.test(sourceStatus))root.append(el('p',sourceStatus,'notice-status'));
if(!vacation&&cell(rows,3,2))add('plan',day?day.label+'の予定':'予定（日付未確認）',[cell(rows,3,2)]);
if(vacation){
 add('plan',day.label+'の予定',[vacation.name+'　'+vacation.until]);
 const original=el('details');
 original.append(el('summary','シートの原文'),el('p',cell(rows,3,2)));
 root.lastElementChild.append(original);
}
const start=root.childElementCount;
add('class','クラスの連絡',rows.slice(3).map(r=>String(r[11]??'').trim()).filter(v=>v&&!/^[\s・提出物入力行事等]+$/.test(v)));
const grade=rows.slice(3).map(r=>String(r[5]??'').trim()).find(v=>/^\d+年生$/.test(v));
add('grade',grade?`${grade}の連絡`:'学年の連絡',rows.slice(3).map(r=>String(r[6]??'').trim()));
add('school','学校からのお知らせ',rows.slice(4).map(r=>r[2]?[r[2],r[3]?`（${r[3]}）`:''].join(''):''));
if(root.querySelectorAll('.notice-empty').length===3){
 while(root.childElementCount>start)root.lastElementChild.remove();
 root.append(el('p','クラス・学年・学校からの連絡はありません。','no-notices'));
}
}
const cacheKey='toriw-test-v2:'+SHEET_ID+':';
function readSaved(part){
 try{
  const raw=localStorage.getItem(cacheKey+part);
  if(raw)return JSON.parse(raw);
  // Migrate only valid data from the former shared snapshot, without writing to it.
  const old=JSON.parse(localStorage.getItem('timetable:'+SHEET_ID));
  if(part==='schedule'?scheduleOK(old):noticesOK(old)){
   keep(part,old,part==='schedule'?'時間割':'連絡');
   return old;
  }
 }catch{}
 return null;
}
function keep(part,source,sheet){
 // Store only the validated sheet and its metadata, never the invalid sibling.
 const copy={capturedAt:source.capturedAt};
 for(const field of ['sheets','formats','links'])copy[field]={[sheet]:source[field]?.[sheet]};
 try{localStorage.setItem(cacheKey+part,JSON.stringify(copy))}catch{}
}
async function fetchSavedSnapshot(early){
 try{
  const response=await (early??fetch(SNAPSHOT,{cache:'no-store',signal:AbortSignal.timeout(5000)}));
  if(response?.ok)return await response.json();
 }catch{}
 return null;
}
let refreshAgain=false;
function showOffline(){
 fresh=false;syncTools();
 const sync=$('sync');
 if(data)$('schedule-source').textContent='時間割 · 保存分 '+timestamp.format(new Date(data.capturedAt));
 if(noticesData)$('notice-source').textContent='連絡 · 保存分 '+timestamp.format(new Date(noticesData.capturedAt));
 sync.classList.remove('ready');
 sync.classList.add('error');
 sync.textContent=data||noticesData?'オフライン · 保存分を表示中':'オフライン · 保存データがありません。接続後に自動更新します。';
}
async function refresh(manual=false){
 if(loading)return;
 loading=true;
 if(manual)document.dispatchEvent(new Event('timetable-updating'));
 const started=performance.now();
 lastAttempt=Date.now();
 const sync=$('sync');
 const early=window.timetableStart;
 delete window.timetableStart;
 const backup=!data||!noticesData?fetchSavedSnapshot(early?.saved):null;
 const localSchedule=readSaved('schedule'),localNotices=readSaved('notices');
 let awaitingLive=true;
 function preview(snapshot,maxAge){
  if(!awaitingLive||!snapshot)return;
  const at=Date.parse(snapshot.capturedAt),now=Date.now();
  if(!Number.isFinite(at)||now<at||now-at>maxAge||Math.floor((now+32400000)/86400000)!==Math.floor((at+32400000)/86400000))return;
  if(scheduleOK(snapshot)&&(!data||at>Date.parse(data.capturedAt)))data=snapshot;
  if(noticesOK(snapshot)&&(!noticesData||at>Date.parse(noticesData.capturedAt)))noticesData=snapshot;
  if(data||noticesData){
   render();sync.textContent=manual?'更新中…':'保存分 · 確認中';
   if(data)$('schedule-source').textContent='時間割 · 保存分 '+timestamp.format(new Date(data.capturedAt));
   if(noticesData)$('notice-source').textContent='連絡 · 保存分 '+timestamp.format(new Date(noticesData.capturedAt));
  }
 }
 $('refresh').setAttribute('aria-disabled','true');
 $('refresh').classList.toggle('spinning',manual);
 sync.classList.remove('error','ready');
 sync.textContent='更新中…';
 if(backup){
  backup.then(snapshot=>preview(snapshot,3600000));
  preview(localSchedule,300000);
  preview(localNotices,300000);
 }
 let live=null;
 try{
  if(navigator.onLine!==false){
   const [module,response]=await Promise.all([
    import('./workbook.js?v=33'),
    early?.live??fetch(`https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=xlsx&_=${lastAttempt}`,{
     signal:AbortSignal.timeout(12000),credentials:'omit',cache:'no-store'
    })
   ]);
   if(response?.ok)live=module.readWorkbook(await response.arrayBuffer());
  }
 }catch{} // A failed request still permits local and published snapshots.
 awaitingLive=false;
 try{
  const hasSchedule=scheduleOK(live),hasNotices=noticesOK(live);
  const saved=hasSchedule&&hasNotices?null:await (backup??fetchSavedSnapshot());
  const prior=newest([data,localSchedule,saved],scheduleOK);
  if(hasSchedule&&prior)compareLessons(prior,live);
  data=hasSchedule?live:prior;
  fresh=hasSchedule;
  noticesData=hasNotices?live:newest([noticesData,localNotices,saved],noticesOK);
  if(hasSchedule)keep('schedule',live,'時間割');
  if(hasNotices)keep('notices',live,'連絡');
  refError=!hasNotices&&live?.sheets?.['連絡']?.[0]?.[0]==='#REF!';
  checked=true;
  render();
  const emptyNotice=document.querySelector('#notice-content .no-notices');
  if(emptyNotice)emptyNotice.textContent=hasNotices?'クラス・学年・学校からの連絡はありません。':'最新の連絡を取得できません。更新ボタンで再試行してください。';
  for(const [id,section,fresh] of [['schedule-source',data,hasSchedule],['notice-source',noticesData,hasNotices]]){
   const detail=section?(fresh?'取得 ':'保存分 ')+timestamp.format(new Date(section.capturedAt)):'未取得';
   $(id).textContent=hasSchedule&&hasNotices?'':(id==='schedule-source'?'時間割':'連絡')+' · '+detail;
  }
  if(hasSchedule&&hasNotices){
   const elapsed=performance.now()-started;
   mark(elapsed<2000?'fast':elapsed<5000?'medium':'slow');
   sync.classList.add('ready');
   sync.textContent=timestamp.format(new Date(live.capturedAt)).split(' ').at(-1)+' 更新';
   if(manual&&navigator.onLine)document.dispatchEvent(new Event('timetable-updated'));
  }else{
   mark(data||noticesData?'fallback':'error');
   sync.classList.add('error');
   sync.textContent=!hasSchedule&&!hasNotices?'最新情報を取得できません':(!hasSchedule?'時間割':'連絡')+'の更新に失敗しました';
   sync.textContent+='。更新ボタンで再試行できます。';
  }
 }finally{
  if(navigator.onLine===false)showOffline();
  loading=false;
  $('refresh').removeAttribute('aria-disabled');
  $('refresh').classList.remove('spinning');
  if(refreshAgain){refreshAgain=false;refresh()}
 }
}
if(typeof document!=='undefined'){
 $('refresh').onclick=()=>refresh(true);
 $('source-link').href=page.sheetUrl;
 const refreshWhenVisible=()=>{
  if(!document.hidden&&Date.now()-lastAttempt>=60000)refresh();
 };
 document.addEventListener('visibilitychange',refreshWhenVisible);
 window.addEventListener('pageshow',event=>{if(event.persisted)refresh();});
 const forceRefresh=()=>{if(loading)refreshAgain=true;else refresh()};
 window.addEventListener('offline',()=>{
  if(data||noticesData||!loading)showOffline();
 });
 window.addEventListener('online',forceRefresh);
 document.addEventListener('daychange',forceRefresh);
 window.setInterval(refreshWhenVisible,5*60000);
 refresh();
}
