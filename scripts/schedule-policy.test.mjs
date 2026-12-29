import test from 'node:test';
import assert from 'node:assert/strict';
import {decideSchedule} from '../dist/test/policy.js';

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
