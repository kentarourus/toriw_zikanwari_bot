const $=id=>document.getElementById(id);
const key='toriw-test-v2:weather';
const interval=30*60000;
const fields=['sky','phase','season'].map($);
const names={sun:'晴れ',cloud:'曇り',rain:'雨',snow:'雪',fog:'霧',storm:'雷雨'};
function kind(code){
 if(!Number.isFinite(code))return '';
 if(code>=95)return 'storm';
 if(code>=71&&code<=77||code===85||code===86)return 'snow';
 if(code>=51)return 'rain';
 if(code>=45)return 'fog';
 return code>=2?'cloud':'sun';
}
const jst=ms=>new Date(ms+9*3600000).toISOString().slice(0,16);
const temp=v=>Number.isFinite(v)?Math.round(v)+'°C':'—';
let saved,failed=false,busy=false,lastTry=0;
function valid(data){
 return kind(data?.current?.weather_code)&&Number.isFinite(data.current.temperature_2m)&&
 ['time','temperature_2m','precipitation_probability','weather_code'].every(k=>Array.isArray(data.hourly?.[k]));
}
try{
 const stored=JSON.parse(localStorage.getItem(key));
 if(valid(stored?.data)&&Number.isFinite(stored.at))saved=stored;
}catch{}
function timeOfDay(time,data){
 const day=data?.daily;
 const i=day?.time?.indexOf(time.slice(0,10));
 const sunrise=day?.sunrise?.[i]?.slice(11)||'06:00';
 const sunset=day?.sunset?.[i]?.slice(11)||'18:00';
 const minutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3,5));
 const t=minutes(time.slice(11)),rise=minutes(sunrise),set=minutes(sunset);
 return t<rise-40||t>=set+40?'night':t<rise+85?'dawn':t>=set-85?'dusk':'day';
}
export function conditions(){
 const now=jst(Date.now());
 const season=['winter','spring','summer','autumn'][Math.floor(Number(now.slice(5,7))%12/3)];
 return {
  sky:$('sky').value||kind(saved?.data.current.weather_code)||'',
  phase:$('phase').value||timeOfDay(now,saved?.data),
  season:$('season').value||season
 };
}
function render(){
 const data=saved?.data;
 const stale=failed||!navigator.onLine||Date.now()-saved?.at>=interval;
 const preview=fields.some(f=>f.value);
 const current=data?names[kind(data.current.weather_code)]+' '+temp(data.current.temperature_2m):'';
 $('forecast').querySelector('span').textContent=data?(stale?'前回 ':'')+current:'学校の天気';
 $('current').textContent=data?(stale?'前回の予報　':'現在　')+current:busy?'取得中…':'天気を取得できませんでした';
 $('stamp').textContent=data?(stale?'保存済み · ':'')+jst(saved.at).slice(5).replace('-','/').replace('T',' ')+' 取得':'未取得';
 $('retry').disabled=busy;
 $('auto').disabled=!preview;
 $('hours').replaceChildren();
 if(!data)return;
 const base=jst(saved.at);
 const date=jst(saved.at+(base.slice(11,13)>='18'?86400000:0)).slice(0,10);
 const hourly=data.hourly;
 const next=hourly.time.findIndex(t=>t>base);
 const prob=i=>Number.isFinite(hourly.precipitation_probability[i])?hourly.precipitation_probability[i]+'%':'—';
 if(next>=0)$('current').textContent+='　降水確率 '+prob(next);
 for(const h of [16,17,18]){
  const i=hourly.time.indexOf(date+'T'+h+':00');
  if(i<0)continue;
  const cell=document.createElement('span');
  cell.textContent=date.slice(5).replace('-','/')+' '+h+'時\n'+(names[kind(hourly.weather_code[i])]||'—')+' '+temp(hourly.temperature_2m[i])+'\n降水 '+prob(i);
  $('hours').append(cell);
 }
}
export function startForecast(draw){
 const previewKey='toriw-test-v2:scenery:'+document.body.dataset.sheetId;
 try{
  const saved=JSON.parse(localStorage.getItem(previewKey));
  for(const f of fields){
   if([...f.options].some(o=>o.value===saved?.[f.id]))f.value=saved[f.id];
  }
 }catch{}
 let applied=fields.map(f=>f.value);
 function saveScene(){
  applied=fields.map(f=>f.value);
  try{
   if(fields.some(f=>f.value)){
    localStorage.setItem(previewKey,JSON.stringify(Object.fromEntries(fields.map(f=>[f.id,f.value]))));
   }else localStorage.removeItem(previewKey);
  }catch{}
  $('weather').close();
 }
 function update(){render();draw()}
 async function refresh(force=false){
  if(busy)return;
  if(!force&&(Date.now()-saved?.at<interval||Date.now()-lastTry<60000)){update();return}
  lastTry=Date.now();busy=true;render();
  try{
   const response=await fetch('https://api.open-meteo.com/v1/forecast?latitude=35.508&longitude=134.24&current=temperature_2m,weather_code&hourly=precipitation_probability,temperature_2m,weather_code&daily=sunrise,sunset&timezone=Asia%2FTokyo&forecast_days=2',{cache:'no-store',signal:AbortSignal.timeout(9000)});
   if(!response.ok)throw Error();
   const data=await response.json();
   if(!valid(data))throw Error();
   saved={data,at:Date.now()};failed=false;
   try{localStorage.setItem(key,JSON.stringify(saved))}catch{}
  }catch{failed=true}
  finally{busy=false;update()}
 }
 $('forecast').onclick=()=>{$('weather').showModal();update()};
 $('show').onclick=saveScene;
 $('dismiss').onclick=()=>$('weather').close();
 $('weather').onclose=()=>{fields.forEach((f,i)=>f.value=applied[i]);update()};
 $('auto').onclick=()=>{fields.forEach(f=>f.value='');update()};
 fields.forEach(f=>f.onchange=update);
 $('retry').onclick=()=>refresh(true);
 window.addEventListener('online',()=>refresh(true));
 window.addEventListener('offline',update);
 const tick=()=>{if(!document.hidden)refresh()};
 document.addEventListener('visibilitychange',tick);
 setInterval(tick,60000);
 refresh();
}
