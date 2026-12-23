import {parseDays,tokyoDateKey} from './timetable-dates.js?v=3';
import {legendFrom} from './colors.js';
export function shift(key,n){
 return new Date(Date.parse(key)+86400000*n).toISOString().slice(0,10);
}
export function collect(data){
 const legend=legendFrom(data);
 return parseDays(data.sheets['時間割'],{referenceDate:data.capturedAt}).map(d=>({
  ...d,legend,capturedAt:data.capturedAt,
  lessons:d.lessons.map(l=>({...l,style:data.formats?.['時間割']?.[String.fromCharCode(65+d.columnIndex)+(l.period+5)]}))
 }));
}
export function merge(today,...groups){
 const map=new Map();
 const min=shift(today,-7),max=shift(today,3);
 for(const day of groups.flat()){
  if(!day?.key||day.key<min||day.key>max||!Array.isArray(day.lessons)||!Number.isFinite(Date.parse(day.capturedAt)))continue;
  const old=map.get(day.key);
  if(!old||Date.parse(old.capturedAt)<=Date.parse(day.capturedAt))map.set(day.key,day);
 }
 return [...map.values()].sort((a,b)=>a.key.localeCompare(b.key));
}
export function choose(days,today,clock,prefs,manual){
 const current=days.find(d=>d.key===today);
 const later=days.filter(d=>d.key>today);
 const next=later.find(d=>d.lessons.some(l=>l.subject))||later.find(d=>!/[土日]/.test(d.weekday))||current||later[0];
 const after=prefs.start==='next'||(prefs.start==='auto'&&clock>=prefs.cutoff);
 return days.find(d=>d.key===manual)||(after?next:current)||current||next||days.at(-1);
}
export function periodState(day,clock,slots){
 let active,next;
 for(const l of day.lessons){
  if(!l.subject)continue;
  const times=slots[l.period-1];
  if(!times?.[0]||!times[1])continue;
  if(times[0]<=clock&&clock<times[1])active=l.period;
  if(!next&&times[0]>clock)next=l.period;
 }
 return {active,next};
}
