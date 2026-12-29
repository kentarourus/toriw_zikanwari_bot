import test from 'node:test';
import assert from 'node:assert/strict';
import {locateLetter,assignLetter,letterStore} from '../dist/test/letters.js';

const first='2026-12-23',second='2026-12-24',third='2026-12-25';
const letter={id:'1',date:first,period:2,subject:'数学',text:'例題を見直す'};
const day=(key,...names)=>({key,lessons:names.map((subject,index)=>({period:index+1,subject}))});
const calendar={[first]:'classes',[second]:'classes',[third]:'classes'};
const math=day(second,'英語','数学\n第２教室');
const next=day(third,'数学');
const current={calendar,days:[math,next],fresh:true};

test('the addressee is the first normalized line, never a prefix or a related subject',()=>{
 const other=day(second,'数学B','数ⅡⅢ','数学研究');
 assert.equal(locateLetter(letter,[other],calendar).state,'waiting');
 assert.deepEqual(locateLetter({...letter,subject:'数学Ⅱ'},[day(second,'  数学ＩＩ\r\n講堂  ')],calendar),
  {state:'ready',date:second,period:1});
 assert.equal(locateLetter({...letter,subject:' '},[day(second,' ')],calendar).state,'waiting');
});
test('search after the source lesson by date and period, regardless of input order',()=>{
 const today=day(first,'数学','数学','英語','数学');
 assert.deepEqual(locateLetter(letter,[next,today,math],calendar),{state:'ready',date:first,period:4});
 assert.deepEqual(locateLetter(letter,[next,day(first,'数学','数学'),math],calendar),{state:'ready',date:second,period:2});
});
test('ignore calendar events and holidays even when they contain a subject',()=>{
 for(const kind of ['off','event']){
  assert.deepEqual(locateLetter(letter,[math,next],{...calendar,[second]:kind}),{state:'ready',date:third,period:1});
 }
});
test('an assignment can follow a move to another period of the same day until read',()=>{
 const routed=assignLetter(letter,current);
 assert.deepEqual(routed.target,{date:second,period:2});
 const moved=assignLetter(routed,{...current,days:[day(second,'','','','数学')]});
 assert.deepEqual(moved.target,{date:second,period:4});
 assert.equal(moved.text,letter.text);
 const archived={...routed,archived:true};
 assert.equal(assignLetter(archived,{...current,days:[day(second,'数学')]}),archived);
});
test('when the previous date vanishes, a new date requires explicit confirmation',()=>{
 const routed=assignLetter(letter,current);
 for(const context of [{days:[next]},{days:[math,next],liveKeys:[third]},{days:[day(second,'国語'),next]}]){
  assert.deepEqual(locateLetter(routed,context.days,calendar,context),
   {state:'choose',date:third,periods:[1],reason:'changed'});
  assert.equal(assignLetter(routed,{...current,...context}),routed);
 }
});
test('no silent delivery from a stale timetable or from history alone',()=>{
 const routed=assignLetter(letter,current);
 assert.equal(locateLetter(routed,[math,next],calendar,{fresh:false}).state,'waiting');
 assert.equal(locateLetter(routed,[math],calendar,{liveKeys:[]}).state,'waiting');
 assert.equal(assignLetter(routed,{...current,fresh:false}),routed);
});
test('duplicates or an unconfirmed day require a choice, tied to an exact subject and slot',()=>{
 const twice=day(second,'数学','数学');
 assert.deepEqual(locateLetter(letter,[twice],calendar),{state:'choose',date:second,periods:[1,2],reason:'multiple'});
 assert.equal(locateLetter(letter,[math],{}).state,'choose');
 const chosen={...letter,target:{date:second,period:2,manual:true}};
 assert.deepEqual(locateLetter(chosen,[twice],{}),{state:'ready',date:second,period:2});
 assert.equal(locateLetter(chosen,[day(second,'数学','英語')],{}).state,'choose');
});
test('storage is per class, temporary letters stay in memory, and deleting all clears the key',()=>{
 const data=new Map();
 const storage={getItem:key=>data.get(key)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 const box=letterStore('class-1',storage);
 const temp={...letter,id:'2',temporary:true,text:'端末に残さない'};
 box.commit([letter,temp]);
 assert.equal(box.items.length,2);
 assert.ok(!data.get('class-1').includes(temp.text));
 assert.deepEqual(letterStore('class-1',storage).items,[letter]);
 assert.deepEqual(letterStore('class-2',storage).items,[]);
 box.commit([]);
 assert.equal(data.size,0);
});
test('failed saves leave earlier letters untouched and allow temporary-only use',()=>{
 const previous=JSON.stringify([letter]);
 const storage={getItem:()=>previous,setItem(){throw Error('quota')}};
 const box=letterStore('local',storage);
 const item={...letter,id:'2'};
 assert.throws(()=>box.commit([letter,item]),/quota/);
 assert.deepEqual(box.items,[letter]);
 box.commit([letter,{...item,temporary:true}]);
 assert.equal(box.items.length,2);
 const blocked=letterStore('disabled',undefined);
 assert.equal(blocked.unavailable,true);
 blocked.commit([{...letter,temporary:true}]);
 assert.equal(blocked.items.length,1);
});
