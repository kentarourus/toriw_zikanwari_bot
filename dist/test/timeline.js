import {paint} from './landscape.js?v=34';

const minutes=text=>typeof text==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(text)
 ?Number(text.slice(0,2))*60+Number(text.slice(-2)):null;
const clock=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');

// A missing or inconsistent slot makes a clock-based rehearsal ambiguous.
// Keep the actual period numbers, including gaps, on the untimed track.
function lessonSteps(day,slots=[]){
 const lessons=(day?.lessons??[]).filter(l=>l?.subject?.trim()&&Number.isInteger(l.period)&&l.period>0&&l.period<=8)
  .sort((a,b)=>a.period-b.period);
 const steps=lessons.map(({period,subject})=>{
  const slot=slots?.[period-1];
  return {period,subject:subject.trim(),start:minutes(slot?.[0]),end:minutes(slot?.[1])};
 });
 const timed=steps.length>0&&steps.every(({start,end},i)=>start!==null&&end!==null&&end>start&&
  (!i||steps[i-1].end<=start));
 return {steps,timed};
}

export function timelineFor(day,slots){
 if(day?.kind!=='classes')return null;
 const {steps,timed}=lessonSteps(day,slots);
 if(!steps.length)return null;
 const stops=steps.map((l,i)=>timed?l.start:i);
 stops.push(timed?steps.at(-1).end:steps.length);
 return {steps,timed,stops};
}

const titleOf=l=>l.period+'限　'+l.subject.replace(/\s*\r?\n\s*/g,' · ');
export function timelineAt({steps,timed,stops},value){
 const i=stops.findLastIndex(n=>n<=value);
 const lesson=steps[i],next=steps[i+1];
 const time=timed?clock(value):'';
 if(!lesson)return {time,title:'放課後',detail:'この日の授業はここまで'};
 if(timed&&value>=lesson.end){
  const noon=lesson.end>=11*60&&lesson.end<=13*60&&next.start>=12*60&&next.start-lesson.end>=30;
  return {time,title:noon?'昼の休み時間':'休み時間',detail:'次は '+clock(next.start)+'　'+titleOf(next)};
 }
 return {time,title:titleOf(lesson),detail:timed?clock(lesson.start)+' 〜 '+clock(lesson.end):
  (next?'次は '+titleOf(next):'最後の授業')};
}

// Only snap a pointer release near a boundary. Minute steps and keyboard
// controls must still reach the middle of every lesson and break.
export function nearBoundary(track,value){
 if(!track.timed)return value;
 const points=track.steps.flatMap(l=>[l.start,l.end]);
 const closest=points.reduce((a,b)=>Math.abs(b-value)<Math.abs(a-value)?b:a);
 return Math.abs(closest-value)<=4?closest:value;
}

// Paint three stills once. Only their blend and the pine's shadow change
// during a drag. The clock, weather preview and user's theme are untouched.
function courtyard(canvas,key){
 const width=348,height=145;
 const season=['winter','spring','summer','autumn'][Math.floor(Number(key.slice(5,7))%12/3)];
 const phases=['dawn','day','dusk'].map(phase=>{
  const layer=document.createElement('canvas');
  const {skyLayer}=paint(layer,{sky:'sun',phase,season},width,height);
  skyLayer.getContext('2d').drawImage(layer,0,0);
  return skyLayer;
 });
 canvas.width=width*2;canvas.height=height*2;
 const c=canvas.getContext('2d');
 return progress=>{
  const half=progress<.5?0:1;
  c.drawImage(phases[half],0,0);
  c.save();
  c.globalAlpha=progress*2-half;
  c.drawImage(phases[half+1],0,0);
  c.restore();
  const x=(12+progress*(width-24))*2;
  const pine=(width-(240-156)*height/116)*2;
  // Rotate in local coordinates so the shadow stays legible even when
  // the thumb is far from the tree and the angle is nearly horizontal.
  c.save();c.translate(pine,248);
  c.rotate(Math.atan2(42,x-pine));c.scale(Math.hypot(42,x-pine)/100,1);
  c.fillStyle='#182e3c80';
  c.beginPath();c.moveTo(0,-2);c.lineTo(44,-3);c.lineTo(56,-6);
  c.lineTo(68,-4);c.lineTo(81,-8);c.lineTo(100,0);
  c.lineTo(72,5);c.lineTo(52,3);c.lineTo(0,2);c.fill();
  c.restore();
 };
}

// Only a complete list of unambiguous year → venue pairs may be condensed.
export function venueFor(note,grade){
 // The sheet mixes Roman grade numbers (Ⅰ年) with full-width digits.
 const text=note.replace(/[ⅠⅡⅢ](?=年)/gu,n=>'ⅠⅡⅢ'.indexOf(n)+1).normalize('NFKC').trim();
 if(!text||!grade)return '';
 const pairs=new Map();
 for(const part of text.split(/[\n、,;/・]+|\s+(?=[123]年)/u)){
  const m=part.trim().match(/^([123])年(?:生)?\s*(?:[:=→]\s*|\s+)(.+)$/u);
  if(!m||pairs.has(m[1]))return '';
  const places=m[2].split(/\s+/);
  if(!places.every(s=>/^[\p{L}\dー-]{1,18}(?:室|堂|館|場|庭|ホール|グラウンド|コート|プール)$/u.test(s)))return '';
  pairs.set(m[1],places.length===1?places[0]:'');
 }
 return pairs.size>1?pairs.get(String(grade))||'':'';
}

function forGrade(day){
 const grade=document.querySelector('.hero h1').textContent.trim().match(/^([123])年/)?.[1];
 const lessons=day.lessons.map(lesson=>{
  const [name,...notes]=lesson.subject.split(/\r?\n/);
  const place=venueFor(notes.join('\n'),grade);
  return place?{...lesson,subject:name+'\n'+place}:lesson;
 });
 return {...day,lessons};
}

export function openTimeline({day,slots,fresh}){
 const track=timelineFor(forGrade(day),slots);
 if(!track)return;
 const {timed,stops,steps}=track;
 const dialog=document.createElement('dialog');
 dialog.className='timeline-dialog';
 dialog.setAttribute('aria-labelledby','timeline-title');
 dialog.innerHTML=`<header><h2 id="timeline-title">一日をたどる</h2><button type="button" aria-label="閉じる">×</button></header>
 <div class="timeline-body">
  <div class="timeline-date"><strong>予行</strong><span></span></div>
  <div class="timeline-map"><canvas aria-hidden="true"></canvas>
   <input type="range" step="1" aria-label="予行の位置" aria-describedby="timeline-help">
  </div>
  <div class="timeline-ends" aria-hidden="true"><span></span><span></span></div>
  <div class="timeline-state"><b></b><strong></strong><small></small></div>
  <div class="timeline-controls">
   <button class="timeline-before" type="button">‹　前の時限</button>
   <button class="timeline-after" type="button">次の時限　›</button>
  </div>
  <p id="timeline-help"></p>
 </div>`;
 const get=s=>dialog.querySelector(s);
 const range=get('input'),prev=get('.timeline-before'),next=get('.timeline-after');
 const min=stops[0],max=stops.at(-1);
 range.min=min;range.max=max;range.value=min;
 get('.timeline-date span').textContent=day.date+'（'+day.weekday+'）'+(fresh===false?' · 保存分':'');
 get('.timeline-ends span').textContent=timed?clock(min):steps[0].period+'限';
 get('.timeline-ends span:last-child').textContent='放課後'+(timed?' '+clock(max):'');
 get('#timeline-help').textContent=timed?'登録した時刻で、1分ずつ動かせます。':
  '授業時刻が未設定のため、時限ごとに表示します。';
 const draw=courtyard(get('canvas'),day.key);
 const reduced=()=>document.body.dataset.animation==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches;
 let tween,last=0;
 function update(animate=false){
  cancelAnimationFrame(tween);
  const value=range.valueAsNumber;
  const {time,title,detail}=timelineAt(track,value);
  get('.timeline-state b').textContent=time;
  get('.timeline-state strong').textContent=title;
  get('.timeline-state small').textContent=detail;
  range.setAttribute('aria-valuetext',[time,title,detail].filter(Boolean).join('、'));
  prev.disabled=value<=min;next.disabled=value>=max;
  const progress=(value-min)/(max-min);
  if(reduced()){draw(.5);return}
  if(!animate){draw(last=progress);return}
  const start=performance.now(),from=last;
  function frame(now){
   const t=Math.max(0,Math.min(1,(now-start)/140));
   draw(last=from+(progress-from)*(1-(1-t)**3));
   if(t<1)tween=requestAnimationFrame(frame);
  }
  tween=requestAnimationFrame(frame);
 }
 range.oninput=()=>update();
 range.onpointerup=()=>{
  const snapped=nearBoundary(track,range.valueAsNumber);
  if(snapped!==range.valueAsNumber){range.value=snapped;update(true)}
 };
 prev.onclick=()=>{range.value=stops.findLast(x=>x<range.valueAsNumber)??min;update(true)};
 next.onclick=()=>{range.value=stops.find(x=>x>range.valueAsNumber)??max;update(true)};
 get('header button').onclick=()=>dialog.close();
 dialog.onclose=()=>{cancelAnimationFrame(tween);dialog.remove()};
 document.body.append(dialog);
 update();dialog.showModal();
}
