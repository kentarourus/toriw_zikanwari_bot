const $=s=>document.querySelector(s);
const dialog=$('dialog'),list=$('#history'),month=$('#month'),search=$('#search');
const status=$('#status'),order=$('#order'),retry=$('#retry'),retryPreview=$('#retry-preview');
const caption=$('#caption');
const date=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'});
const monthName=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'long'});
const github=v=>'https://github.com/kentarourus/toriw_zikanwari_bot/commit/'+v.sha;
const version=v=>'第'+v.version+'版';
const hash=v=>'#'+v.sha.slice(0,8);
const normalize=text=>text.normalize('NFKC').toLowerCase().trim();
let releases=[],ascending=false,loading,frame=$('iframe');

// A release number must not match a digit buried in an unrelated commit ID.
function matches(v,query){
 const number=query.match(/^(?:第|#)?\s*(\d+)\s*版?$/);
 if(number)return v.version===Number(number[1]);
 return query.split(/\s+/).every(word=>v.key.includes(word)||(/^[a-f0-9]{8,40}$/.test(word)&&v.sha.startsWith(word)));
}

function filter(){
 if(!releases.length)return;
 const query=normalize(search.value);
 const shown=[];
 for(const v of releases){
  v.item.hidden=Boolean(month.value&&month.value!==v.month)||!matches(v,query);
  v.item.classList.remove('last');
  if(!v.item.hidden)shown.push(v);
 }
 const count=shown.length;
 (ascending?shown[0]:shown.at(-1))?.item.classList.add('last');
 status.textContent=!count?'該当する版がありません。':count===releases.length?'全'+count+'件':count+'件 / 全'+releases.length+'件';
 $('#clear').hidden=!query&&!month.value;
 order.hidden=count<2;
}
function refilter(){
 // Return to the first result if the search bar is pinned above a long list.
 if($('.filters').getBoundingClientRect().top<=0)scrollTo(0,$('.banner').offsetTop+$('.banner').offsetHeight);
 filter();
}
search.oninput=month.onchange=refilter;
$('#clear').onclick=()=>{month.value=search.value='';refilter();search.focus({preventScroll:true})};
order.onclick=()=>{
 ascending=!ascending;
 order.classList.toggle('ascending',ascending);
 order.querySelector('span').textContent=ascending?'古い順':'新しい順';
 list.reversed=!ascending;
 list.replaceChildren(...[...list.children].reverse());
 refilter();
};

function build(data){
 const months=new Set(),fragment=document.createDocumentFragment();
 for(const v of data){
  const item=$('#entry').content.firstElementChild.cloneNode(true);
  const time=new Date(v.date);
  v.month=monthName.format(time);
  months.add(v.month);
  item.querySelector('time').dateTime=v.date;
  item.querySelector('time').textContent=date.format(time);
  item.querySelector('.version').textContent=version(v);
  const badge=item.querySelector('.badge');
  if(v===data[0]){
   badge.textContent='最新';
   item.classList.add('latest');
  }else if(!v.files.some(f=>f.startsWith('test/')))badge.textContent='共通部品';
  else badge.remove();
  v.description ||= '更新ファイル　'+v.files.map(p=>p.split('/').pop()).join('、');
  item.querySelector('h2').textContent=v.title;
  item.querySelector('p').textContent=v.description;
  const open=item.querySelector('.open');
  open.href=hash(v);
  open.setAttribute('aria-label',version(v)+'の画面を試す');
  const diff=item.querySelector('.diff');
  diff.href=github(v);
  diff.setAttribute('aria-label',version(v)+'の差分をGitHubで見る（新しいタブ）');
  item.value=v.version;
  fragment.append(item);
  v.item=item;
  v.key=normalize([v.title,v.description,version(v),...v.files].join(' '));
 }
 list.replaceChildren(fragment);
 for(const name of months)month.add(new Option(name,name));
 releases=data;
 search.disabled=month.disabled=false;
 filter();
}

// Keep one browser history entry for the whole preview session, including adjacent versions.
list.onclick=e=>{
 const link=e.target.closest('.open');
 if(!link||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.button!==0)return;
 e.preventDefault();
 history.pushState({preview:true},'',link.hash);
 show();
};
function close(){
 if(history.state?.preview){history.back();return}
 history.replaceState(null,'',location.pathname+location.search);
 show();
}
$('#close').onclick=close;
dialog.oncancel=e=>{e.preventDefault();close()};
function syncTitle(){
 $('#full-title').hidden=caption.scrollWidth<=caption.clientWidth;
}
new ResizeObserver(syncTitle).observe(caption);
document.fonts.addEventListener('loadingdone',syncTitle);

async function readRelease(file,request){
 const timeout=setTimeout(()=>request.abort(),12000);
 try{
  const response=await fetch('./releases/'+file+'.json',{signal:request.signal,cache:'no-cache'});
  if(!response.ok)throw Object.assign(Error('HTTP '+response.status),{status:response.status});
  return await response.json();
 }finally{clearTimeout(timeout)}
}
async function show(){
 loading?.abort();
 loading=null;
 if(location.hash==='#latest')history.replaceState(history.state,'',hash(releases[0]));
 const index=releases.findIndex(v=>hash(v)===location.hash);
 const number=releases[index]?.version;
 const scenario=$('#scenario');
 for(const option of scenario.options){
  const letters=['duplicate-math','no-math'].includes(option.value);
  option.hidden=option.disabled=letters?number!==65:option.value==='untimed'&&!(number>=65);
 }
 if(!dialog.open||!number||number<64||scenario.selectedOptions[0]?.disabled)scenario.selectedIndex=0;
 const blank=frame.cloneNode(false);
 blank.name=releases[index]?.version>=64?$('#scenario').value:'';
 blank.removeAttribute('srcdoc');
 blank.hidden=true;
 frame.replaceWith(blank);
 frame=blank;
 retryPreview.hidden=true;
 if(index<0){
  if(dialog.open)dialog.close();
  return;
 }
 const v=releases[index];
 $('#example').hidden=v.version<64;
 $('#tools-hint').hidden=v.version!==65;
 $('#tag').textContent=version(v)+'　見本データ';
 $('#caption').textContent=$('#full-title').textContent=v.title;
 $('#description').textContent=v.description;
 $('dialog .diff').href=github(v);
 const details=$('details');
 if(!dialog.open)details.open=false;
 details.scrollTop=0;
 for(const [id,i] of [['#older',index+1],['#newer',index-1]]){
  const button=$(id);
  button.disabled=!releases[i];
  button.title=button.disabled?'':version(releases[i])+'へ';
  button.onclick=()=>{
   history.replaceState(history.state,'',hash(releases[i]));
   show();
  };
 }
 if(!dialog.open)dialog.showModal();
 syncTitle();
 $('#loading').textContent='画面を準備しています…';
 const request=loading=new AbortController();
 try{
  const {html}=await readRelease(v.preview,request).catch(async error=>{
   // A tab left open across deployments may still refer to an old fixture.
   if(error.status!==404||loading!==request)throw error;
   const latest=await readRelease('index',request);
   const next=latest.find(row=>row.sha===v.sha)?.preview;
   if(!/^[a-f0-9]{24}$/.test(next)||next===v.preview||loading!==request)throw error;
   v.preview=next;
   return readRelease(next,request);
  });
  if(loading!==request)return;
  if(!html)throw Error('Missing preview');
  frame.srcdoc=html;
  frame.hidden=false;
  $('#loading').textContent='';
 }catch{
  if(loading!==request)return;
  $('#loading').textContent=navigator.onLine?'この版を開けませんでした。':'オフラインです。接続が戻ると再試行します。';
  retryPreview.hidden=false;
 }
}
async function start(){
 retry.hidden=true;
 status.textContent='変更履歴を読み込んでいます…';
 try{
  const data=await readRelease('index',new AbortController());
  if(!Array.isArray(data)||!data.length)throw Error('Missing releases');
  build(data);
 }catch{
  status.textContent=navigator.onLine?'変更履歴を取得できませんでした。':'オフラインです。接続が戻ると再試行します。';
  retry.hidden=false;
  return;
 }
 window.addEventListener('hashchange',show);
 show();
}
retry.onclick=start;
retryPreview.onclick=show;
$('#scenario').onchange=show;
window.addEventListener('online',()=>{
 if(!retry.hidden)start();
 else if(dialog.open&&!retryPreview.hidden)show();
});
start();

// Scenery is optional. Failed graphics or font requests must never block the list.
const canvas=$('.banner canvas');
import('../typography.js?v=34').then(({applyTypeface})=>{
 const key='toriw-test-v2:type';
 function update(){
  let choice='C';
  try{choice=localStorage.getItem(key)||choice}catch{}
  applyTypeface(choice);
 }
 update();
 window.addEventListener('storage',event=>{if(event.key===key||event.key===null)update()});
}).catch(()=>{});
Promise.all([import('../landscape.js?v=34'),import('../forecast.js?v=35')]).then(([{paint},{scenery}])=>{
 function draw(){
  const width=canvas.clientWidth,height=canvas.clientHeight;
  if(!width||!height)return;
  let weather;
  try{weather=JSON.parse(localStorage.getItem('toriw-test-v2:weather'))?.data}catch{}
  const {live,scene:{season}}=scenery(Date.now(),weather);
  window.applyAppearance(live.phase);
  const phase=document.documentElement.classList.contains('dark')?'night':'day';
  const {skyLayer}=paint(canvas,{sky:'sun',phase,season},width,height);
  const ctx=canvas.getContext('2d');
  ctx.resetTransform();
  ctx.globalCompositeOperation='destination-over';
  ctx.drawImage(skyLayer,0,0);
 }
 new ResizeObserver(draw).observe(canvas);
 window.addEventListener('storage',event=>{
  if(event.key==='toriw-test-appearance-v2'||event.key==='toriw-test-v2:weather'||event.key===null)draw();
 });
}).catch(()=>{});
