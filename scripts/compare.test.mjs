import test from 'node:test';
import assert from 'node:assert/strict';
import {timelineFor,timelineAt,nearBoundary} from '../dist/test/timeline.js';
import {classDay,schoolEnd,sharedEnd} from '../dist/test/after-school.js';

const key='2026-12-23';
const day={key,kind:'classes',lessons:[
 {period:1,subject:'国語'},
 {period:2,subject:'数学'},
 {period:3,subject:'学年集会\n2年は講堂'},
 {period:4,subject:'　'}
]};
const slots=[['09:00','09:50'],['11:10','12:00'],['12:45','13:35']];

test('予行で指を離したときだけ、近い授業の開始・終了に合わせる',()=>{
 const track=timelineFor(day,slots);
 assert.equal(nearBoundary(track,543),540);
 assert.equal(nearBoundary(track,589),590);
 assert.equal(nearBoundary(track,743),743);
 assert.equal(nearBoundary(timelineFor(day,[]),1),1);
});

test('予行は授業日の登録されたコマだけを使う',()=>{
 for(const kind of ['off','event','unknown',undefined])assert.equal(timelineFor({...day,kind},slots),null);
 assert.equal(timelineFor({...day,lessons:[]},slots),null);
 const track=timelineFor(day,slots);
 assert.deepEqual(track.stops,[540,670,765,815]);
 assert.equal(timelineAt(track,540).title,'1限　国語');
 assert.equal(timelineAt(track,590).title,'休み時間');
 assert.equal(timelineAt(track,720).title,'昼の休み時間');
 assert.equal(timelineAt(track,764).detail,'次は 12:45　3限　学年集会 · 2年は講堂');
 assert.equal(timelineAt(track,765).title,'3限　学年集会 · 2年は講堂');
 assert.equal(timelineAt(track,815).title,'放課後');
});

test('時刻の欠落・重複・不正値があれば、架空の時刻を使わず時限で止める',()=>{
 for(const missing of [[],[slots[0],null,slots[2]],[slots[0],['09:49','10:10'],slots[2]],
  [slots[0],slots[1],['13:00','25:60']]]){
  const track=timelineFor(day,missing);
  assert.deepEqual(track.stops,[0,1,2,3]);
  assert.equal(timelineAt(track,1).title,'2限　数学');
  assert.equal(timelineAt(track,1).time,'');
  assert.equal(timelineAt(track,3).title,'放課後');
 }
 const track=timelineFor({...day,lessons:[day.lessons[0],day.lessons[2]]},[]);
 assert.equal(timelineAt(track,1).title,'3限　学年集会 · 2年は講堂');
});

test('両方が授業日かつ時程が有効な場合だけ遅い方の終了時刻を示す',()=>{
 const left=schoolEnd(day,slots);
 const shorter={...day,lessons:day.lessons.slice(0,2)};
 const right=schoolEnd(shorter,slots);
 assert.equal(left.period,3);
 assert.equal(right.period,2);
 assert.equal(sharedEnd(left,right),815);
 assert.equal(sharedEnd(right,left),815);
 assert.equal(sharedEnd(left,schoolEnd(shorter,[])),null);
 assert.equal(sharedEnd(left,schoolEnd({...day,kind:'unknown'},slots)),null);
 assert.equal(sharedEnd(left,null),null);
});

test('休業の文字断片、行事、空欄を最終授業として数えない',()=>{
 for(const kind of ['off','event'])assert.equal(schoolEnd({...day,kind},slots),null);
 for(const values of [[],['　'],['1組元','日'],['元','日'],['２年生']]){
  const lessons=values.map((subject,i)=>({period:i+1,subject}));
  assert.equal(schoolEnd({lessons},slots),null);
 }
});

test('選択日だけを照合し、更新で消えたコマを古い履歴で復活させない',()=>{
 const past={...day,capturedAt:'2026-12-22T00:00:00Z'};
 const sheet=Array.from({length:13},()=>[]);
 sheet[2][3]='12月23日';
 sheet[4][3]='水';
 const snapshot={sheets:{時間割:sheet},capturedAt:'2026-12-23T00:00:00Z'};
 assert.equal(classDay('2026-12-24',snapshot,[past]),undefined);
 assert.equal(classDay(key,null,[past]),past);
 assert.equal(classDay(key,snapshot,[past]).capturedAt,snapshot.capturedAt);
 assert.equal(schoolEnd(classDay(key,snapshot,[past]),slots),null);
});
