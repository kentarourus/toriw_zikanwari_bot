// Only these fixed event names may leave the browser. No page/session identifiers.
export const metrics = Object.freeze({
 past:'過去の時間割',returnToday:'放課後に今日へ',tomorrow:'明日を選択',dateChange:'日付の変更',reviewOpen:'振り返りを開く',reviewCheck:'復習チェック操作',
 open:'試作画面を表示', schedule:'時間割タブ', news:'連絡事項タブ', links:'リンクタブ',
 swipe:'スワイプ切替', back:'3秒以内に元のタブへ', today:'今日を選択', other:'別の日を選択',
 plan:'予定から連絡を開く', expand:'連絡を展開', refresh:'手動更新', repeat:'30秒以内に再更新',
 fast:'読込2秒未満', medium:'読込2〜5秒', slow:'読込5秒以上', fallback:'保存内容を表示', error:'読込失敗',
 weather:'天気を開く', preview:'景色を変更', reset:'景色を自動に戻す', retry:'天気を再取得',
 palette:'配色メニュー', dark:'ダーク表示に変更', light:'ライト表示に変更',
 green:'深緑を選択', wine:'臙脂を選択', navy:'紺を選択',
 fontA:'書体A',fontB:'書体B',fontC:'書体C',fontD:'書体D',fontE:'書体E',fontsystem:'標準書体'
});
export function eventURL(code){
 if(!Object.hasOwn(metrics,code))return null;
 return 'https://toriw-zikanwari-bot.goatcounter.com/count?e=true&ns=true&p=twtest1-'+code;
}
const key='toriw-test-consent-v1';
const pending=new Set(),sent=new Set();
let previous=null,refreshed=null;
function consent(){
 try{return localStorage.getItem(key)==='yes'&&navigator.globalPrivacyControl!==true&&navigator.doNotTrack!=='1'}
 catch{return false}
}
export function mark(code){
 if(consent()&&Object.hasOwn(metrics,code)&&!sent.has(code))pending.add(code);
}
export function switched(from,to,swipe){
 if(!consent()||from===to)return;
 const now=performance.now();
 if(previous?.from===to&&previous.to===from&&now-previous.at<3000)mark('back');
 previous={from,to,at:now};
 mark(to==='related-links'?'links':to);
 if(swipe)mark('swipe');
}
function flush(){
 if(!consent()||!navigator.onLine||location.hostname!=='kentarourus.github.io'||
    !/^\/toriw_zikanwari_bot\/test\/(index\.html)?$/.test(location.pathname))return;
 // Discard order and repetitions. At most one count per category per page load.
 const batch=[...pending];pending.clear();
 while(batch.length){
  const [code]=batch.splice(Math.floor(Math.random()*batch.length),1);
  sent.add(code);
  fetch(eventURL(code),{mode:'no-cors',credentials:'omit',referrerPolicy:'no-referrer',
   redirect:'error',cache:'no-store',keepalive:true}).catch(()=>{});
 }
}
function init(){
 const toggle=document.getElementById('usage-toggle');
 const status=document.getElementById('usage-status');
 function sync(){
  pending.clear();sent.clear();previous=null;refreshed=null;
  toggle.disabled=navigator.globalPrivacyControl===true||navigator.doNotTrack==='1';
  toggle.checked=consent();
  status.textContent=toggle.disabled?'ブラウザの設定により停止中':toggle.checked?'協力中':'オフ';
  mark('open');
 }
 toggle.onchange=()=>{
  try{localStorage.setItem(key,toggle.checked?'yes':'no')}catch{toggle.checked=false}
  sync();
 };
 sync();
 window.addEventListener('storage',e=>{if(e.key===key||e.key===null)sync()});
 document.addEventListener('click',e=>{
  if(!consent()||!e.isTrusted)return;
  const el=e.target.closest('button,summary');
  if(!el)return;
  if(el.closest('#days'))mark(el.classList.contains('is-today')?'today':'other');
  if(el.closest('#notice-content')&&el.matches('summary')&&!el.parentElement.open)mark('expand');
  if(el.id==='refresh'){
   const now=performance.now();
   if(refreshed!==null&&now-refreshed<30000)mark('repeat');
   refreshed=now;
  }
  if(['refresh','plan','palette','retry'].includes(el.id))mark(el.id);
  if(el.id==='forecast')mark('weather');
  if(el.id==='auto')mark('reset');
  if(el.id==='theme')mark(document.documentElement.classList.contains('dark')?'light':'dark');
  if(el.closest('#colors'))mark(el.dataset.color||'font'+el.dataset.font);
 },true);
 document.getElementById('selectors').addEventListener('change',e=>{if(e.isTrusted)mark('preview')});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
 window.addEventListener('pagehide',flush);
 setInterval(flush,60000);
}
if(typeof document!=='undefined')init();
