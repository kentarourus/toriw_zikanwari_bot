import test from 'node:test';
import assert from 'node:assert/strict';
import {constellations,starLayout} from '../dist/assets/js/constellations.js';

for(const season of Object.keys(constellations)){
 test(season+' stars stay in the open sky on phones, previews and desktops',()=>{
  for(const [width,height] of [[192,117],[225,116],[244,115],[320,100],[500,158],[850,171]]){
   const u=Math.min(width/225,height/116);
   const left=240-width/u,top=116-height/u;
   const {stars,near}=starLayout(left,top,season);
   assert.equal(stars.length,constellations[season].points.length);
   for(const [x,y,r] of stars){
    assert.ok(x-r>left+.22*(240-left)&&x+r<150);
    assert.ok(y-r>=top+3);
    // Conservative skyline up to the left shoulder of Mt. Kyusho.
    const ceiling=x<45?39:x<75?34:x<92?26:23;
    assert.ok(y+r<ceiling-2);
    assert.ok(near(x,y));
   }
  }
 });
}
