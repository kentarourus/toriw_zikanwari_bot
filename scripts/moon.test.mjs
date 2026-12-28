import test from 'node:test';
import assert from 'node:assert/strict';
import {moonAppearance} from '../dist/assets/js/moon.js';

function light(time){
 const {elongation,rotation}=moonAppearance(Date.parse(time+':00:00+09:00'));
 return {x:Math.cos(rotation),y:Math.sin(rotation),fraction:(1-Math.cos(elongation))/2};
}
test('Tottori evening crescent points down and right, morning crescent down and left',()=>{
 const evening=light('2026-12-13T18'),morning=light('2027-01-04T06');
 for(const m of [evening,morning]){
  assert.ok(m.fraction>.05&&m.fraction<.25);
  assert.ok(m.y>.4);
 }
 assert.ok(evening.x>.4&&morning.x<-.4);
});
test('orientation changes over an evening without flipping the phase',()=>{
 const a=light('2026-12-16T18'),b=light('2026-12-16T21');
 assert.ok(b.y>a.y+.2&&b.x<a.x-.2);
 assert.ok(b.fraction>a.fraction&&b.fraction-a.fraction<.03);
});
