import test from 'node:test';
import assert from 'node:assert/strict';
import {decideSchedule} from '../dist/test/policy.js';
import {draftTimes,hasTimes,periodHints} from '../dist/test/periods.js';

const day = (key, subject) => ({key, lessons: [{subject}]});
const today = day('2026-12-29', '');
const holiday = day('2027-01-01', '元日');
const event = day('2027-01-06', '始業式');
const unconfirmed = day('2027-01-07', '国語');
const confirmed = day('2027-01-08', '英語');
const calendar = {[holiday.key]: 'off', [event.key]: 'event', [confirmed.key]: 'classes'};
const decide = (live, options = {}) => decideSchedule({
  today: today.key, clock: '16:00', archive: [today], live, calendar,
  prefs: {history: '3', start: 'auto', cutoff: '16:00'}, ...options
});

test('the winter break sheet can contain text without suggesting a day off', () => {
  const result = decide([holiday], {calendar: undefined});
  assert.equal(result.chosen, today);
  assert.equal(result.pending, true);
  assert.equal(result.candidate, null);
});

test('days off and events remain visible and manually selectable, never suggested', () => {
  for (const item of [holiday, event]) {
    assert.equal(decide([item]).candidate, null);
    const result = decide([item, confirmed], {manual: item.key});
    assert.deepEqual(result.days, [today, item, confirmed]);
    assert.equal(result.chosen, item);
    assert.equal(result.kind, calendar[item.key]);
    assert.equal(result.pending, false);
    assert.equal(result.candidate, null);
  }
});

test('suggest the earliest unconfirmed entry with text after the cutoff', () => {
  const live = [holiday, event, day('2027-01-02', '  '), unconfirmed];
  assert.equal(decide(live, {clock: '15:59'}).candidate, null);
  assert.equal(decide(live).candidate, unconfirmed);
  assert.equal(decide(live, {manual: unconfirmed.key}).candidate, null);
});

test('confirmed classes take priority over earlier unconfirmed entries', () => {
  const result = decide([holiday, unconfirmed, event, confirmed]);
  assert.equal(result.chosen, confirmed);
  assert.equal(result.pending, false);
  assert.equal(result.candidate, null);
});

test('if today is absent, never prompt for the already selected future entry', () => {
  const other = day('2027-01-09', '地理');
  const result = decide([unconfirmed, other], {archive: []});
  assert.equal(result.chosen, unconfirmed);
  assert.equal(result.candidate, other);
  assert.equal(decide([unconfirmed], {archive: []}).candidate, null);
});

const lessonDay = (...subjects) => ({lessons: subjects.map((subject, i) => ({period: i+1, subject}))});
const lessons = lessonDay('数学', '英語', '理科');
const partial = [['09:00','09:50'], ['', ''], ['11:00','11:50']];

test('the following subject during a class may have no assigned time', () => {
  assert.deepEqual(periodHints(lessons, '09:10', partial), {active:1, next:2, untimed:true});
  assert.deepEqual(periodHints(lessonDay('数学', '  ', '理科'), '09:10', partial),
    {active:1, next:3, untimed:false});
  assert.deepEqual(periodHints(lessons, '11:00', partial), {active:3});
});

test('an intervening untimed lesson makes the next start ambiguous during a break', () => {
  assert.deepEqual(periodHints(lessons, '09:50', partial), {upcoming:3, start:'11:00'});
  assert.deepEqual(periodHints(lessons, '10:59', partial), {upcoming:3, start:'11:00'});
  assert.deepEqual(periodHints(lessons, '08:59', partial), {next:1});
  assert.deepEqual(periodHints(lessons, '11:50', partial), {});
  assert.deepEqual(periodHints(lessons, '09:50', draftTimes('09:00',50,10,3)), {next:2});
  assert.deepEqual(periodHints(lessons, '09:50', []), {});
});

test('a missing time before the first known class must not imply that class is next', () => {
  assert.deepEqual(periodHints(lessons, '08:00', [null, ['10:05','10:50']]),
    {upcoming:2, start:'10:05'});
  assert.equal(hasTimes([]), false);
  assert.equal(hasTimes([['',''], ['09:00','']]), false);
  assert.equal(hasTimes(partial), true);
});

test('bulk time drafts support editable intervals without rolling over to tomorrow', () => {
  const draft = draftTimes('08:35', 45, 10, 8);
  assert.equal(draft.length, 8);
  assert.deepEqual(draft[0], ['08:35','09:20']);
  assert.deepEqual(draft[7], ['15:00','15:45']);
  assert.deepEqual(draftTimes('09:25', 35, 0, 2), [['09:25','10:00'],['10:00','10:35']]);
  for(const [start,duration,gap] of [['25:00',50,10],['18:00',45,0],['08:00',0,10],
    ['08:00',40.5,10],['08:00',40,-1],['',50,10]]) {
    assert.equal(draftTimes(start,duration,gap,8),null);
  }
});
