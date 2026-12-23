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
const buttons=[...document.querySelectorAll('.dock button')];
function switchTab(id){
 document.body.dataset.tab=id;
 for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.target===id));
 if(matchMedia('(max-width:780px)').matches)window.scrollTo(0,0);
 else document.getElementById(id).scrollIntoView({block:'nearest'});
}
for(const button of buttons)button.onclick=()=>switchTab(button.dataset.target);
const dock=document.querySelector('.dock');
let startX=null;
dock.onpointerdown=event=>{
 if(event.isPrimary)startX=event.clientX;
};
dock.onpointercancel=()=>{startX=null;};
dock.onpointerup=event=>{
 if(startX===null||!event.isPrimary)return;
 const dx=event.clientX-startX;
 startX=null;
 if(Math.abs(dx)<24)return;
 const bounds=dock.getBoundingClientRect();
 const index=Math.floor((event.clientX-bounds.left)*buttons.length/bounds.width);
 switchTab(buttons[Math.max(0,Math.min(index,buttons.length-1))].dataset.target);
};
document.querySelector('#plan').onclick=()=>switchTab('news');
const theme=document.querySelector('#theme');
const canvas=document.querySelector('canvas');
function draw(){
 const dark=document.documentElement.classList.contains('dark');
 const width=canvas.clientWidth,height=canvas.clientHeight;
 canvas.width=width*2;
 canvas.height=height*2;
 const c=canvas.getContext('2d');
 c.scale(2,2);
 let seed=312;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 const ink=getComputedStyle(document.documentElement).getPropertyValue('--teal').trim();
 const paper=getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
 const mix=amount=>'color-mix(in srgb, '+ink+' '+amount+'%, '+paper+')';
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
 oval(208,29,14,14,dark?'#ffe7ae':'#eda459');
 const ridge=[[0,66],[45,51],[75,34],[92,26],[111,23],[125,17],[143,16],[155,14],[168,16],[185,27],[196,36],[223,52],[240,58]];
 const left=240-width/unit;
 for(let layer=0;layer<3;layer++){
  let noise=0;
  for(let x=Math.floor(left);x<240;x++){
   let i=1;
   while(ridge[i][0]<x)i++;
   const [a,b]=ridge[i-1],[d,e]=ridge[i];
   noise=noise*.88+rand()*1.7-.85;
   const y=noise+[51+7*Math.sin(x*.045),b+(x-a)/(d-a)*(e-b),49+6*Math.sin(x*.059)+4*Math.cos(x*.093)][layer];
   const shade=[17,48,76][layer];
   rect(x,y,2,92-y,mix(shade));
   if(rand()<.6)oval(x,y,rand()*2,rand()*2,mix(shade));
   if(layer===1)for(let n=0;n<3;n++){
    const v=y+rand()*24;
    oval(x,v,rand()*2,rand()*1.4,mix(44+rand()*13+6*Math.sin(x*.2+v*.1)));
   }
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
 rect(left,87,240-left,29,mix(12));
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
 for(const [x,y] of [[64,23],[75,16],[85,21]]){
  shape(ink,x-5,y-2,x,y,x+5,y-2,x,y+2);
 }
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
 if(button.dataset.font){
  setType(button.dataset.font);
  localStorage.setItem('toriw-test-type',button.dataset.font);
  palette.hidePopover();
  return;
 }
 applyColor(button.dataset.color);
 localStorage.setItem('palette',button.dataset.color);
 palette.hidePopover();
});
applyColor(localStorage.getItem('palette')||'green');
function applyTheme(dark){
 document.documentElement.classList.toggle('dark',dark);
 icon(theme.querySelector('i'),dark?'sun':'moon');
 theme.setAttribute('aria-label',dark?'ライトモード':'ダークモード');
 draw();
}
applyTheme(localStorage.getItem('theme')==='dark');
theme.onclick=()=>{
 const dark=!document.documentElement.classList.contains('dark');
 localStorage.setItem('theme',dark?'dark':'light');
 applyTheme(dark);
};
new ResizeObserver(draw).observe(canvas);
const types={
 A:['Zen Old Mincho','Zen Kaku Gothic New'],
 B:['Shippori Mincho','Noto Sans JP'],
 C:['Zen Kaku Gothic New','Zen Kaku Gothic New'],
 D:['Klee One','BIZ UDPGothic'],
 E:['Kaisei Tokumin','Zen Kaku Gothic New']
};
function setType(choice){
 const root=document.documentElement;
 const pair=types[choice];
 if(pair){
  root.dataset.type=choice;
  root.style.setProperty('--heading-font','"'+pair[0]+'"');
  root.style.setProperty('--body-font','"'+pair[1]+'"');
  if(!document.getElementById('font-'+choice)){
   const families=[...new Set([...pair,'IBM Plex Mono','IBM Plex Sans'])].sort();
   const link=document.createElement('link');
   link.rel='stylesheet';
   link.id='font-'+choice;
   link.href='https://fonts.googleapis.com/css2?'+families.map(f=>'family='+f.replaceAll(' ','+')+':wght@'+(f==='Klee One'||f.startsWith('IBM')?'400;600':'400;700')).join('&')+'&display=swap';
   document.head.append(link);
  }
 }else delete root.dataset.type;
 for(const b of palette.querySelectorAll('[data-font]'))b.setAttribute('aria-pressed',String(b.dataset.font===choice));
}
setType(localStorage.getItem('toriw-test-type')||'A');
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js');
