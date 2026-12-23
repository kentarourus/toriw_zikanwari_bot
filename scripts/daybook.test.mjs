import {test} from 'node:test';
import assert from 'node:assert/strict';
import {merge,choose,shift,periodState} from '../dist/assets/js/daybook.js';
const today='2026-12-25',prefs={start:'auto',cutoff:'16:00'};
const days=Array.from({length:12},(_,i)=>({key:shift(today,i-8),weekday:'金土日月'[(i+4)%4],lessons:[{period:1,subject:[9,10].includes(i)?'':'数学'}],capturedAt:'2026-12-25T00:00:00Z'}));
test('history includes 7 days, today and 3 future days, latest data wins',()=>{
 const replacement={...days[8],capturedAt:'2026-12-25T01:00:00Z'};
 const result=merge(today,[replacement],days);
 assert.equal(result.length,11);assert.equal(result[7],replacement);
 assert.equal(shift('2027-01-01',-1),'2026-12-31');
});
test('skip empty weekend after cutoff, respect manual selection',()=>{
 assert.equal(choose(days,today,'15:59',prefs),days[8]);
 assert.equal(choose(days,today,'16:00',prefs),days[11]);
 assert.equal(choose(days,today,'20:00',prefs,today),days[8]);
 assert.equal(choose(days,today,'20:00',{...prefs,start:'today'}),days[8]);
});
test('highlight only configured periods and respect breaks',()=>{
 const day={lessons:[{period:1,subject:'A'},{period:2,subject:'B'}]};
 const slots=[['08:45','09:30'],['09:40','10:25']];
 assert.deepEqual(periodState(day,'08:45',slots),{active:1,next:2});
 assert.deepEqual(periodState(day,'09:30',slots),{active:undefined,next:2});
 assert.deepEqual(periodState(day,'08:45',[]),{active:undefined,next:undefined});
});
