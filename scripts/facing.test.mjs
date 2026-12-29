import {test} from 'node:test';
import assert from 'node:assert/strict';
import {venueFor} from '../dist/test/experiments.js';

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
