import {decorateDay,compareLessons} from './portal.js?v=24';
import {setup} from '../assets/js/schedule-ui.js';
import {mark} from './usage.js';
import {parseDays} from './timetable-dates.js?v=3';
export {parseDays} from './timetable-dates.js?v=3';
import {noticeItems} from './notices.js';
import {labelsFor,applyColor,applyChangeColor} from './colors.js';
const page=typeof document==='undefined'?{}:document.body.dataset;
const SHEET_ID=page.sheetId??'1H4x9oAtptNot0MAiy-uahZb0Cp6czbAjat3g28bqP98';
const SNAPSHOT=page.snapshot??'data/2-3.json';
const $=id=>document.getElementById(id);
let data=null,loading=false;
let lastAttempt=0;
const cacheKey='timetable:'+SHEET_ID;
const timestamp=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',dateStyle:'short',timeStyle:'short'});
const cell=(rows,r,c)=>String(rows[r]?.[c]??'').trim();
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}

const book=typeof document==='undefined'?null:setup(()=>{if(data)render()},mark);
let noticeVersion;
function render(){
// The day strip replaces its buttons on selection and background refresh.
const days=$('days');
const focusedDay=days.contains(document.activeElement)?document.activeElement.getAttribute('aria-label'):null;
const chosen=book.show(data);if(!chosen)return;
if(focusedDay){
 const sameDay=[...days.children].find(button=>button.getAttribute('aria-label')===focusedDay);
 (sameDay??days.querySelector('[aria-pressed=true]'))?.focus({preventScroll:true});
}
const count=chosen.lessons.filter(l=>l.subject).length;$('count').textContent=count?`${count}コマ`:'';$('lessons').replaceChildren();
if(!count)$('lessons').append(el('li',/[土日]/.test(chosen.weekday)?'この日の授業はありません。':'この日の授業はシートに登録されていません。','empty'));
else{const last=chosen.lessons.findLastIndex(l=>l.subject);const legend=chosen.legend;for(const l of chosen.lessons.slice(0,last+1)){const item=el('li',undefined,l.subject?'':'blank');const style=l.style;const [name,...notes]=l.subject.split(/\r?\n/);
const subject=el('span',name||'未登録','subject');
if(notes.length)subject.append(el('small',notes.join('\n')));applyChangeColor(subject,style,legend);const details=el('div',undefined,'lesson-detail');details.append(subject);for(const entry of labelsFor(style,legend)){const label=el('span',entry.label,'change-label');applyColor(label,entry);details.append(label);}item.append(el('span',`${l.period}限`,'period'),details);$('lessons').append(item);}}

book.highlight();
decorateDay(chosen);
const notices=data.sheets['連絡']??[];
const plan=$('plan');
const stamp=cell(notices,0,1).match(/(\d{4})年(\d+)月(\d+)日/);
plan.hidden=!stamp || stamp[1]+'-'+stamp[2].padStart(2,'0')+'-'+stamp[3].padStart(2,'0')!==chosen.key || !cell(notices,3,2);
plan.querySelector('span').textContent=cell(notices,3,2);
const version=JSON.stringify([notices,data.links?.['連絡']]);
if(version===noticeVersion)return;
noticeVersion=version;
renderNotices(notices);
renderRelatedLinks();}
function renderRelatedLinks(){const rows=data.sheets['連絡']??[],links=data.links?.['連絡']??{};const entries=[
 ['source-link',page.sheetUrl,'元のスプレッドシート'],
 ['lesson-change-link',links.D2,cell(rows,1,3)||'授業時間変更'],
 ['health-link',links.G2,cell(rows,1,6)||'健康観察フォーム'],
 ['feedback-link',links.B15,'電子版意見箱']
];let visible=0;for(const [id,href,label] of entries){const link=$(id);link.hidden=!href;if(href){link.href=href;link.target='_blank';link.rel='noopener';link.firstElementChild.textContent=label;visible++;}}$('related-links').hidden=!visible;}
function renderNotices(rows){$('notice-date').textContent=cell(rows,0,1)?`${cell(rows,0,1)} の連絡`: '連絡の日付は未記入';const root=$('notice-content');
const previous=new Map([...root.querySelectorAll('details')].map(d=>[d.querySelector('summary').textContent,d.open]));
root.replaceChildren();
const add=(title,texts)=>{const entries=texts.map(v=>String(v??'').trim()).filter(Boolean);const block=el('section',undefined,'notice-block');block.append(el('h3',title));if(entries.length){if(title==='本日の予定'){for(const t of entries)block.append(el('p',t));}else{const list=el('ul',undefined,'notice-items');for(const text of entries.flatMap(noticeItems)){const item=el('li');item.append(el('p',text));list.append(item);}block.append(list);}}else{const empty=el('p',' ','notice-empty');empty.setAttribute('aria-label','現在、連絡はありません');block.append(empty);}
if(title!=='本日の予定'&&entries.length){
 const details=el('details');
 const section=title==='クラスの連絡'?'class':title==='学校からのお知らせ'?'school':'grade';
 const stateKey='toriw-notice-v1:'+SHEET_ID+':'+section;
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
if(sourceStatus==='#REF!'&&!rows.slice(1).some(row=>row.some(value=>String(value??'').trim()))){
 $('notice-date').textContent='';
 root.append(el('p','元のシートで参照エラー（#REF!）が発生しているため、連絡を表示できません。','notice-status'));
 const source=el('a','元のスプレッドシートを開く ↗');
 source.href=page.sheetUrl;
 source.target='_blank';
 source.rel='noopener';
 root.append(source);
 return;
}
if(sourceStatus&&!/^\d+$/.test(sourceStatus))root.append(el('p',sourceStatus,'notice-status'));
add('本日の予定',[cell(rows,3,2)]);
add('クラスの連絡',rows.slice(3).map(r=>String(r[11]??'').trim()).filter(v=>v&&!/^[\s・提出物入力行事等]+$/.test(v)));
const grade=rows.slice(3).map(r=>String(r[5]??'').trim()).find(v=>/^\d+年生$/.test(v));
add(grade?`${grade}の連絡`:'学年の連絡',rows.slice(3).map(r=>String(r[6]??'').trim()));
add('学校からのお知らせ',rows.slice(4).map(r=>r[2]?[r[2],r[3]?`（${r[3]}）`:''].join(''):''));
}
function validSnapshot(candidate) {
 return Number.isFinite(Date.parse(candidate?.capturedAt)) &&
   Array.isArray(candidate?.sheets?.['連絡']) &&
   parseDays(candidate?.sheets?.['時間割'] ?? [],{referenceDate:candidate.capturedAt}).length > 0;
}

async function fetchSavedSnapshot(early) {
 try {
  const response=await (early??fetch(SNAPSHOT,{cache:'no-store',signal:AbortSignal.timeout(5000)}));
  if(response.ok)return await response.json();
 }catch{}
 return null;
}

export function newestValidSnapshot(candidates) {
 return candidates.filter(validSnapshot)
   .sort((a,b)=>Date.parse(b.capturedAt)-Date.parse(a.capturedAt))[0] ?? null;
}

let refreshAgain=false;
function showOffline(){
 const sync=$('sync');
 sync.classList.remove('ready');
 sync.classList.add('error');
 sync.textContent=data
  ? 'オフライン · '+timestamp.format(new Date(data.capturedAt))+' 取得分'
  : 'オフライン · 保存データがありません。接続後に自動更新します。';
}
async function refresh() {
 if(loading)return;
 loading=true;
 const started=performance.now();
 lastAttempt=Date.now();
 const sync=$('sync');
 // Start the server snapshot and live request together on first load.
 const early=window.timetableStart;
 delete window.timetableStart;
 const backup=data?null:fetchSavedSnapshot(early?.saved);
 let awaitingLive=true;
 function preview(snapshot,maxAge){
  if(!awaitingLive||!validSnapshot(snapshot))return;
  if(data&&Date.parse(data.capturedAt)>=Date.parse(snapshot.capturedAt))return;
  const age=Date.now()-Date.parse(snapshot.capturedAt);
  if(age<0||age>maxAge||Math.floor((Date.now()+32400000)/86400000)!==Math.floor((Date.parse(snapshot.capturedAt)+32400000)/86400000))return;
  data=snapshot;render();
  sync.textContent=timestamp.format(new Date(snapshot.capturedAt)).split(' ').at(-1)+' 保存分 · 確認中';
 }
 if(backup){
  backup.then(snapshot=>preview(snapshot,3600000));
  try{preview(JSON.parse(localStorage.getItem(cacheKey)),300000)}catch{}
 }
 // Keep the button focusable during refresh. The loading guard blocks duplicate requests.
 $('refresh').setAttribute('aria-disabled','true');
 sync.classList.remove('error','ready');
 sync.removeAttribute('title');
 sync.textContent=data?`${timestamp.format(new Date(data.capturedAt))} 取得の内容 · 最新情報を確認中…`:'更新中…';
 try {
  if(navigator.onLine===false)throw new Error('offline');
  const [module,response]=await Promise.all([
   import('./workbook.js?v=15'),
   early?.live??fetch(`https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=xlsx&_=${lastAttempt}`,{
    signal:AbortSignal.timeout(12000),credentials:'omit',cache:'no-store'
   })
  ]);
  if(!response?.ok)throw new Error('sheet unavailable');
  const next=module.readWorkbook(await response.arrayBuffer());
  if(!validSnapshot(next))throw new Error('invalid timetable');
  awaitingLive=false;
  // Compare only successful updates against a previous copy of the same day.
  let prior=data;
  try{prior=newestValidSnapshot([prior,JSON.parse(localStorage.getItem(cacheKey))])}catch{}
  if(prior)compareLessons(prior,next);
  data=next;
  try{localStorage.setItem(cacheKey,JSON.stringify(next));}catch{}
  render();
  const elapsed=performance.now()-started;
  mark(elapsed<2000?'fast':elapsed<5000?'medium':'slow');
  sync.classList.add('ready');
  sync.textContent=timestamp.format(new Date(next.capturedAt)).split(' ').at(-1)+' 更新';
 }catch{
  awaitingLive=false;
  let local=null;
  try{local=JSON.parse(localStorage.getItem(cacheKey));}catch{}
  data=newestValidSnapshot([data,local,await (backup??fetchSavedSnapshot())]);
  mark(data?'fallback':'error');
  if(data)render();
  sync.classList.add('error');
  sync.textContent=data
   ? `最新データを確認できません。${timestamp.format(new Date(data.capturedAt))} の保存内容です。元のシートをご確認ください。`
   : '時間割を読み込めませんでした。「更新」で再試行するか、元のシートをご確認ください。';
 }finally{
  if(!navigator.onLine)showOffline();
  loading=false;
  $('refresh').removeAttribute('aria-disabled');
  if(refreshAgain){refreshAgain=false;refresh()}
 }
}

if(typeof document!=='undefined'){
 $('refresh').onclick=refresh;
 $('source-link').href=page.sheetUrl;
 const refreshWhenVisible=()=>{
  if(!document.hidden&&Date.now()-lastAttempt>=60000)refresh();
 };
 document.addEventListener('visibilitychange',refreshWhenVisible);
 window.addEventListener('pageshow',event=>{if(event.persisted)refresh();});
 const forceRefresh=()=>{if(loading)refreshAgain=true;else refresh()};
 window.addEventListener('offline',()=>{
  if(data||!loading)showOffline();
 });
 window.addEventListener('online',forceRefresh);
 document.addEventListener('daychange',forceRefresh);
 window.setInterval(refreshWhenVisible,5*60000);
 refresh();
}
