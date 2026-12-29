import {parseDays} from './timetable-dates.js?v=3';
import {shift} from '../assets/js/daybook.js';

// 2-3, 2026-12-29 連絡!C4. Only explicitly confirmed dates belong here.
// Other supported values are "classes" and "event". No weekday inference.
export const kinds=Object.freeze(Object.fromEntries(
 Array.from({length:9},(_,i)=>[shift('2026-12-29',i),'off'])
));
export function noticeDay(raw){
 const match=String(raw??'').trim().match(/^(\d{4})年(\d{1,2})月(\d{1,2})日/);
 if(!match)return null;
 const [,year,m,d]=match;
 const key=year+'-'+m.padStart(2,'0')+'-'+d.padStart(2,'0');
 if(!Number.isFinite(Date.parse(key))||shift(key,0)!==key)return null;
 return {key,label:Number(m)+'月'+Number(d)+'日'};
}

const input=day=>day.lessons.some(l=>l.subject?.trim());
export function decideSchedule({today,clock,prefs,manual,archive,live,calendar=kinds}){
 const byDay=new Map();
 const first=shift(today,-Number(prefs.history));
 for(const day of [...archive,...live]){
  if(day.key<first)continue;
  const existing=byDay.get(day.key);
  if(!existing||Date.parse(existing.capturedAt)<=Date.parse(day.capturedAt))byDay.set(day.key,day);
 }
 const days=[...byDay.values()].sort((a,b)=>a.key.localeCompare(b.key));
 // Holiday and event notes can occupy lesson cells. Exclude them only from suggestions.
 const later=days.filter(d=>d.key>today&&calendar[d.key]!=='off'&&calendar[d.key]!=='event'&&input(d));
 const next=later.find(d=>calendar[d.key]==='classes');
 const seek=prefs.start==='next'||(prefs.start==='auto'&&clock>=prefs.cutoff);
 const selected=byDay.get(manual);
 const chosen=selected||(seek&&next)||byDay.get(today)||next||days.find(d=>d.key>today)||days.at(-1);
 const pending=Boolean(!selected&&seek&&!next);
 const candidate=later[0]??null;
 return {days,chosen,pending,kind:calendar[chosen?.key]||'unknown',
  candidate:pending&&candidate!==chosen?candidate:null};
}

export function scheduleOK(data){
 try{
  return Number.isFinite(Date.parse(data?.capturedAt))&&Array.isArray(data?.sheets?.['時間割'])&&
   parseDays(data.sheets['時間割'],{referenceDate:data.capturedAt}).length>0;
 }catch{return false}
}
export function noticesOK(data){
 const rows=data?.sheets?.['連絡'];
 return Number.isFinite(Date.parse(data?.capturedAt))&&Array.isArray(rows)&&rows.every(Array.isArray)&&
  rows.some(row=>row.some(v=>String(v??'').trim()))&&String(rows[0]?.[0]??'').trim()!=='#REF!';
}
export function newest(candidates,valid){
 return candidates.filter(valid).sort((a,b)=>Date.parse(b.capturedAt)-Date.parse(a.capturedAt))[0]??null;
}
export function scheduleStore(){
 const path=new URL(document.body.dataset.snapshot,location.href).pathname;
 return 'test:v2:book:'+path.replace(/([^/]+\.json)$/,'history-$1');
}
