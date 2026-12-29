import test from 'node:test';
import assert from 'node:assert/strict';
import {forecastFor,scenery} from '../dist/test/forecast.js';

const today='2026-12-31',tomorrow='2027-01-01';
const at=(time,date=today)=>Date.parse(date+'T'+time+':00+09:00');
const hourly={
 time:[today+'T16:00',today+'T17:00',today+'T18:00',today+'T19:00',
       tomorrow+'T00:00',tomorrow+'T16:00',tomorrow+'T17:00',tomorrow+'T18:00'],
 weather_code:[0,1,2,3,3,51,61,71],
 temperature_2m:[11,10,9,8,6,5,4,3],
 precipitation_probability:[0,5,30,40,55,60,65,70]
};

test('絵を雪の夜に変えても、実際の天気と本文の時間帯は昼のまま',()=>{
 const data={current:{weather_code:0}};
 const {scene,live}=scenery(at('12:15'),data,{phase:'night',sky:'snow',season:'spring'});
 assert.deepEqual(scene,{sky:'snow',phase:'night',season:'spring'});
 assert.deepEqual(live,{sky:'sun',phase:'day',hour:12});
 assert.deepEqual(scenery(at('12:15'),data).scene,{sky:'sun',phase:'day',season:'winter'});
});

test('夜に昼の絵を選んでも自動明度は現地の日の入りと日本時間に従う',()=>{
 const daily={time:[today,tomorrow],sunrise:[today+'T07:15',tomorrow+'T07:16'],
              sunset:[today+'T17:00',tomorrow+'T17:01']};
 assert.equal(scenery(at('17:39'),{daily}).live.phase,'dusk');
 assert.equal(scenery(at('17:40'),{daily},{phase:'day'}).live.phase,'night');
 assert.equal(scenery(at('06:35',tomorrow),{daily}).live.phase,'night');
 assert.equal(scenery(at('06:36',tomorrow),{daily}).live.phase,'dawn');
 assert.equal(scenery(at('06:36',tomorrow)).live.phase,'dawn');
});

test('同じ保存データでも、開き直した時刻で次の正時と下校枠を更新する',()=>{
 const early=forecastFor(hourly,at('15:45'));
 assert.equal(early.rain,'16時の降水確率 0%');
 assert.equal(early.slots.length,3);
 const before=forecastFor(hourly,at('17:55'));
 assert.equal(before.rain,'18時の降水確率 30%');
 assert.deepEqual(before.slots,['12/31 18時\n曇り 9°C\n降水 30%']);
 const after=forecastFor(hourly,at('18:10'));
 assert.equal(after.rain,'19時の降水確率 40%');
 assert.deepEqual(after.slots.map(s=>s.split('\n')[0]),['01/01 16時','01/01 17時','01/01 18時']);
 assert.deepEqual(forecastFor(hourly,at('18:00')),after);
});

test('深夜は翌日と明記し、予報期間が終わったら過去の枠を使い回さない',()=>{
 assert.equal(forecastFor(hourly,at('23:59')).rain,'明日0時の降水確率 55%');
 assert.deepEqual(forecastFor(hourly,at('18:01',tomorrow)),{rain:'',slots:[]});
});

test('予報の抜けを別時刻の値や 0% で補わない',()=>{
 assert.equal(forecastFor(hourly,at('08:30')).rain,'');
 const missing=forecastFor({...hourly,precipitation_probability:[0,5,null]},at('17:05'));
 assert.equal(missing.rain,'');
 assert.deepEqual(missing.slots,['12/31 18時\n曇り 9°C\n降水 —']);
});
