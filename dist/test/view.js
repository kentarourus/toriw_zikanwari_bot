import {constellations,drawStars,starLayout} from '../assets/js/constellations.js';
import {drawMoon} from '../assets/js/moon.js';
import {navigation} from '../assets/js/navigation.js';
import {switched} from '../assets/js/usage.js';
const icons={
 palette:'M12 3a9 9 0 1 0 0 18c3 0 1-3 1-4.5s1-2.5 3-2.5h2a3 3 0 0 0 3-3c0-4-4-8-9-8Z M7 12h.5M10 8h.5M15 8h.5',
 grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 refresh:'M20 11a8 8 0 1 0-2 6 M20 4v7h-7',
 moon:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
 sun:'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 calendar:'M3 5h18v16H3z M7 3v4m10-4v4M3 10h18M8 14h2m4 0h2m-8 3h2',
 right:'M9 6l6 6-6 6',
 bell:'M4 17h16l-2-3V9a6 6 0 0 0-12 0v5z M10 20q2 3 4 0',
 link:'M9 15l6-6M7 11l-2 2a4.25 4.25 0 0 0 6 6l2-2M11 7l2-2a4.25 4.25 0 0 1 6 6l-2 2'
};
function icon(node,name){
 node.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[name]+'"/></svg>';
}
for(const node of document.querySelectorAll('[data-icon]'))icon(node,node.dataset.icon);
for(const button of document.querySelectorAll('.bar>button')){
 let stop;
 function ink(){
  clearTimeout(stop);
  button.classList.add('inking');
  stop=setTimeout(()=>button.classList.remove('inking'),180);
 }
 button.addEventListener('pointerdown',ink);
 button.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')ink()});
}
const buttons=[...document.querySelectorAll('.dock button')];
const navigate=navigation(switched);
let arrival;
function switchTab(id,swipe=false){
 navigate(id,swipe);
 arrival?.cancel();
 const heading=document.querySelector('#'+id+' .heading');
 if(heading&&!motion.matches)arrival=heading.animate([{backgroundColor:'var(--tint)'},{backgroundColor:'transparent'}],{duration:500,delay:100,fill:'backwards'});
}
for(const button of buttons)button.onclick=e=>{if(skipClick&&e.detail)return;switchTab(button.dataset.target)};
const dock=document.querySelector('.dock');
let startX=null,skipClick=false;
dock.onpointerdown=event=>{
 if(event.isPrimary){skipClick=false;startX=event.clientX}
};
dock.onpointercancel=()=>{startX=null;};
dock.onpointerup=event=>{
 if(startX===null||!event.isPrimary)return;
 const dx=event.clientX-startX;
 startX=null;
 if(Math.abs(dx)<24)return;
 skipClick=true;
 const distance=b=>{const r=b.getBoundingClientRect();return Math.abs(event.clientX-(r.left+r.right)/2)};
 const closest=buttons.reduce((a,b)=>distance(a)<distance(b)?a:b);
 switchTab(closest.dataset.target,true);
};
document.querySelector('#plan').onclick=()=>switchTab('news');
const theme=document.querySelector('#theme');
const canvas=document.querySelector('canvas');
import {conditions,startForecast} from './weather.js?v=33';
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const sample=document.querySelector('#sample');
let timer;
let visible=true;
const canAnimate=()=>!motion.matches&&document.body.dataset.animation!=='off';
let litAt=-Infinity;
document.addEventListener('timetable-updating',()=>{
 if(performance.now()-litAt<1500){litAt=-Infinity;draw()}
});
document.addEventListener('timetable-updated',()=>{
 if(!canAnimate()||!visible||document.hidden||document.querySelector('#weather').open)return;
 litAt=performance.now();
 draw();
});
function reflect(ctx,elapsed,night){
 ctx.save();
 const unit=Math.min(ctx.canvas.width/225,ctx.canvas.height/116);
 ctx.setTransform(unit,0,0,unit,ctx.canvas.width-240*unit,ctx.canvas.height-116*unit);
 const center=45+elapsed*.09;
 const shine=ctx.createLinearGradient(center-13,76,center+13,83);
 shine.addColorStop(0,'#fff0');shine.addColorStop(.5,'#ffffffce');shine.addColorStop(1,'#fff0');
 for(let i=0;i<6;i++){
  const age=elapsed-i*90;
  ctx.globalAlpha=night?Math.max(0,Math.min(.88,age/125,(1050-age)/500)):1;
  ctx.fillStyle=night?'#ffda88':shine;
  ctx.fillRect(59+10*i,76,8,13);
 }
 ctx.restore();
}
function rainLayer(width,storm,night){
 let seed=714;
 const random=()=>((seed=seed*16807%2147483647)/2147483647);
 const drops=Array.from({length:Math.ceil(width*(storm ? .72 : .43))},()=>{
  const depth=random()**1.6;
  const speed=(110+160*depth+35*random())*(storm?1.25:1);
  const ground=depth>.35?92+23*depth:55+random()*36;
  const period=ground/speed+.12+random()*.46;
  return {depth,speed,ground,period,offset:random()*period,x:random(),step:.2+random()*.6};
 });
 return (ctx,t)=>{
  ctx.save();
  ctx.lineCap='round';
  ctx.strokeStyle=night?'#e3f2ff':'#f2fbff';
  const wind=(storm ? .29 : .105)+.035*Math.sin(t*1.4)+.014*Math.sin(t*3);
  for(const {depth,speed,ground,period,offset,x,step} of drops){
   const cycle=Math.floor((t+offset)/period);
   const age=t+offset-cycle*period;
   const impact=age-ground/speed;
   const end=240-((x+cycle*step)%1)*(width+30);
   const alpha=(.24+.44*depth)*(night ? .85 : 1);
   if(impact<0){
    const y=age*speed,px=end+(ground-y)*wind;
    const len=speed*(.017+.016*depth);
    ctx.lineWidth=.48+.45*depth;
    ctx.globalAlpha=alpha;
    ctx.beginPath();ctx.moveTo(px,y);ctx.lineTo(px+len*wind,y-len);ctx.stroke();
   }else if(impact<.32&&depth>.35&&!(end>99&&end<188&&ground<108)){
    const progress=impact/.32;
    const radius=(.5+4*progress)*depth;
    ctx.globalAlpha=alpha*(1-progress);
    ctx.lineWidth=.65;
    ctx.beginPath();ctx.ellipse(end,ground,radius,radius*.32,0,0,Math.PI*2);ctx.stroke();
   }
  }
  ctx.restore();
 };
}
// Coordinates match the existing 240 × 116 school landscape.
function ambience(ctx,t,{sky,phase,season},width,nearStars){
 ctx.save();
 const left=240-width;
 if(sky==='sun'&&phase==='night'){
  for(let i=0;i<22;i++){
   const x=left+width*((i*.618+0.08)%1),y=3+i*17%33;
   if((x>195&&x<221)||nearStars?.(x,y))continue;
   ctx.globalAlpha=.48+.37*Math.sin(t*2*Math.PI/(4+i%9)+i*5);
   ctx.fillStyle='#e4e7ff';
   ctx.beginPath();ctx.arc(x,y,.45+i%3*.18,0,Math.PI*2);ctx.fill();
  }
 }else if(sky==='sun'||sky==='fog'||sky==='storm'){
  const x=120+Math.sin(t*2*Math.PI/46)*74,y=sky==='fog'?74:20;
  const g=ctx.createRadialGradient(x,y,0,x,y,96);
  g.addColorStop(0,sky==='fog'?'#eef6ffab':sky==='storm'?'#c4ccff45':'#ffe9b767');
  g.addColorStop(1,'transparent');
  ctx.globalAlpha=.75+.25*Math.sin(t*.45);
  ctx.fillStyle=g;ctx.fillRect(left,0,width,116);
 }
 ctx.restore();
}
function cloudBank(ctx,width,distance,night){
 ctx.save();
 ctx.fillStyle=night?'#758398bd':'#ffffffdb';
 const span=width+50;
 for(let i=0;i<3;i++){
  const x=265-(i*span/3+distance)%span;
  for(const [dx,y,r] of [[-11,12,12],[0,9,10],[10,12,9]]){
   ctx.beginPath();ctx.ellipse(x+dx,y+6*(i%2),r,dx?3:6,0,0,Math.PI*2);ctx.fill();
  }
 }
 ctx.restore();
}
function playSeason(ctx,scene,progress,left,top){
 ctx.save();
 const width=240-left;
 ctx.globalAlpha=Math.min(1,progress*8,(1-progress)*6);
 if(scene.season==='summer'){
  cloudBank(ctx,width,progress*width*.6,scene.phase==='night');
  ctx.strokeStyle=scene.phase==='night'?'#bed7e8':'#273850';
  for(let i=0;i<4;i++){
   const x=left+progress*(width+58)-i*17,y=top+15+Math.sin(progress*7+i)*4;
   const wing=3*Math.sin(progress*31+i);
   ctx.beginPath();ctx.moveTo(x-5,y-wing);ctx.lineTo(x,y);ctx.lineTo(x+5,y-wing);ctx.stroke();
  }
 }else if(scene.season==='winter'){
  const {stars}=starLayout(left,top,'winter');
  ctx.lineWidth=.72;ctx.strokeStyle='#fff1bb';
  const edges=[[0,1],[1,2],[2,5],[5,4],[4,3],[3,0],[3,7],[7,8],[8,5],[4,6]];
  edges.forEach(([i,j],index)=>{
   const k=Math.min(1,progress*13-index);
   if(k<=0)return;
   const [x,y]=stars[i],[a,b]=stars[j];
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(a-x)*k,y+(b-y)*k);ctx.stroke();
  });
 }else{
  const spring=scene.season==='spring';
  for(let i=0;i<12;i++){
   const p=Math.min(1,Math.max(0,progress*1.35-i*.032));
   const x=left+width*(.05+.81*(i*.618%1)+.1*p)+Math.sin(p*9+i)*8;
   ctx.fillStyle=spring?(i%2?'#ffc2da':'#fff1f4'):(i%2?'#d5562b':'#f0a052');
   ctx.beginPath();ctx.ellipse(x,top+(113-top)*p,2.7,1.3,p*10+i,0,Math.PI*2);ctx.fill();
  }
 }
 ctx.restore();
}
let seasonAt=-Infinity;
const sceneButton=document.getElementById('play-season');
sceneButton.onclick=()=>{
 if(canAnimate()){seasonAt=performance.now();draw()}
};
function copyCanvas(source){
 const copy=document.createElement('canvas');
 copy.width=source.width;copy.height=source.height;
 copy.getContext('2d').drawImage(source,0,0);
 return copy;
}
function draw(){
 cancelAnimationFrame(timer);
 const scene=conditions();
 const preview=document.querySelector('#weather').open;
 if(!preview)syncLight(scene);
 if(document.hidden||(!visible&&!preview)||!canvas.clientWidth||!canvas.clientHeight)return;
 const {sky,phase,season}=scene;
 const stars=phase==='night'&&sky==='sun';
 const winter=season==='winter';
 sceneButton.disabled=!canAnimate()||(winter&&!stars);
 sceneButton.title=stars?'季節の星座　'+constellations[season].name:'';
 const hint=stars?sceneButton.title:winter?'冬は晴れた夜に星座を楽しめます':'';
 const caption=document.getElementById('star-name');
 caption.textContent=hint;
 const action={spring:'桜を舞わせる',summer:'鳥を飛ばす',autumn:'紅葉を舞わせる',winter:'オリオン座を結ぶ'}[season];
 sceneButton.setAttribute('aria-label',action);
 document.getElementById('effect').textContent=sceneButton.disabled?'':'タップで'+action;
 const base=document.createElement('canvas');
 const {skyLayer,nearStars}=paint(base,scene,preview);
 const output=preview?sample:canvas;
 const signature=[sky,phase,season].join('-');
 const changing=output.dataset.scene&&output.dataset.scene!==signature;
 if(changing||!preview||!canAnimate())seasonAt=-Infinity;
 let from=changing&&canAnimate()?copyCanvas(output):null;
 output.dataset.scene=signature;
 const ctx=output.getContext('2d');
 if(output.width!==base.width||output.height!==base.height){
  output.width=base.width;output.height=base.height;
 }
 const unit=Math.min(base.width/225,base.height/116);
 const width=base.width/unit,left=240-width,top=116-base.height/unit;
 const snow=sky==='snow',rain=sky==='rain'||sky==='storm',cloud=sky==='cloud';
 const rainfall=rain&&rainLayer(width,sky==='storm',phase==='night');
 const animated=snow||rain||cloud||sky==='fog'||sky==='sun';
 const started=performance.now();
 let last=-Infinity;
 function frame(now=performance.now()){
  const glowing=canAnimate()&&!preview&&now-litAt<1500;
  const fading=from&&now-started<320;
  if(!fading)from=null;
  const playing=preview&&canAnimate()&&now-seasonAt<3200;
  if(canAnimate()&&(animated||glowing||fading||playing))timer=requestAnimationFrame(frame);
  if(!glowing&&!playing&&!fading&&animated&&now-last<(rain?30:snow||cloud?60:100))return;
  last=now;
  const t=canAnimate()?now/1000:0;
  const progress=Math.max(0,(now-seasonAt)/3200);
  ctx.resetTransform();
  ctx.drawImage(skyLayer,0,0);
  ctx.setTransform(unit,0,0,unit,base.width-240*unit,base.height-116*unit);
  ambience(ctx,t,scene,width,nearStars);
  if(cloud)cloudBank(ctx,width,t*3,phase==='night');
  if(playing&&(winter||season==='summer'))playSeason(ctx,scene,progress,left,top);
  // Lay the opaque ridgeline and school over the moving sky.
  ctx.resetTransform();
  ctx.drawImage(base,0,0);
  if(glowing)reflect(ctx,now-litAt,phase==='night');
  const u=base.height/116;
  ctx.setTransform(u,0,0,u,base.width-240*u,0);
  if(rain)rainfall(ctx,t);
  if(snow){
   ctx.fillStyle='#fffffff0';
   for(let i=0;i<65;i++){
    const y=(i*43+t*(10+i%9))%127-6;
    const x=240-((i*.618034)%1)*(base.width/u)+Math.sin(i+t)*3;
    ctx.beginPath();ctx.ellipse(x,y,1+i%3*.26,1.3,.16,0,Math.PI*2);ctx.fill();
   }
  }
  if(playing&&(season==='spring'||season==='autumn')){
   ctx.setTransform(unit,0,0,unit,base.width-240*unit,base.height-116*unit);
   playSeason(ctx,scene,progress,left,top);
  }
  if(fading){
   ctx.resetTransform();ctx.globalAlpha=1-(now-started)/320;
   ctx.drawImage(from,0,0,base.width,base.height);ctx.globalAlpha=1;
  }
 }
 frame();
}
document.addEventListener('scenerychange',draw);
motion.addEventListener('change',draw);
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;draw()}).observe(canvas);
document.addEventListener('visibilitychange',draw);
function paint(target,{phase,sky,season},preview){
 const night=phase==='night',snow=sky==='snow',wet=sky==='storm'||sky==='rain';
 const dark=night||sky==='storm';
 const width=preview?Math.max(225,Math.round(sample.clientWidth*116/sample.clientHeight)):canvas.clientWidth,height=preview?116:canvas.clientHeight;
 if(!height||!width)return;
 target.width=width*2;
 target.height=height*2;
 const c=target.getContext('2d');
 c.scale(2,2);
 let seed=312;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 // Text colors brighten in dark mode. Landscape shadows must stay dark.
 const dim=document.documentElement.classList.contains('dark');
 const accent=({wine:'#8d2545',iris:'#373784'})[document.documentElement.dataset.color]||'#006b60';
 const ink=night?'#071228':accent;
 const paper=night?'#697e99':'#f1f4ee';
 const mix=amount=>'color-mix(in srgb, '+ink+' '+amount+'%, '+paper+')';
 const foliage={spring:'#de96ac',summer:'#428654',autumn:'#c86832',winter:'#738999'}[season];
 const grove=n=>night?mix(n):'color-mix(in srgb, '+mix(n)+' 68%, '+foliage+' 32%)';
 // Courtyard view, looking past the wooden screen toward Kyusho.
 const unit=Math.min(width/225,height/116);
 c.translate(width-unit*240,height-unit*116);
 c.scale(unit,unit);
 const rect=(x,y,w,h,t)=>{c.fillStyle=t;c.fillRect(x,y,w,h)};
 function shape(t,...points){
  c.fillStyle=t;c.beginPath();
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.closePath();c.fill();
 }
 function oval(x,y,w,h,t){
  c.fillStyle=t;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
 }
 const skyColors={
  dawn:['#9ebede','#ffd4bd','#ffecd6'],day:['#91cce9','#d3eff6','#fff6d4'],
  dusk:['#8978ae','#f99878','#ffdf97'],night:['#0c1731','#273e61','#587499']
 };
 const gradient=c.createLinearGradient(0,0,0,76);
 skyColors[phase].forEach((v,i)=>gradient.addColorStop(i/2,v));
 const left=240-width/unit;
 rect(left,116-height/unit,240-left,height/unit,gradient);
 let nearStars;
 if(night&&sky==='sun'){
  nearStars=drawStars(c,left,116-height/unit,season);
 }
 if(sky==='sun'||sky==='cloud'){
  const cy=night?22:phase==='day'?24:40;
  if(night){
   oval(208,cy,10,10,gradient);
   drawMoon(c,208,cy,10,Date.now());
  }else{
   oval(208,cy,17,17,'#fff2b535');
   oval(208,cy,12,12,'#ffdb87');
  }
 }
 if(sky!=='sun')rect(left,116-height/unit,240-left,height/unit,sky==='storm'?'#283448cf':night?'#53607b66':'#a9b8c5a1');
 if(sky==='storm')shape('#ffe7ac',207,8,194,25,202,24,195,37,212,18,204,20);
 const skyLayer=copyCanvas(target);
 c.save();c.resetTransform();c.clearRect(0,0,target.width,target.height);c.restore();
 const ridge=[[0,66],[45,51],[75,34],[92,26],[111,23],[125,17],[143,16],[155,14],[168,16],[185,27],[196,36],[223,52],[240,58]];
 for(let layer=0;layer<3;layer++){
  let noise=0;
  for(let x=Math.floor(left);x<240;x++){
   let i=1;
   while(ridge[i][0]<x)i++;
   const [a,b]=ridge[i-1],[d,e]=ridge[i];
   noise=noise*.88+rand()*1.7-.85;
   const y=noise+[51+7*Math.sin(x*.045),b+(x-a)/(d-a)*(e-b),49+6*Math.sin(x*.059)+4*Math.cos(x*.093)][layer];
   const shade=[17,48,76][layer];
   rect(x,y,2,92-y,grove(shade));
   if(rand()<.6)oval(x,y,rand()*2,rand()*2,grove(shade));
   if(layer===1)for(let n=0;n<3;n++){
    const v=y+rand()*24;
    oval(x,v,rand()*2,rand()*1.4,grove(44+rand()*13+6*Math.sin(x*.2+v*.1)));
   }
  }
 }
 if(sky==='fog'||wet||snow)rect(left,0,240-left,92,sky==='fog'?'#dae4ef99':'#61799a33');
 if(season==='spring'||season==='autumn'){
  for(let i=0;i<95;i++){
   const x=54+rand()*132;
   oval(x,42+5*Math.sin(x*.09)+rand()*9,2+rand()*2,2,rand()>.5?foliage:season==='spring'?'#f6c8d4':'#e8a348');
  }
 }
 function terrace(x,y,w,h){
  c.save();
  shape(mix(80),x,y,x+w,y,x+w+3,y+h,x-5,y+h);
  c.clip();
  for(let j=y;j<y+h;j+=3){
   for(let k=x-6;k<x+w+3;){
    const size=3+rand()*5;
    rect(k,j,size-.55,2.55,mix(32+rand()*22));k+=size;
   }
  }
  c.restore();
 }
 terrace(72,48,44,12);terrace(117,45,45,14);terrace(94,56,44,9);
 const white=dark?'#aab6bd':'#fff7e3',trim=dark?'#637584':'#cfc7b5';
 const pane=dark?'#202c40':'#374553',wood=dark?'#daa675':'#985635';
 rect(left,87,240-left,29,snow?'#dbe5ed':wet?'#758996':mix(12));
 // Stairwell and covered approach.
 rect(163,47,30,21,white);rect(162,46,33,2,pane);
 rect(164,48,28,1,trim);rect(165,50,10,14,pane);
 rect(169,50,1,14,white);rect(165,55,10,1,white);rect(165,59,26,1,trim);
 rect(52,64,80,25,white);
 shape(pane,43,65,81,57,109,57,135,65);
 rect(50,65,81,2,trim);rect(54,68,75,5,pane);
 for(let x=55;x<129;x+=5)rect(x,68,1,5,white);
 rect(53,76,77,13,pane);
 for(let x=57;x<127;x+=10)rect(x,75,2,15,white);
 rect(73,73,41,3,white);
 // Recessed entrance, diamond window, wooden louvers.
 rect(113,63,96,27,white);rect(111,62,100,2,pane);
 rect(114,65,94,8,pane);
 for(let x=115;x<208;x+=2.5)rect(x,65,1.35,8,wood);
 rect(116,71,91,1,trim);rect(114,78,95,12,trim);
 rect(116,79,91,11,dark?'#324251':'#7b7169');
 for(const x of [115,145,175,206])rect(x,78,2,12,white);
 rect(181,80,10,10,pane);rect(186,81,.8,9,trim);
 shape(white,135,79,140,84,135,89,130,84);
 shape(pane,135,80,139,84,135,88,131,84);
 // Right wing receding toward the courtyard.
 shape(white,208,62,240,49,240,101,208,90);
 shape(pane,208,61,240,47,240,50,208,63);
 shape(pane,208,66,240,56,240,66,208,72);
 shape(pane,208,78,240,76,240,100,208,90);
 for(const x of [211,218,227,238]){
  rect(x,66-(x-208)*.31,1.5,8+(x-208)*.12,white);
  rect(x,77-(x-208)*.05,2,14+(x-208)*.36,trim);
 }
 shape(mix(22),206,90,240,100,240,109,190,91);
 // Oval planting bed and the pruned pine.
 oval(144,100,42,8,pane);oval(144,98,42,7,white);
 oval(156,98,22,5,dark?'#456f69':'#879e65');
 oval(141,99,4,2,trim);oval(146,98,3,2,pane);
 shape(pane,154,99,159,89,155,78,161,67,158,78,162,88,157,99);
 for(const [x,y,w] of [[147,94,8],[166,91,8],[151,85,9],[165,80,10],[154,75,8],[161,69,9]]){
  oval(x,y,w,w*.39,'#204742');
  for(let i=0;i<18;i++){
   const dx=rand()*2-1;
   const dy=rand()*2+2*(1-dx*dx);
   oval(x+dx*w*.85,y-dy,2.6,1.7,dy>3&&dx<.55?'#91ab68':'#41754f');
  }
 }
 if(sky==='sun'&&!night)for(const [x,y] of [[64,23],[75,16],[85,21]]){
  shape('#415066',x-5,y-2,x,y,x+5,y-2,x,y+2);
 }
 if(wet){
  for(let x=71;x<240;x+=12)oval(x,103+3*Math.sin(x),9,1,'#c3e3f877');
 }
 if(snow){
  for(const [x,y,w] of [[112,61,98],[162,45,33],[80,56,29],[117,44,45]])rect(x,y,w,2.5,'#f6fbff');
  for(const [x,y] of [[147,94],[166,91],[151,85],[165,80],[154,75],[161,69]])oval(x-1,y-4,6,1.7,'#f6fbff');
 }
 if(sky==='fog')rect(left,0,240-left,116,'#cedee954');
 if(phase==='dusk'||phase==='dawn')rect(left,0,240-left,116,'#ff905d21');
 if(dim&&!night)rect(left,0,240-left,116,'#0e1a3652');
 if(night||phase==='dusk'){
  if(night)rect(left,0,240-left,116,'#08173748');
  for(const x of [65,70,85,95,100])rect(x,68,4,5,'#ffda8a');
  for(const x of [166,171,182,187])rect(x,x<180?51:81,3,x<180?4:8,'#ffe5ab');
 }
 return {nearStars,skyLayer};
}

const palette=document.querySelector('#colors');
function applyColor(name){
 document.documentElement.dataset.color=name;
 for(const button of palette.querySelectorAll('[data-color]')){
  button.setAttribute('aria-pressed',String(button.dataset.color===name));
 }
 draw();
}
palette.addEventListener('click',event=>{
 const button=event.target.closest('button');
 if(!button)return;
 if(button.dataset.mode){
  document.documentElement.dataset.mode=button.dataset.mode;
  draw();
  window.testAppearance.save();
  palette.hidePopover();
  return;
 }
 if(button.dataset.font){
  setType(button.dataset.font);
  try{localStorage.setItem('toriw-test-v2:type',button.dataset.font)}catch{}
  palette.hidePopover();
  return;
 }
 applyColor(button.dataset.color);
 window.testAppearance.save();
 palette.hidePopover();
});
function syncLight({phase,sky}){
 const root=document.documentElement;
 const mode=root.dataset.mode||'auto';
 const hour=(new Date().getUTCHours()+9)%24;
 const tone=phase==='night'&&hour<5?'midnight':phase==='day'&&hour<11?'morning':phase;
 const dark=mode==='dark'||(mode==='auto'&&phase!=='day');
 if(root.dataset.tone===tone&&root.dataset.sky===sky&&theme.dataset.mode===mode&&root.classList.contains('dark')===dark)return;
 root.dataset.tone=tone;
 root.dataset.sky=sky;
 root.classList.toggle('dark',dark);
 theme.dataset.mode=mode;
 icon(theme.querySelector('i'),dark?'sun':'moon');
 theme.setAttribute('aria-label',dark?'ライトモード':'ダークモード');
 for(const b of palette.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
}
function syncAppearance(){
 window.testAppearance.restore();
 applyColor(document.documentElement.dataset.color||'green');

}
syncAppearance();
window.addEventListener('storage',e=>{
 if(e.key===window.testAppearance.key||e.key===null)syncAppearance();
});
window.addEventListener('pageshow',e=>{if(e.persisted)syncAppearance()});
theme.onclick=()=>{
 const dark=!document.documentElement.classList.contains('dark');
 document.documentElement.dataset.mode=dark?'dark':'light';
 draw();
 window.testAppearance.save();
};
new ResizeObserver(draw).observe(canvas);
const types={A:'Zen Old Mincho',B:'Shippori Mincho',C:'Zen Kaku Gothic New',D:'Klee One',E:'Kaisei Tokumin'};
for(const button of palette.querySelectorAll('[data-font]')){
 const sample=document.createElement('span');
 sample.className='type-sample';
 sample.setAttribute('aria-hidden','true');
 sample.innerHTML='数学Ⅱ <small>教室変更</small>';
 const font=types[button.dataset.font];
 if(font){
  sample.style.fontFamily='"'+font+'",sans-serif';
 }
 button.append(sample);
}
palette.addEventListener('toggle',()=>{
 if(!palette.matches(':popover-open'))return;
 for(const [code,font] of Object.entries(types)){
  if(document.getElementById('font-'+code))continue;
  const link=document.createElement('link');
  link.rel='stylesheet';link.fetchPriority='low';
  link.href='https://fonts.googleapis.com/css2?family='+font.replaceAll(' ','+')+'&text='+encodeURIComponent('数学Ⅱ教室変更')+'&display=swap';
  document.head.append(link);
 }
},{once:true});
function setType(choice){
 const font=types[choice];
 if(font&&!document.getElementById('font-'+choice)){
  const link=document.createElement('link');
  link.rel='stylesheet';
  link.id='font-'+choice;
  link.href='https://fonts.googleapis.com/css2?family='+font.replaceAll(' ','+')+':wght@'+(choice==='D'?'400;600':'400;700')+'&display=swap';
  link.fetchPriority='low';
  document.head.append(link);
 }
 document.documentElement.style.setProperty('--font',font?'"'+font+'",sans-serif':'system-ui,sans-serif');
 for(const b of palette.querySelectorAll('[data-font]'))b.setAttribute('aria-pressed',String(b.dataset.font===choice));
}
let initialType='C';
try{initialType=localStorage.getItem('toriw-test-v2:type')||'C'}catch{}
setType(initialType);
const forecast=()=>startForecast(draw);
if('requestIdleCallback' in window)requestIdleCallback(forecast,{timeout:900});
else setTimeout(forecast,100);
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js');
