import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {collect,merge} from '../dist/assets/js/daybook.js';
import {tokyoDateKey} from '../dist/assets/js/timetable-dates.js';
const today=tokyoDateKey();
for(const id of fs.readdirSync('dist/classes').filter(id=>/^\d-\d$/.test(id))){
 const file='dist/data/'+id+'.json';
 const out='dist/data/history-'+id+'.json';
 let days=fs.existsSync(out)?JSON.parse(fs.readFileSync(out)): [];
 function add(data){
  const rows=collect(data);
  if(rows.length)days=merge(today,days,rows.filter(d=>d.key<=tokyoDateKey(new Date(data.capturedAt))));
 }
 if(process.argv.includes('--backfill')){
  const log=execFileSync('git',['log','--since=10 days ago','--format=%H','--',file],{encoding:'utf8'});
  const seen=new Set();
  for(const sha of log.trim().split(/\s+/).filter(Boolean)){
   const data=JSON.parse(execFileSync('git',['show',sha+':'+file]));
   const date=tokyoDateKey(new Date(data.capturedAt));
   if(seen.has(date))continue;
   add(data);
   if(days.some(d=>d.key===date))seen.add(date);
  }
 }
 add(JSON.parse(fs.readFileSync(file)));
 fs.writeFileSync(out,JSON.stringify(days,null,2)+'\n');
 console.log(id,days.map(d=>d.key+':'+d.lessons.filter(l=>l.subject).length).join(' '));
}
