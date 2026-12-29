import {test} from 'node:test';
import assert from 'node:assert/strict';
import {comparePreparation,prepareDay} from '../dist/test/preparation.js';

const key='2026-12-23';
const day=(...names)=>({key,kind:'classes',lessons:names.map((subject,i)=>({period:i+1,subject}))});
const original=day('国語','英語\n第2教室','数学');
const baseline=prepareDay('2-3',original);
const fresh=day=>({day,days:[day],fresh:true,liveKeys:[key]});
const check=(next,kit)=>comparePreparation('2-3',baseline,fresh(next),kit);

test('an explicit copy remains fixed during automatic changes and reloads',()=>{
 const input=structuredClone(original);
 const copy=prepareDay('2-3',input);
 input.lessons[1].subject='体育';
 const stored=JSON.parse(JSON.stringify(copy));
 assert.equal(comparePreparation('2-3',stored,fresh(input)).state,'changed');
 assert.equal(comparePreparation('2-3',stored,fresh(original)).state,'same');
 assert.deepEqual(stored,baseline);
 assert.equal(prepareDay('2-3',day(' ',' ')),null);
 assert.equal(prepareDay('2-3',{...original,kind:'off'}),null);
 assert.equal(prepareDay('2-3',{...original,kind:'event'}),null);
});
test('never compare other classes or substitute another date or a stale copy',()=>{
 const alt={...original,key:'2026-12-24'};
 assert.equal(comparePreparation('2-1',baseline,fresh(original)).state,'none');
 assert.equal(check(alt).state,'other');
 assert.equal(comparePreparation('2-3',baseline,{...fresh(alt),days:[original,alt],liveKeys:[alt.key]}).state,'missing');
 assert.equal(comparePreparation('2-3',baseline,{...fresh(original),liveKeys:[]}).state,'missing');
 assert.equal(comparePreparation('2-3',baseline,{day:null,fresh:false}).state,'stale');
 assert.equal(comparePreparation('2-3',baseline,{...fresh(original),fresh:false}).state,'stale');
});
test('compare by period, including a changed room, removed final slot and extra period',()=>{
 const reordered={...original,lessons:[...original.lessons].reverse()};
 assert.equal(check(reordered).state,'same');
 const update=check(day('国語','英語\n講堂','','化学'));
 assert.deepEqual(update.changes,[
  {period:2,was:'英語\n第2教室',now:'英語\n講堂'},
  {period:3,was:'数学',now:''},
  {period:4,was:'',now:'化学'}
 ]);
 assert.deepEqual(check(day('国語','英語\n第2教室')).changes,[{period:3,was:'数学',now:''}]);
});
test('show only registered new items; keep missing mappings explicit',()=>{
 const kit=new Map([['体育','体操服、タオル'],['国語','辞書'],['水泳','タオル,ゴーグル']]);
 const changed=check(day('体育\n体育館','水泳','数学'),kit);
 assert.deepEqual(changed.added,['体操服','タオル','ゴーグル']);
 assert.equal(changed.partial,true);
 assert.deepEqual(check(day('体育'),new Map()).added,[]);
 assert.deepEqual(check(day('数学B'),new Map([['数学','定規']])).added,[]);
});
test('swapping or duplicating periods, or sharing equipment, adds nothing',()=>{
 const kit=new Map([['国語','辞書'],['英語','辞書'],['数学','定規'],['算数','定規']]);
 const swapped=check(day('数学','国語','英語\n第2教室'),kit);
 assert.equal(swapped.changes.length,3);
 assert.deepEqual(swapped.added,[]);
 assert.equal(swapped.partial,false);
 assert.deepEqual(check(day('数学','数学','算数'),kit).added,[]);
});
