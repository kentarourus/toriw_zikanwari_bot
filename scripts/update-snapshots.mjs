import fs from 'node:fs/promises';
import {readWorkbook} from '../src/workbook.js';
import {parseDays} from '../dist/assets/js/timetable-dates.js';

const classes=JSON.parse(await fs.readFile(new URL('../config/classes.json',import.meta.url),'utf8'));
const results=await Promise.allSettled(classes.map(async item=>{
  const response=await fetch(`https://docs.google.com/spreadsheets/d/${item.sheetId}/export?format=xlsx&_=${Date.now()}`,{
    cache:'no-store',signal:AbortSignal.timeout(20000)
  });
  if(!response.ok)throw new Error(`${item.id}: ${response.status}`);
  const data=readWorkbook(await response.arrayBuffer());
  const rows=data.sheets['時間割'];
  const headers=rows[2]?.slice(3).filter(value=>String(value??'').trim())??[];
  if(!headers.length||parseDays(rows,{referenceDate:data.capturedAt}).length!==headers.length)throw new Error(`${item.id}: inconsistent date headers; previous snapshot preserved`);
  await fs.writeFile(new URL(`../${item.snapshot}`,import.meta.url),JSON.stringify(data));
  console.log(`${item.id}: snapshot updated`);
}));
const failures=results.flatMap((result,index)=>result.status==='rejected'?[new Error(`${classes[index].id}: ${result.reason.message}`)]:[]);
if(failures.length)throw new AggregateError(failures,'Some class snapshots could not be refreshed; their previous files were preserved.');
