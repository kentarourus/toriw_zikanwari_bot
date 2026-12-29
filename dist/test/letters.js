// Local to this test class. No messages, titles, or storage keys leave the device.
const subjectName=value=>String(value??'').split(/\r?\n/)[0].normalize('NFKC').trim();
const waiting=reason=>({state:'waiting',reason});

export function locateLetter(letter,days,calendar,{fresh=true,liveKeys}={}){
 const subject=subjectName(letter.subject);
 if(!fresh)return waiting('offline');
 if(!subject)return waiting('empty');
 const live=liveKeys?new Set(liveKeys):null;
 const previous=letter.target;
 const schedule=days.filter(day=>!live||live.has(day.key)).sort((a,b)=>a.key.localeCompare(b.key));
 for(const day of schedule){
  const date=day.key,kind=calendar[date];
  if(date<letter.date||kind==='off'||kind==='event')continue;
  const periods=day.lessons.filter(l=>(date>letter.date||l.period>letter.period)&&subjectName(l.subject)===subject)
   .map(l=>l.period);
  if(!periods.length)continue;
  // A chosen slot stays chosen only as long as it is still a match.
  if(previous?.manual&&previous.date===date&&periods.includes(previous.period))
   return {state:'ready',date,period:previous.period};
  // A period may move on the same confirmed day. Never silently forward to another day.
  if(previous&&previous.date!==date)return {state:'choose',date,periods,reason:'changed'};
  if(kind!=='classes'||periods.length>1)
   return {state:'choose',date,periods,reason:kind!=='classes'?'unknown':'multiple'};
  return {state:'ready',date,period:periods[0]};
 }
 return waiting(previous?'missing':'later');
}

function delivery(letter,context){
 return locateLetter(letter,context.days,context.calendar,context);
}
export function assignLetter(letter,context){
 if(letter.archived)return letter;
 const match=delivery(letter,context);
 if(match.state!=='ready'||(letter.target?.date===match.date&&letter.target.period===match.period))return letter;
 return {...letter,target:{date:match.date,period:match.period}};
}

// One atomic write per change. If a write fails, the previous letters stay intact.
export function letterStore(key,storage){
 let items=[],raw=null,unavailable=false;
 function load(){
  try{
   const value=storage.getItem(key);
   const saved=value===null?[]:JSON.parse(value);
   if(!Array.isArray(saved)||!saved.every(item=>item&&typeof item.text==='string'&&
    typeof item.subject==='string'&&typeof item.id==='string'&&Number.isInteger(item.period)&&
    /^\d{4}-\d{2}-\d{2}$/.test(item.date)))throw Error();
   items=[...items.filter(item=>item.temporary),...saved];
   raw=value;
   unavailable=false;
  }catch{unavailable=true}
 }
 function commit(next){
  const keep=next.filter(item=>!item.temporary);
  const value=keep.length?JSON.stringify(keep):null;
  if(value!==raw){
   if(unavailable||storage.getItem(key)!==raw)throw Error('Letter storage changed');
   if(value===null)storage.removeItem(key);
   else storage.setItem(key,value);
   raw=value;
  }
  items=next;
 }
 load();
 return {get items(){return items},get unavailable(){return unavailable},commit,load};
}

const el=(name,cls,text)=>{
 const node=document.createElement(name);
 if(cls)node.className=cls;
 if(text)node.textContent=text;
 return node;
};
function button(text,fn,cls=''){
 const b=el('button',cls,text);
 b.type='button';b.onclick=fn;
 return b;
}
const dateLabel=key=>Number(key.slice(5,7))+'月'+Number(key.slice(8))+'日';
const destination=target=>dateLabel(target.date)+' '+target.period+'限';
function envelope(){
 const icon=el('span','letter-icon');
 icon.setAttribute('aria-hidden','true');
 icon.innerHTML='<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="m3 7 8 6q1 1 2 0l8-6"/></svg>';
 return icon;
}

let cancelFlight;
function sendEnvelope(from){
 cancelFlight?.();
 const canvas=document.querySelector('.hero canvas');
 if(!canvas||!from.animate||document.body.dataset.animation==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 // The stairwell's upper pane is separate from the row that lights up on refresh.
 const box=canvas.getBoundingClientRect(),unit=Math.min(box.width/225,box.height/116);
 const x=box.right-67.5*unit,y=box.bottom-63.5*unit;
 const source=from.getBoundingClientRect(),sx=source.left+source.width/2,sy=source.top+source.height/2;
 if(!unit||y<4||y>innerHeight-4||sy<0||sy>innerHeight||x<4||x>innerWidth-4)return;
 const paper=envelope(),light=el('span','letter-window');
 paper.classList.add('letter-flight');
 Object.assign(paper.style,{left:sx+'px',top:sy+'px'});
 Object.assign(light.style,{left:x+'px',top:y+'px',width:4*unit+'px',height:5*unit+'px'});
 document.body.append(paper,light);
 const move=paper.animate([
  {transform:'translate(-50%,-50%) scale(1.1,1.6)',opacity:0},
  {transform:'translate(-50%,-50%) scale(1,.85) rotate(-7deg)',opacity:1,offset:.2},
  {transform:`translate(${(x-sx)*.54-14}px,${(y-sy)*.65-18}px) rotate(12deg) scale(.8)`,opacity:1,offset:.64},
  {transform:`translate(${x-sx-11}px,${y-sy-10}px) scale(.16)`,opacity:0}
 ],{duration:470,easing:'ease-in-out',fill:'both'});
 const pulse=light.animate([{opacity:0},{opacity:1},{opacity:0}],{delay:380,duration:350,fill:'both'});
 const events=['scroll','resize','pagehide'];
 function stop(){
  move.cancel();pulse.cancel();paper.remove();light.remove();
  for(const event of events)window.removeEventListener(event,stop);
  cancelFlight=null;
 }
 cancelFlight=stop;pulse.onfinish=stop;
 for(const event of events)window.addEventListener(event,stop,{passive:true});
}

export function createLetters(){
 const key='test:v1:letters:'+new URL(document.body.dataset.snapshot,document.baseURI).pathname;
 let storage;
 try{storage=window.localStorage}catch{}
 const store=letterStore(key,storage);
 let context={days:[],calendar:{},fresh:false},temporary=store.unavailable;
 const list=document.getElementById('lessons');
 const rowFor=period=>list.querySelector('li[data-period="'+period+'"]');
 const drafts=new Map();
 let editor,opened,warning='',confirmClear=false;
 const dialog=el('dialog','experiment-dialog letter-box');
 dialog.id='letter-box';dialog.setAttribute('aria-label','校舎に預けた手紙');
 dialog.onclose=()=>{
  if(!dialog.open){opened=undefined;confirmClear=false;dialog.replaceChildren()}
 };
 document.body.append(dialog);
 const status=el('p','letter-warning');
 status.setAttribute('role','alert');
 const fail='保存できませんでした。端末の空き容量や保存設定を確認してください。';
 function change(next){
  try{store.commit(next);warning='';return true}
  catch{warning=fail;status.textContent=fail;return false}
 }
 function privacy(){
  const label=el('label','letter-private');
  const check=el('input');check.type='checkbox';check.checked=temporary;
  check.onchange=()=>{
   temporary=check.checked;
   for(const other of document.querySelectorAll('.letter-private input'))other.checked=temporary;
  };
  label.append(check,'端末に保存しない（このページのみ）');
  return label;
 }
 function describe(letter){
  if(letter.archived)return 'しまった手紙';
  const match=delivery(letter,context);
  if(match.state==='ready')return destination(match)+'に届きます';
  return ({
   offline:'最新の時間割を確認してから届けます',
   changed:'予定が変わりました。宛先を確認してください',
   missing:'以前の宛先を確認できません。手紙は残っています',
   multiple:'同じ日のどの授業に届けますか？',
   unknown:'授業日が未確認です。この授業に届けますか？'
  })[match.reason]||'宛先待ち';
 }
 function show(id){
  opened=id;confirmClear=false;
  renderBox();
  if(!dialog.open)dialog.showModal();
  else dialog.querySelector('h2').focus({preventScroll:true});
  dialog.scrollTop=0;
 }
 function modify(item,next){
  if(!change(store.items.map(l=>l===item?next:l)))return;
  decorate();show();
 }
 function renderBox(){
  const item=store.items.find(l=>l.id===opened);
  const head=el('div','letter-head');
  const title=el('h2','',item?item.subject+'の自分へ':'校舎に預けた手紙');
  title.tabIndex=-1;
  const close=button('×',()=>dialog.close());close.setAttribute('aria-label','閉じる');
  head.append(title,close);
  status.textContent=warning||(store.unavailable?'端末の手紙を読み込めません。ページ内でのみ利用できます。':'');
  dialog.replaceChildren(head,status);
  if(item){
   dialog.append(el('p','letter-meta',destination(item)+'に書いた手紙'+(item.temporary?' · このページのみ':'')),
    el('p','letter-content',item.text));
   const actions=el('div','letter-actions');
   if(!item.archived)actions.append(button('しまう',()=>modify(item,{...item,archived:true})));
   const match=delivery(item,context);
   if(match.state==='ready'){
    actions.append(button('次の'+item.subject+'にも残す',()=>{
     const next={...item,date:match.date,period:match.period,target:null,archived:false};
     modify(item,assignLetter(next,context));
    },'letter-primary'));
   }
   actions.append(button('一覧に戻る',()=>show()));
   dialog.append(actions);
   return;
  }
  dialog.append(el('p','letter-meta','このクラスの手紙です。本文は「開く」を押したときだけ表示します。'),privacy());
  if(!store.items.length){
   dialog.append(el('p','letter-empty','時間割の教科名から、次の授業の自分へ手紙を書けます。'));
   return;
  }
  for(const letter of store.items){
   const card=el('section','letter-card');
   const row=el('div','letter-head');
   row.append(el('h3','','次の'+letter.subject+'へ'),button('開く',()=>show(letter.id)));
   card.append(row,el('p','letter-meta',destination(letter)+'から'+(letter.temporary?' · このページのみ':'')),el('p','',describe(letter)));
   const match=delivery(letter,context);
   if(!letter.archived&&match.state==='choose'){
    const actions=el('div','letter-actions');
    for(const period of match.periods){
     const target={date:match.date,period,manual:true};
     actions.append(button(destination(target)+'に届ける',()=>modify(letter,{...letter,target})));
    }
    card.append(actions);
   }
   dialog.append(card);
  }
  if(confirmClear){
   dialog.append(el('p','letter-warning','しまった手紙もすべて削除します。元には戻せません。'));
   const actions=el('div','letter-actions');
   actions.append(button('やめる',()=>show()),button('すべて削除する',()=>{
    if(!change([]))return;
    drafts.clear();editor?.form.remove();editor=null;
    list.querySelectorAll('.letter-receipt').forEach(n=>n.remove());
    decorate();show();
   },'letter-delete'));dialog.append(actions);
  }else dialog.append(button('手紙をすべて削除',()=>{
   confirmClear=true;renderBox();dialog.querySelector('.letter-actions:last-child button').focus();
  },'letter-delete'));
 }
 function decorate(){
  list.querySelectorAll('.letter-open').forEach(n=>n.remove());
  const byPeriod=new Map();
  for(const letter of store.items){
   if(letter.archived)continue;
   const match=delivery(letter,context);
   if(match.state!=='ready'||match.date!==context.day?.key)continue;
   const group=byPeriod.get(match.period)??[];
   group.push(letter);byPeriod.set(match.period,group);
  }
  for(const [period,items] of byPeriod){
   const open=button(items.length===1?'手紙を開く':'手紙を開く（'+items.length+'通）',
    ()=>show(items.length===1?items[0].id:undefined),'letter-open');
   open.prepend(envelope());
   rowFor(period)?.querySelector('.lesson-detail')?.append(open);
  }
 }
 function compose(lesson){
  const subject=subjectName(lesson.subject),period=lesson.period;
  const row=rowFor(period),date=context.day?.key;
  if(!subject||!row||!date)return;
  editor?.form.remove();
  row.querySelector('.letter-receipt')?.remove();
  const draft=date+'/'+period+'/'+subject;
  const form=el('div','letter-compose');
  const label=el('label','','次の'+subject+'の自分へ');
  const field=el('textarea');field.rows=2;field.maxLength=300;
  field.autocomplete='off';field.required=true;
  field.placeholder='次の授業で思い出したいこと';
  field.value=drafts.get(draft)??'';
  label.append(field);
  const message=el('p','letter-warning');message.setAttribute('role','alert');
  const actions=el('div','letter-actions');
  const send=el('button','letter-primary','校舎に預ける');
  send.prepend(envelope());send.type='button';
  actions.append(button('閉じる',()=>{form.remove();editor=null}),send);
  form.append(label,privacy(),message,actions);
  editor={date,period,subject,form,field,typing:false};
  field.onfocus=()=>{editor.typing=true};
  field.onblur=()=>{if(field.isConnected&&editor)editor.typing=false};
  field.oninput=()=>{drafts.set(draft,field.value);message.textContent=''};
  for(const event of ['touchstart','touchend'])form.addEventListener(event,e=>e.stopPropagation(),{passive:true});
  send.onclick=()=>{
   if(!form.isConnected||send.disabled)return;
   const text=field.value.trim();
   if(!text){message.textContent='手紙の本文を入力してください。';return}
   const id=crypto.getRandomValues(new Uint32Array(3)).join('-');
   const letter=assignLetter({id,date,period,subject,text,temporary},context);
   if(!change([letter,...store.items])){
    message.textContent=fail+'入力は残っています。「保存しない」も選べます。';return;
   }
   send.disabled=true;drafts.delete(draft);editor=null;
   const receipt=el('div','letter-receipt');
   receipt.setAttribute('role','status');
   const icon=envelope();
   const result=el('span','',temporary?'このページに預けました':'校舎に預けました');
   result.append(el('small','',describe(letter)));
   receipt.append(icon,result,button(delivery(letter,context).state==='choose'?'宛先を選ぶ':'一覧',()=>show()));
   form.replaceWith(receipt);decorate();sendEnvelope(icon);
  };
  row.append(form);field.focus({preventScroll:true});
 }
 function update(next){
  context=next;
  const routed=store.items.map(item=>assignLetter(item,context));
  if(routed.some((l,i)=>l!==store.items[i]))change(routed);
  if(editor&&editor.date===context.day?.key){
   const lesson=context.day.lessons.find(l=>l.period===editor.period);
   const row=rowFor(editor.period);
   if(row&&subjectName(lesson?.subject)===editor.subject&&!editor.form.isConnected){
    row.append(editor.form);
    if(editor.typing&&document.activeElement===document.body)editor.field.focus({preventScroll:true});
   }
  }
  decorate();
  if(dialog.open)renderBox();
 }
 window.addEventListener('storage',e=>{
  if(e.key!==key&&e.key!==null)return;
  store.load();update(context);
 });
 return {update,compose,manage:()=>show()};
}
