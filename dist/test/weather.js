import {forecastFor,jst,kind,scenery,summary} from './forecast.js?v=35';

const $=id=>document.getElementById(id);
const key='toriw-test-v2:weather';
const interval=30*60000;
const fields=['sky','phase','season'].map($);
let saved,failed=false,busy=false,lastTry=0;
function valid(data){
 return kind(data?.current?.weather_code)&&Number.isFinite(data.current.temperature_2m)&&
 ['time','temperature_2m','precipitation_probability','weather_code'].every(k=>Array.isArray(data.hourly?.[k]));
}
try{
 const stored=JSON.parse(localStorage.getItem(key));
 if(valid(stored?.data)&&Number.isFinite(stored.at)&&stored.at>0&&stored.at<=Date.now())saved=stored;
}catch{}
export function conditions(){
 return scenery(Date.now(),saved?.data,{sky:$('sky').value,phase:$('phase').value,season:$('season').value});
}
function render(){
 const now=Date.now();
 const data=saved?.data;
 const stale=failed||!navigator.onLine||now-saved?.at>=interval;
 const preview=fields.filter(f=>f.value).map(f=>f.selectedOptions[0].textContent);
 const note=$('scene-note');
 note.hidden=!preview.length;
 note.textContent=preview.length?'景色のみ'+preview.join('・'):'';
 const current=data?summary(data.current.weather_code,data.current.temperature_2m):'';
 $('forecast').querySelector('span').textContent=data?(stale?'前回 ':'')+current:'学校の天気';
 $('current').textContent=data?(stale?'前回の予報　':'現在　')+current:busy?'取得中…':'天気を取得できませんでした';
 $('stamp').textContent=data?(stale?'保存済み · ':'')+jst(saved.at).slice(5).replace('-','/').replace('T',' ')+' 取得':'未取得';
 $('retry').disabled=busy;
 $('auto').disabled=!preview.length;
 $('hours').replaceChildren();
 if(!data)return;
 const {rain,slots}=forecastFor(data.hourly,now);
 if(rain){
  const label=document.createElement('small');
  label.textContent=rain;
  $('current').append(label);
 }
 for(const slot of slots){
  const cell=document.createElement('span');
  cell.textContent=slot;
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
  if(busy){update();return}
  if(!force&&(Date.now()-saved?.at<interval||Date.now()-lastTry<60000)){update();return}
  lastTry=Date.now();busy=true;update();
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
 $('forecast').onclick=()=>{$('weather').showModal();refresh()};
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
