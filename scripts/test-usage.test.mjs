import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {eventURL,metrics} from '../dist/assets/js/usage.js';
import {aggregate,range} from './test-usage-report.mjs';

test('only predefined, sessionless event codes',()=>{
 for(const bad of ['constructor','__proto__','name@example.com','abc?token=test','/','toString'])assert.equal(eventURL(bad),null);
 for(const k of Object.keys(metrics))assert.match(eventURL(k),/^https:\/\/toriw-zikanwari-bot\.goatcounter\.com\/count\?e=true&ns=true&p=twtest1-[a-zA-Z]+$/);
});
test('default on, withdrawal, opt-in, deduplication, DNT and GPC',()=>{
 const handlers={},events=[],toggle={},status={},navigator={onLine:true};
 const el={addEventListener(){}};
 const ctx={localStorage:new Map(),navigator,document:{
  getElementById:id=>id==='usage-toggle'?toggle:id==='usage-status'?status:el,
  addEventListener:(k,f)=>handlers[k]=f
 },window:el,performance:{now:()=>25},setInterval:f=>handlers.flush=f,
 location:{hostname:'kentarourus.github.io',pathname:'/toriw_zikanwari_bot/test/'},
 fetch:(url,opts)=>{events.push([url,opts]);return Promise.resolve()}};
 ctx.localStorage.getItem=ctx.localStorage.get;
 ctx.localStorage.setItem=ctx.localStorage.set;
 runInNewContext(readFileSync(new URL('../dist/assets/js/usage.js',import.meta.url),'utf8').replaceAll('export ',''),ctx);
 const allow=v=>{toggle.checked=v;toggle.onchange()};
 assert.equal(toggle.checked,true); handlers.flush();assert.equal(events.length,1);
 allow(false);ctx.mark('news');handlers.flush();assert.equal(events.length,1);
 allow(true);ctx.mark('refresh');allow(false);handlers.flush();assert.equal(events.length,1);
 allow(true);ctx.switched('schedule','news');ctx.switched('news','schedule');ctx.mark('news');ctx.mark('private');handlers.flush();
 ctx.mark('news');handlers.flush();
 assert.deepEqual(events.map(([u])=>u.split('twtest1-')[1]).sort(),['back','news','open','schedule']);
 for(const [,opts] of events){assert.equal(opts.credentials,'omit');assert.equal(opts.referrerPolicy,'no-referrer');assert.equal(opts.body,undefined)}
 allow(false);ctx.mark('links');handlers.flush();
 navigator.doNotTrack='1';allow(true);handlers.flush();
 navigator.doNotTrack='0';navigator.globalPrivacyControl=true;allow(true);handlers.flush();
 assert.equal(events.length,4);
});
test('Tokyo day boundary, suppression and strict filtering',()=>{
 assert.deepEqual(range(Date.parse('2026-12-23T15:00:00Z'),1),{start:'2026-12-22T15:00:00.000Z',end:'2026-12-23T14:59:59.999Z'});
 const hit=(path,daily)=>({path,stats:[{daily}]});
 assert.deepEqual(aggregate({hits:[hit('twtest1-open',5),hit('twtest1-quick',100),hit('twtest1-back',4),hit('/classes/2-3/',100)]}),{open:5});
 assert.throws(()=>aggregate({more:true,hits:[]}));
});
