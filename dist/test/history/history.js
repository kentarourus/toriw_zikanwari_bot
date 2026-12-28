const $=s=>document.querySelector(s);
const dialog=$('dialog'),list=$('#history'),month=$('#month'),search=$('#search');
let frame=$('iframe');
const date=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'});
const monthName=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'long'});
const github=v=>'https://github.com/kentarourus/toriw_zikanwari_bot/commit/'+v.sha;
const version=v=>'第'+v.version+'版';
const hash=v=>'#'+v.sha.slice(0,8);
const normalize=text=>text.normalize('NFKC').toLowerCase();
let releases=[],loading;

function build(){
 const months=new Set();
 for(const v of releases){
  const item=$('#entry').content.firstElementChild.cloneNode(true);
  const time=new Date(v.date);
  v.month=monthName.format(time);
  months.add(v.month);
  item.querySelector('time').dateTime=v.date;
  item.querySelector('time').textContent=date.format(time);
  item.querySelector('.version').textContent=version(v);
  const badge=item.querySelector('.badge');
  if(v===releases[0])badge.textContent='最新';
  else if(!v.files.some(f=>f.startsWith('test/')))badge.textContent='共通部品';
  else badge.remove();
  item.querySelector('h2').textContent=v.title;
  item.querySelector('p').textContent=v.description||'更新ファイル　'+v.files.map(p=>p.split('/').pop()).join('、');
  const open=item.querySelector('.open');
  open.href=hash(v);
  open.setAttribute('aria-label',version(v)+'の画面を試す');
  item.querySelector('.diff').href=github(v);
  list.append(item);
  v.item=item;
  v.key=normalize([v.title,v.description,version(v),v.sha,...v.files].join(' '));
 }
 for(const name of months)month.add(new Option(name,name));
 filter();
}
function filter(){
 const words=normalize(search.value).trim().split(/\s+/);
 let count=0;
 for(const v of releases){
  v.item.hidden=Boolean(month.value&&month.value!==v.month)||!words.every(word=>v.key.includes(word));
  if(!v.item.hidden)count++;
 }
 $('#status').textContent=count===0?'該当する版がありません。':count===releases.length?'全'+count+'件　新しい順':count+'件を表示　全'+releases.length+'件';
 $('#clear').hidden=count>0;
}
search.oninput=month.onchange=filter;
$('#clear').onclick=()=>{month.value=search.value='';filter();search.focus()};
function close(){
 history.replaceState(null,'',location.pathname+location.search);
 show();
}
$('#close').onclick=close;
dialog.oncancel=e=>{e.preventDefault();close()};
async function show(){
 loading?.abort();
 const blank=frame.cloneNode(false);
 blank.removeAttribute('srcdoc');
 blank.hidden=true;
 frame.replaceWith(blank);
 frame=blank;
 const i=releases.findIndex(v=>hash(v)===location.hash);
 if(i<0){if(dialog.open)dialog.close();return}
 const v=releases[i];
 $('#tag').textContent=version(v)+'　見本データ';
 $('#caption').textContent=v.title;
 $('#description').textContent=v.description||v.files.join('、');
 $('dialog .diff').href=github(v);
 $('details').open=false;
 for(const [id,index] of [['#older',i+1],['#newer',i-1]]){
  $(id).disabled=!releases[index];
  $(id).onclick=()=>{history.replaceState(null,'',hash(releases[index]));show()};
 }
 if(!dialog.open)dialog.showModal();
 $('#loading').textContent='画面を準備しています…';
 loading=new AbortController();
 const {signal}=loading;
 try{
  const r=await fetch('./releases/'+v.preview+'.json',{signal});
  if(!r.ok)throw Error();
  const {html}=await r.json();
  if(signal.aborted)return;
  frame.srcdoc=html;
  frame.hidden=false;
  $('#loading').textContent='';
 }catch{if(!signal.aborted)$('#loading').textContent='この版を開けませんでした。接続を確認して、もう一度お試しください。'}
}
try{
 const r=await fetch('./releases/index.json',{cache:'no-cache'});
 if(!r.ok)throw Error();
 releases=await r.json();
 build();
 window.addEventListener('hashchange',show);
 show();
}catch{$('#status').textContent='履歴を取得できませんでした。接続を確認して再読み込みしてください。'}
