import {createLetters} from './letters.js?v=36';
import {createPreparation} from './preparation.js?v=36';
import {openTimeline} from './timeline.js?v=36';
import {openAfterSchool} from './after-school.js?v=36';

const paths={
 letter:'M3 5h18v14H3z M3 6l9 7 9-7',
 face:'M9 4a2.5 2.5 0 1 1 0 5 2.5 2.5 0 1 1 0-5M15 15a2.5 2.5 0 1 1 0 5 2.5 2.5 0 1 1 0-5M3 12h18M15 5h5v4M9 19H4v-4',
 timeline:'M2 17h20M5 21h14M6 17a6 6 0 0 1 12 0M12 3v4M3 8l3 3M21 8l-3 3',
 prep:'M8 5H5v16h14V5h-3M8 3h8v4H8z M8 14l3 3 5-6',
 after:'M6 3v9c0 4 6 4 6 8M18 3v9c0 4-6 4-6 8M3 6h6M15 9h6M9 21h6',
 back:'M20 12H4m7-7-7 7 7 7',
 right:'M9 5l7 7-7 7'
};
const $=id=>document.getElementById(id);
function element(tag,text,cls){
 const node=document.createElement(tag);
 if(text)node.textContent=text;
 if(cls)node.className=cls;
 return node;
}
function icon(key){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');
 svg.setAttribute('aria-hidden','true');
 const path=document.createElementNS(svg.namespaceURI,'path');
 path.setAttribute('d',paths[key]);
 svg.append(path);
 return svg;
}
function button(text,action,cls){
 const node=element('button',text,cls);
 node.type='button';
 node.onclick=action;
 return node;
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

function rehearse(ctx){
 const grade=document.querySelector('.hero h1').textContent.trim().match(/^([123])年/)?.[1];
 const lessons=ctx.day.lessons.map(lesson=>{
  const [name,...notes]=lesson.subject.split(/\r?\n/);
  const place=venueFor(notes.join('\n'),grade);
  return place?{...lesson,subject:name+'\n'+place}:lesson;
 });
 openTimeline({...ctx,day:{...ctx.day,lessons}});
}

// Both halves are built from just the selected row. Never clone the lesson DOM.
function showFace(day,lesson){
 const [name,...lines]=lesson.subject.split(/\r?\n/);
 const note=lines.join('\n').trim();
 const group=document.querySelector('.hero h1').textContent.trim();
 const grade=group.match(/^([123])年/)?.[1];
 const place=venueFor(note,grade);
 const dialog=element('dialog',null,'facing-lesson');
 dialog.setAttribute('aria-label','向かいに見せる時間割');
 const actions=element('div',null,'face-actions');
 const halves=[];
 for(const side of ['far','near']){
  const half=element('div',null,'face-half '+side);
  if(side==='far')half.setAttribute('aria-hidden','true');
  const extra=element('p',place?grade+'年　'+place:note);
  half.append(element('span',day.date+'（'+day.weekday+'）　'+group),element('strong',lesson.period+'限　'+name),extra);
  halves.push({half,extra});
 }
 if(place){
  let all=false;
  const toggle=button('全学年の原文',()=>{
   all=!all;
   for(const {half,extra} of halves){
    extra.textContent=all?note:grade+'年　'+place;
    half.scrollTop=0;
   }
   toggle.textContent=all?'自分の学年':'全学年の原文';
  });
  actions.append(toggle);
 }
 const close=button('閉じる',()=>dialog.close(),'close-face');
 close.autofocus=true;
 actions.append(close);
 dialog.append(halves[0].half,actions,halves[1].half);
 dialog.onclose=()=>dialog.remove();
 document.body.append(dialog);
 dialog.showModal();
}

export function createExperiments(){
 const letters=createLetters(),preparation=createPreparation();
 const trigger=$('tools'),settings=$('manage-letters');
 const menu=element('dialog',null,'experiment-dialog tools-dialog');
 menu.setAttribute('aria-labelledby','tools-title');
 const header=element('header'),heading=element('h2','時間割ツール');
 heading.id='tools-title';
 const close=button('×',()=>menu.close());
 close.setAttribute('aria-label','閉じる');
 const back=button('',()=>renderMenu());
 back.setAttribute('aria-label','ツール一覧に戻る');
 back.append(icon('back'));
 header.append(back,heading,close);
 const summary=element('p',null,'tools-date'),choices=element('div',null,'tools-list');
 const footer=element('div',null,'tools-footer');
 menu.append(header,summary,choices,footer);
 document.body.append(menu);
 let context,selection,expanded;
 function open(action){
  if(menu.open)menu.close();
  action();
 }
 function item(key,title,hint,action,disabled=false){
  const b=button('',action);
  const words=element('span');
  words.append(element('strong',title));
  if(hint)words.append(element('small',hint));
  b.append(icon(key),words,icon('right'));
  b.disabled=disabled;
  choices.append(b);
 }
 function pick(key,lesson){
  const {day}=context;
  open(()=>{
   if(key==='face')showFace(day,lesson);
   else{
    const row=$('lessons').querySelector('li[data-period="'+lesson.period+'"]');
    if(row){
     const box=row.getBoundingClientRect();
     if(box.top<0||box.bottom>innerHeight-72)row.scrollIntoView({block:'center'});
    }
    letters.compose(lesson);
   }
  });
 }
 function renderMenu(mode){
  selection=mode;
  const {day}=context;
  const lessons=day?.lessons?.filter(l=>l.subject.trim())??[];
  const canRead=day&&lessons.length&&!['off','event'].includes(day.kind);
  const canShow=day&&lessons.length&&day.kind!=='off';
  choices.replaceChildren();
  footer.replaceChildren();
  back.hidden=!mode;
  summary.textContent=day?day.date+'（'+day.weekday+'）'+(day.kind==='off'?'　休業日':day.kind==='event'?'　行事日':''):'時間割を確認中…';
  if(mode){
   heading.textContent=mode==='letter'?'手紙の宛先を選ぶ':'見せる授業を選ぶ';
   for(const lesson of lessons){
    const [name,...notes]=lesson.subject.split(/\r?\n/);
    item(mode,lesson.period+'限　'+name,notes.join(' '),()=>pick(mode,lesson));
   }
   back.focus({preventScroll:true});
  }else{
   heading.textContent='時間割ツール';
   item('letter','次の授業の自分へ','同じ教科の次の時間に手紙を届ける',()=>renderMenu('letter'),!canRead);
   item('face','向かいに見せる','1台の画面で、両側から読む',()=>renderMenu('face'),!canShow);
   if(day?.kind==='classes'&&canRead)item('timeline','一日をたどる','校舎の影で授業と休み時間を確認',()=>open(()=>rehearse(context)));
   item('prep','準備の確認','準備したときからの変更と持ち物',()=>open(preparation.open));
   item('after','放課後を比べる','ほかの組と最後の授業を見比べる',()=>open(()=>openAfterSchool(context)),!canRead);
   if(!canRead)footer.append(element('p','授業がある日を選ぶと、使えるツールが増えます。'));
   footer.append(button('手紙一覧',()=>open(letters.manage)));
   if(window.self===window.top){
    const demo=element('a','見本で5つのツールを試す →');
    demo.href='./history/#latest';
    footer.append(demo);
   }
   if(menu.open)close.focus({preventScroll:true});
  }
  menu.scrollTop=0;
 }
 trigger.hidden=settings.hidden=false;
 trigger.onclick=()=>{renderMenu();menu.showModal()};
 settings.onclick=()=>{$('preferences').close();letters.manage()};
 function addLessonButtons(day){
  if(!day||day.kind==='event'||day.kind==='off')return;
  for(const lesson of day.lessons){
   if(!lesson.subject.trim())continue;
   const row=$('lessons').querySelector('li[data-period="'+lesson.period+'"]');
   const name=row?.querySelector('span.subject');
   if(!name)continue;
   const key=JSON.stringify([day.key,lesson.period,lesson.subject]);
   const panel=element('div',null,'lesson-tools');
   panel.id='lesson-actions-'+lesson.period;
   const toggle=button('',()=>{
    const wasOpen=!panel.hidden;
    for(const shown of $('lessons').querySelectorAll('.lesson-tools:not([hidden])')){
     shown.hidden=true;
     shown.closest('li').querySelector('button.subject').setAttribute('aria-expanded','false');
    }
    expanded=wasOpen?null:key;
    panel.hidden=wasOpen;
    toggle.setAttribute('aria-expanded',String(!wasOpen));
   },'subject');
   toggle.append(...name.childNodes);
   name.replaceWith(toggle);
   toggle.setAttribute('aria-expanded',String(expanded===key));
   toggle.setAttribute('aria-controls',panel.id);
   panel.hidden=expanded!==key;
   for(const [id,label] of [['letter','手紙を書く'],['face','向かいに見せる']]){
    const b=button(label,()=>pick(id,lesson));
    b.prepend(icon(id));
    panel.append(b);
   }
   row.append(panel);
  }
 }
 function update(ctx){
  if(ctx.day?.key!==context?.day?.key)expanded=null;
  context=ctx;
  addLessonButtons(ctx.day);
  letters.update(ctx);
  preparation.update(ctx);
  if(menu.open)renderMenu(selection&&ctx.day?.lessons.some(l=>l.subject)?selection:null);
 }
 return {update};
}
