import {test} from 'node:test';
import assert from 'node:assert/strict';
import {vacationPeriod} from '../dist/test/app.js';
import {describeChange} from '../dist/test/portal.js';
import {noticeDay} from '../dist/test/policy.js';

const notice=noticeDay('2026年12月30日（水）');
test('holiday coverage is limited to confirmed days, including New Year',()=>{
 const period=vacationPeriod(notice,'冬季休業（～1/6）');
 assert.equal(period.until,'1月6日まで');
 assert.ok(period.includes('2026-12-29'));
 assert.ok(period.includes('2027-01-06'));
 assert.ok(!period.includes('2026-12-28'));
 assert.ok(!period.includes('2027-01-07'));
});
test('do not extend a break using ambiguous or unconfirmed dates',()=>{
 assert.equal(vacationPeriod(null,'冬季休業（～1/6）'),null);
 assert.equal(vacationPeriod(notice,'冬季休業（～2/30）'),null);
 assert.equal(vacationPeriod(notice,'冬季休業（予定）'),null);
 assert.equal(vacationPeriod(notice,'冬季休業（～1/9）').includes('2026-12-30'),false);
});
test('name changes take precedence over the old classroom',()=>{
 assert.deepEqual(describeChange('英語\n第2教室','公共'),{
  label:'英語から変更',prior:'英語\n第2教室',current:'公共（教室の記載なし）'
 });
 assert.equal(describeChange('数学','数学B').label,'数学から変更');
});
test('only call a clear room change a classroom move',()=>{
 assert.deepEqual(describeChange('英語\n第2教室','英語\n講堂'),{
  label:'教室変更',prior:'第2教室',current:'講堂'
 });
 assert.equal(describeChange('英語\n小テスト','英語\n講堂').label,'注記変更');
 assert.equal(describeChange('英語','英語\n第2教室').prior,'記載なし');
 assert.equal(describeChange('英語\n第2教室','').label,'記載を削除');
 assert.equal(describeChange('','情報').label,'教科を追加');
});
