// The forecast timestamps are already in Japan time. Never apply the
// device's timezone or use the download time as the forecast's clock.
const hourMs=3600000;
export const jst=ms=>new Date(ms+9*hourMs).toISOString().slice(0,16);
const names={sun:'晴れ',cloud:'曇り',rain:'雨',snow:'雪',fog:'霧',storm:'雷雨'};

export function kind(code){
 if(!Number.isFinite(code))return '';
 if(code>=95)return 'storm';
 if(code>=71&&code<=77||code===85||code===86)return 'snow';
 if(code>=51)return 'rain';
 if(code>=45)return 'fog';
 return code>=2?'cloud':'sun';
}

export function summary(code,temp){
 return (names[kind(code)]||'—')+' '+(Number.isFinite(temp)?Math.round(temp)+'°C':'—');
}

function timeOfDay(time,daily){
 const i=Array.isArray(daily?.time)?daily.time.indexOf(time.slice(0,10)):-1;
 const minutes=s=>Number(s.slice(11,13))*60+Number(s.slice(14,16));
 const solar=(key,fallback)=>{
  const value=daily?.[key]?.[i];
  return typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(value)?minutes(value):fallback;
 };
 const t=minutes(time),rise=solar('sunrise',6*60),set=solar('sunset',18*60);
 return t<rise-40||t>=set+40?'night':t<rise+85?'dawn':t>=set-85?'dusk':'day';
}

export function scenery(now,data,choice={}){
 const time=jst(now);
 const sky=kind(data?.current?.weather_code);
 const phase=timeOfDay(time,data?.daily);
 const season=['winter','spring','summer','autumn'][Math.floor(Number(time.slice(5,7))%12/3)];
 return {
  live:{sky,phase,hour:Number(time.slice(11,13))},
  scene:{sky:choice.sky||sky,phase:choice.phase||phase,season:choice.season||season}
 };
}

export function forecastFor(hourly,now){
 const time=jst(now);
 const today=time.slice(0,10);
 const tomorrow=jst(now+24*hourMs).slice(0,10);
 const prob=i=>{
  const p=hourly.precipitation_probability[i];
  return Number.isFinite(p)?p+'%':'—';
 };
 // A gap in the hourly series must not turn a later observation into
 // a prediction for the next hour.
 const next=jst(now+hourMs).slice(0,13)+':00';
 const i=hourly.time.indexOf(next);
 const rain=i<0||prob(i)==='—'?'':(next.startsWith(today)?'':'明日')+Number(next.slice(11,13))+'時の降水確率 '+prob(i);
 const slots=[];
 for(const date of [today,tomorrow]){
  for(const h of [16,17,18]){
   const target=date+'T'+h+':00';
   if(target<=time)continue;
   const index=hourly.time.indexOf(target);
   if(index<0)continue;
   slots.push(date.slice(5).replace('-','/')+' '+h+'時\n'+summary(hourly.weather_code[index],hourly.temperature_2m[index])+'\n降水 '+prob(index));
  }
  if(slots.length)break;
 }
 return {rain,slots};
}
