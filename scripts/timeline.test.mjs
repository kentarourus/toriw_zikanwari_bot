import test from 'node:test';
import assert from 'node:assert/strict';
import {timelineFor,timelineAt,nearBoundary,venueFor} from '../dist/test/timeline.js';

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

test('only display the classroom belonging to a clearly labeled grade',()=>{
 assert.equal(venueFor('1年：体育館　2年：講堂　3年：教室','2'),'講堂');
 assert.equal(venueFor('１年生：教室、２年生 → 第２体育館','2'),'第2体育館');
 const multi='Ⅰ年：体育館　　２年：講堂　　３年：音楽ホール　教室';
 assert.equal(venueFor(multi,1),'体育館');
 assert.equal(venueFor(multi,2),'講堂');
 assert.equal(venueFor(multi,3),'');
});

test('retain the original note if ambiguous or more than just venues',()=>{
 for(const note of ['2年：講堂','1年：体育館　3年：講堂','2年：教室　2年：講堂',
  '1年：体育館　2年：講堂（集合は教室）','1年：体育館　2年：講堂\n持ち物は筆記用具']){
  assert.equal(venueFor(note,'2'),'');
 }
});
