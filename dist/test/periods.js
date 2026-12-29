import {periodState} from '../assets/js/daybook.js';

const timePattern=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
const valid=slot=>timePattern.test(slot?.[0])&&timePattern.test(slot?.[1])&&slot[0]<slot[1];
export const hasTimes=slots=>slots.some(valid);

// During class we can trust the order of the subjects, even with blank time slots.
// During a break we know the next *start*, but an untimed lesson could come first.
export function periodHints(day,clock,slots){
 const lessons=day.lessons.filter(l=>l.subject?.trim());
 const times=slots.map(slot=>valid(slot)?slot:null);
 const {active,next}=periodState({lessons},clock,times);
 if(active){
  const following=lessons.find(l=>l.period>active)?.period;
  if(!following)return {active};
  return {active,next:following,untimed:!times[following-1]};
 }
 if(!next)return {};
 const ended=times.findLastIndex(slot=>slot&&slot[1]<=clock)+1;
 if(lessons.some(l=>l.period>ended&&l.period<next)){
  return {upcoming:next,start:times[next-1][0]};
 }
 return {next};
}

const hhmm=minutes=>String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');

// Never wrap a draft across midnight. Saving remains a separate explicit action.
export function draftTimes(start,duration,gap,count){
 if(!timePattern.test(start)||!Number.isInteger(duration)||duration<1||
    !Number.isInteger(gap)||gap<0||!Number.isInteger(count)||count<1)return null;
 const [hour,minute]=start.split(':').map(Number);
 const first=hour*60+minute;
 if(first+duration*count+gap*(count-1)>=1440)return null;
 return Array.from({length:count},(_,index)=>{
  const from=first+(duration+gap)*index;
  return [hhmm(from),hhmm(from+duration)];
 });
}
