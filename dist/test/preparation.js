// An explicit baseline, separate from automatic timeline updates. No sheet IDs or notes leave the device.
const nameOf=text=>text.split(/\r?\n/)[0].normalize('NFKC').trim();
const itemsOf=text=>text.split(/[、,，\n]/).map(s=>s.trim()).filter(Boolean);
const dayLabel=key=>key.replace(/^(\d{4})-(\d\d)-(\d\d)$/,(_,y,m,d)=>Number(m)+'月'+Number(d)+'日');

function entries(day){
 const result=new Map();
 for(const {period,subject} of day.lessons){
  if(!Number.isInteger(period)||period<1||period>8||typeof subject!=='string')continue;
  const text=subject.replace(/\r\n?/g,'\n').trim();
  if(text)result.set(period,text);
 }
 return result;
}
export function prepareDay(group,day){
 if(!group||!day?.key||['off','event'].includes(day.kind)||!Array.isArray(day.lessons))return null;
 const rows=[...entries(day)];
 return rows.length?{group,key:day.key,rows}:null;
}
function supplies(before,after,kit){
 const collect=rows=>new Set([...rows.values()].flatMap(text=>itemsOf(kit.get(nameOf(text))||'')));
 const packed=collect(before);
 const added=[...collect(after)].filter(item=>!packed.has(item));
 const partial=[...before.values(),...after.values()].some(text=>!kit.has(nameOf(text)));
 return {added,partial};
}
export function comparePreparation(group,baseline,{day,days,fresh,liveKeys},kit=new Map()){
 if(!baseline||baseline.group!==group)return {state:'none'};
 if(!fresh)return {state:'stale'};
 // A cached historical row is not proof that the date still exists on the current sheet.
 const available=liveKeys??days?.map(d=>d.key)??[day?.key];
 if(!available.includes(baseline.key))return {state:'missing'};
 if(day?.key!==baseline.key)return {state:'other'};
 const before=new Map(baseline.rows),after=entries(day);
 const periods=[...new Set([...before.keys(),...after.keys()])].sort((a,b)=>a-b);
 const changes=periods.filter(p=>before.get(p)!==after.get(p)).map(period=>({
  period,was:before.get(period)||'',now:after.get(period)||''
 }));
 return {state:changes.length?'changed':'same',changes,...supplies(before,after,kit)};
}

function element(tag,text,cls){
 const el=document.createElement(tag);
 if(text!=null)el.textContent=text;
 if(cls)el.className=cls;
 return el;
}
function button(text,action,cls){
 const b=element('button',text,cls);
 b.type='button';b.onclick=action;
 return b;
}
function comparison({period,was,now},detached){
 const box=element('div',null,'prep-compare');
 if(detached)box.append(element('strong',period+'限'));
 for(const [key,text] of [['準備したとき',was],['現在',now]]){
  const field=element('div');
  field.append(element('small',key),element('span',text||'記載なし'));
  box.append(field);
 }
 return box;
}
function packingText(result,kit){
 if(!kit.size)return '持ち物は未登録です';
 const text=result.added.length?'追加するもの　'+result.added.join('、'):'持ち物の追加なし';
 return text+(result.partial?'（登録済みの範囲）':'');
}

export function createPreparation(){
 const group=document.body.dataset.sheetId||document.body.dataset.snapshot;
 const storageKey='test:preparation:v1:'+group;
 const list=document.getElementById('lessons');
 const banner=element('div',null,'prep-banner');
 const tail=element('div',null,'prep-tail');
 const toggle=button('',()=>setExpanded(!expanded));
 const packing=element('p');
 const announcement=element('p');
 banner.append(toggle,packing,announcement);
 banner.hidden=tail.hidden=true;
 list.before(banner);list.after(tail);
 let context={},baseline=null,kit=new Map(),expanded=false,scrollY=0;
 let storageError=false;
 function read(){
  try{
   const saved=JSON.parse(localStorage.getItem(storageKey));
   const prior=saved?.baseline;
   baseline=prior?.group===group&&/^\d{4}-\d\d-\d\d$/.test(prior.key)&&
    Array.isArray(prior.rows)&&prior.rows.every(r=>Array.isArray(r)&&Number.isInteger(r[0])&&typeof r[1]==='string')?prior:null;
   kit=new Map(Array.isArray(saved?.kit)?saved.kit.filter(r=>Array.isArray(r)&&r.every(v=>typeof v==='string')):[]);
   storageError=false;
  }catch{storageError=true}
 }
 read();
 const result=()=>comparePreparation(group,baseline,context,kit);
 function describe({state,changes}){
  const date=baseline&&dayLabel(baseline.key);
  switch(state){
   case 'stale':return date+'の最新の時間割を確認できないため比較できません。';
   case 'missing':return date+'が現在の時間割にないため比較できません。';
   case 'other':return date+'を選ぶと準備した予定と比較できます。';
   case 'changed':return '準備したあとに'+changes.length+'コマ変更';
   case 'same':return '準備したあとの変更はありません。';
   default:return '準備した予定を記録すると、あとから変更された授業が分かります。';
  }
 }
 function render(){
  const diff=result(),changed=diff.state==='changed';
  const unavailable=diff.state==='missing'||(diff.state==='stale'&&context.day?.key===baseline.key);
  if(!changed)expanded=false;
  banner.hidden=!changed&&!unavailable;
  toggle.hidden=!changed;
  packing.hidden=!expanded;
  announcement.hidden=!unavailable;
  announcement.textContent=unavailable?describe(diff):'';
  if(changed){
   toggle.textContent=expanded?'比較を閉じる':describe(diff);
   toggle.setAttribute('aria-expanded',String(expanded));
   toggle.setAttribute('aria-controls','lessons');
  }
  packing.textContent=expanded?'自分の持ち物　'+packingText(diff,kit):'';
  list.querySelectorAll('.prep-compare').forEach(e=>e.remove());
  tail.hidden=!expanded;tail.replaceChildren();
  if(!expanded)return;
  for(const change of diff.changes){
   const row=list.querySelector('li[data-period="'+change.period+'"]');
   (row||tail).append(comparison(change,!row));
  }
  tail.append(button('比較を閉じる',()=>setExpanded(false)));
 }
 function setExpanded(visible){
  if(visible)scrollY=window.scrollY;
  expanded=visible;render();
  if(!visible){
   toggle.focus({preventScroll:true});
   window.scrollTo({top:scrollY,behavior:'instant'});
  }
 }
 const modal=element('dialog',null,'experiment-dialog prep-dialog');
 modal.setAttribute('aria-labelledby','prep-title');
 const header=element('header');
 const title=element('h2','準備の確認');
 title.id='prep-title';
 const close=button('×',()=>modal.close());
 close.setAttribute('aria-label','閉じる');
 header.append(title,close);
 const date=element('strong',null,'prep-date');
 const message=element('p'),info=element('p',null,'prep-info');
 const feedback=element('p',null,'prep-feedback');
 feedback.setAttribute('role','status');
 const panel=element('div',null,'prep-panel');
 const check=button('変更を比べる',()=>{
  modal.close();
  if(!expanded)setExpanded(true);
  toggle.focus({preventScroll:true});
  banner.scrollIntoView({block:'nearest',behavior:'instant'});
 },'prep-primary');
 const save=button('この予定で準備した',()=>{
  const next=prepareDay(group,context.day);
  if(next&&write(next,kit)){
   expanded=false;render();summary();
   feedback.textContent=dayLabel(next.key)+'の予定を記録しました。';
  }
 },'prep-primary');
 const reset=button('準備の記録を消す',()=>{
  if(write(null,kit)){
   expanded=false;render();summary();
   feedback.textContent='準備の記録を消しました。';
  }
 },'prep-delete');
 panel.append(date,message,check,info,save,reset);
 function write(next,items){
  try{
   localStorage.setItem(storageKey,JSON.stringify({baseline:next,kit:[...items]}));
   baseline=next;kit=items;storageError=false;
   return true;
  }catch{
   feedback.textContent='この端末に保存できません。保存設定と空き容量を確認してください。';
   return false;
  }
 }
 const bag=element('details',null,'prep-kit');
 const bagTitle=element('summary');
 const form=element('form'),savedItems=element('div');
 const names=element('datalist');
 names.id='prep-subjects';
 function input(label,placeholder,maxLength){
  const field=element('input');
  field.type='text';field.required=true;field.maxLength=maxLength;field.placeholder=placeholder;
  field.autocomplete='off';
  const wrap=element('label',label);
  wrap.append(field);form.append(wrap);
  return field;
 }
 const subject=input('教科名','例　体育',80);
 subject.setAttribute('list',names.id);
 const items=input('持ち物','例　体操服、体育館シューズ',220);
 const submit=element('button','持ち物を登録','prep-add');
 submit.type='submit';
 form.append(submit);
 bag.append(bagTitle,element('p','自分で登録した教科だけを照合します。複数の持ち物は「、」で区切ってください。','prep-info'),savedItems,form,names);
 function refreshKit(){
  bagTitle.textContent='自分の持ち物'+(kit.size?'（'+kit.size+'教科）':'を登録');
  savedItems.replaceChildren();
  for(const [key,text] of kit){
   const line=element('div',null,'prep-item');
   const edit=button('',()=>{
    subject.value=key;items.value=text;items.focus();
   });
   edit.append(element('strong',key),element('span',text));
   const remove=button('削除',()=>{
    const next=new Map(kit);
    next.delete(key);
    if(write(baseline,next)){
     refreshKit();render();subject.focus();
     feedback.textContent=key+'の持ち物を削除しました。';
    }
   },'prep-delete');
   remove.setAttribute('aria-label',key+'の持ち物を削除');
   line.append(edit,remove);savedItems.append(line);
  }
 }
 form.onsubmit=e=>{
  e.preventDefault();
  const key=nameOf(subject.value);
  const value=[...new Set(itemsOf(items.value))].join('、');
  if(!key||!value){
   feedback.textContent='教科名と持ち物を入力してください。';
   (!key?subject:items).focus();return;
  }
  if(!write(baseline,new Map(kit).set(key,value)))return;
  form.reset();refreshKit();summary();render();
  feedback.textContent=key+'の持ち物を登録しました。';
 };
 function summary(){
  const day=context.day,diff=result();
  date.textContent=day?dayLabel(day.key)+'の時間割':'時間割を確認できません';
  message.textContent=describe(diff);
  check.hidden=diff.state!=='changed';
  save.hidden=!prepareDay(group,day)||diff.state==='same';
  reset.hidden=!baseline;
  info.textContent=save.hidden?'':baseline?'記録し直すと、'+dayLabel(baseline.key)+'の比較元を置き換えます。':'';
  if(!save.hidden&&!context.fresh)info.textContent+='保存済みの時間割を記録します。';
  info.hidden=!info.textContent;
  const choices=(context.days??[]).flatMap(d=>d.lessons.map(l=>nameOf(l.subject))).filter(Boolean);
  names.replaceChildren(...[...new Set(choices)].map(value=>new Option(value,value)));
 }
 modal.append(header,panel,bag,feedback,
  element('p','記録はこの端末のこのクラスだけに保存します。学校への送信はありません。','prep-info'));
 document.body.append(modal);
 window.addEventListener('storage',e=>{
  if(e.key!==storageKey&&e.key!==null)return;
  read();render();refreshKit();
  if(modal.open)summary();
 });
 function open(){
  summary();refreshKit();
  feedback.textContent=storageError?'この端末の保存データを読み込めません。':'';
  if(!modal.open)modal.showModal();
 }
 function update(ctx){
  context=ctx;
  render();
  if(modal.open)summary();
 }
 return {open,update};
}
