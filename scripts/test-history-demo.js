// Executed only in the sandboxed, network-free history frame. The timetable,
// messages and weather are fictional. Older releases keep their own fixtures.
(()=>{
 const tools=document.documentElement.hasAttribute('data-class-tools');
 const NativeDate=Date;
 const start=NativeDate.parse('2026-12-23T10:15:00+09:00');
 const clock=performance.now();
 window.Date=class extends NativeDate{
  constructor(...args){super(...(args.length?args:[Date.now()]))}
  static now(){return start+Math.round(performance.now()-clock)}
 };
 const rows=Array.from({length:16},()=>Array(8).fill(''));
 rows[2].splice(3,5,'12月22日','23日','24日','25日','26日');
 rows[3].fill('B週',3);
 rows[4].splice(3,5,'火','水','木','金','土');
 const subjects=['国語','数学','英語','地理','体育','化学','情報'];
 for(let i=0;i<7;i++){
  for(let day=0;day<4;day++)rows[i+5][day+3]=subjects[(i+day+6)%7];
 }
 rows[7][4]='英語\n第2教室';
 rows[14][2]='教室変更';
 if(tools){
  rows[10][4]='学年集会\nⅠ年：体育館　２年：講堂　３年：音楽ホール　教室';
  rows[5][5]='国語';
  rows[6][5]='数学';
  rows[8][5]=window.name==='duplicate-math'?'数学':'体育';
  if(window.name==='no-math'){
   for(const row of rows.slice(5,12))for(const col of [5,6])if(row[col]==='数学')row[col]='情報';
  }
 }
 const notices=Array.from({length:6},()=>Array(12).fill(''));
 notices[0][1]='2026年12月23日（水）';
 notices[3][2]='放課後に図書委員会があります。';
 notices[3][5]='2年生';
 notices[3][6]='明日は学年集会です。';
 notices[3][11]='英語の授業は第2教室で行います。';
 const changed={foreground:'#a35408',background:'#fff0d5'};
 const sample={
  sheets:{時間割:rows,連絡:notices},capturedAt:new Date().toISOString(),
  links:{連絡:{}},formats:{時間割:{C15:changed,E8:changed}}
 };
 // Make the refresh interaction comparable even when the school is on holiday.
 document.addEventListener('click',event=>{
  // Forms cannot submit in a sandbox. Run the local handlers without
  // granting form navigation, storage, or network access to the frame.
  const button=event.target.closest('button');
  if(button?.type==='submit'&&button.form&&document.getElementById('bulk-times')){
   event.preventDefault();
   if(button.form.reportValidity())button.form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
   return;
  }
  if(!event.target.closest('#refresh:not([aria-disabled="true"]):enabled'))return;
  rows[7][4]=rows[7][4]==='公共'?'英語\n第2教室':'公共';
  if(tools)[rows[6][5],rows[8][5]]=[rows[8][5],rows[6][5]];
  // The original fixture deliberately keeps the old mark and notice.
  // Only the new, linked example changes all three sample fields together.
  if(window.name==='linked-notice-sample'||(tools&&window.name!=='mismatch')){
   const wasChanged=rows[7][4]==='公共';
   notices[3][11]=wasChanged?'3限は英語から公共に変更です。':'英語の授業は第2教室で行います。';
   if(wasChanged)delete sample.formats.時間割.E8;
   else sample.formats.時間割.E8=changed;
  }
  sample.capturedAt=new Date().toISOString();
 },true);
 const weather={
  current:{weather_code:0,temperature_2m:9},
  hourly:{time:['11','16','17','18'].map(h=>'2026-12-23T'+h+':00'),
   temperature_2m:[10,9,8,7],precipitation_probability:[0,10,10,20],weather_code:[0,1,2,2]}
 };
 window.fetch=async url=>{
  const key=String(url);
  if(key.includes('open-meteo.com'))return Response.json(weather);
  if(key.includes('history-'))return Response.json([]);
  if(tools&&/\/data\/(2-1|2-5|1-1|1-5|3-1)\.json$/.test(key)){
   const other=rows.map(r=>r.slice());
   if(key.endsWith('2-1.json'))other[11].fill('',3);
   return Response.json({...sample,sheets:{時間割:other}});
  }
  if(key.includes('/export'))await new Promise(resolve=>setTimeout(resolve,260));
  if(key.includes('/export')||key.includes('2-3.json'))return Response.json(sample);
  return new Response(null,{status:404});
 };
 // The frame has an opaque origin. Only offer in-memory preferences.
 for(const key of ['localStorage','sessionStorage']){
  const storage=Object.create(null);
  Object.defineProperties(storage,{
   setItem:{value:(k,v)=>{storage[k]=String(v)}},
   getItem:{value:k=>storage[k]??null},
   removeItem:{value:k=>{delete storage[k]}}
  });
  Object.defineProperty(window,key,{value:storage});
 }
 const path=new URL('../data/history-2-3.json',document.baseURI).pathname;
 const calendar={'2026-12-23':'classes'};
 const normal=[['08:00','09:00'],['09:10','10:00'],['10:10','11:00']];
 if(tools){
  calendar['2026-12-24']=calendar['2026-12-25']='classes';
  normal.push(['11:10','12:00'],['12:50','13:40'],['13:50','14:40'],['14:50','15:40']);
  const other=new URL('../data/history-2-1.json',document.baseURI).pathname;
  localStorage.setItem('book:'+other+':prefs',JSON.stringify({calendar,normal}));
  if(window.name==='untimed')normal.length=0;
 }
 localStorage.setItem('test:v2:book:'+path+':prefs',JSON.stringify({calendar,normal}));
 delete Navigator.prototype.serviceWorker;
 document.addEventListener('click',event=>{
  const a=event.target.closest('a');
  if(a&&!a.getAttribute('href')?.startsWith('#'))event.preventDefault();
 },true);
})();
