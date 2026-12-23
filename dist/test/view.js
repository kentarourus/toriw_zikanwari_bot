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
 const peak=width*.63;
 const span=Math.min(width*.97,height*3.25);
 c.fillStyle=dark?'#ffe4ac':'#eba563';
 c.beginPath();
 c.arc(peak+span*.232,height*.36,height*.146,0,Math.PI*2);
 c.fill();
 // A broad wooded summit above the terraced stone walls and moat.
 const outline=[[-.7,.84],[-.49,.71],[-.36,.63],[-.265,.52],[-.20,.46],[-.13,.33],[-.066,.246],[-.026,.216],[.018,.217],[.055,.245],[.118,.35],[.17,.414],[.23,.505],[.31,.554],[.43,.638],[.6,.72]];
 function elevation(t){
  const i=outline.findIndex(([x])=>x>t);
  if(i<1)return .76;
  const [a,low]=outline[i-1], [b,high]=outline[i];
  return low+(high-low)*(t-a)/(b-a);
 }
 for(let layer=0;layer<4;layer++){
  const shade=[17,48,68,87][layer];
  c.fillStyle=mix(shade);
  let drift=0;
  for(let x=0;x<width;x++){
   const t=(x-peak)/span;
   drift=drift*.89+rand()-.5;
   const levels=[
    .58+.05*Math.sin(t*19)+.032*Math.cos(t*32),
    elevation(t),
    .55+.09*Math.sin(t*13+.3)+.05*Math.cos(t*17)+.18*Math.abs(t),
    .75+.045*Math.cos(t*15)-.14*Math.abs(t)
   ];
   const y=levels[layer]*height+drift;
   c.fillRect(x,y,1.2,height-y);
   if(rand()<.4){
    c.beginPath();
    c.arc(x,y,rand()*height*.019+.35,0,Math.PI*2);
    c.fill();
   }
  }
  c.fillStyle=dark?'#11223635':'#fffce540';
  for(let j=0;j<span*.9&&layer===1;j++){
   const t=rand()-.5;
   const x=peak+t*span;
   const y=(elevation(t)+rand()*.32)*height;
   c.fillRect(x,y,rand()*1.7,.8);
  }
 }
 function wall(left,right,top,bottom){
  c.save();
  c.beginPath();
  c.moveTo(left,top);
  c.lineTo(right,top);
  c.lineTo(right+6,bottom);
  c.lineTo(left-6,bottom);
  c.closePath();
  c.clip();
  c.fillStyle=mix(86);
  c.fill();
  for(let y=top;y<bottom;y+=4){
   for(let x=left-12;x<right+7;){
    const w=4+rand()*6;
    c.fillStyle=mix(40+rand()*25);
    c.fillRect(x,y,w-.65,3.4);
    x+=w;
   }
  }
  c.restore();
 }
 // Tottori Nishi campus above the Sannomaru stonework.
 wall(peak+span*.16,width,height*.68,height*.86);
 c.save();
 c.translate(peak-span*.024,height*.79);
 c.scale(Math.min(span/220,height/145),height/145);
 const ivory=dark?'#a5afb7':'#fff9e9';
 const shadow=dark?'#667785':'#c6c6bc';
 const glass=dark?'#263345':'#41596a';
 function rect(x,y,w,h,color){
  c.fillStyle=color;
  c.fillRect(x,y,w,h);
 }
 function wing(x,y,bays,rows){
  const w=bays*10+3;
  rect(x+w,y+2,6,rows*9,shadow);
  rect(x,y,w,rows*9+2,ivory);
  rect(x-1,y-1,w+8,1.6,glass);
  for(let r=0;r<rows;r++){
   const top=y+r*9+2;
   rect(x,top+6,w,1,shadow);
   for(let i=0;i<bays;i++){
    const left=x+2+i*10;
    rect(left,top,8,6,glass);
    rect(left,top+1,8,4,rand()<(dark?.35:.09)?'#ffd18b':'#7e9ca6');
    rect(left+3.5,top,.9,6,ivory);
   }
  }
 }
 wing(-73,-28,5,3);
 wing(-34,-37,8,4);
 rect(-32,-41,15,4,shadow);
 rect(-33,-42,16,1.5,glass);
 rect(-43,-22,33,23,shadow);
 rect(-44,-23,35,2,ivory);
 rect(-41,-19,29,9,glass);
 for(let x=-40;x<-12;x+=3)rect(x,-19,1,9,ivory);
 rect(-38,-8,22,9,glass);
 rect(-28,-8,1,9,ivory);
 rect(-45,-10,37,2,ivory);
 for(const [x,size] of [[-74,11],[-59,7],[-4,5],[45,9],[55,13],[68,8]]){
  rect(x,-size,2,size,glass);
  for(let n=0;n<13;n++){
   c.fillStyle=mix(n<7?97:73);
   c.beginPath();
   c.arc(x+(rand()-.5)*size,-size*(.65+rand()*.88),size*.45,0,Math.PI*2);
   c.fill();
  }
 }
 c.restore();
 wall(0,width,height*.79,height*.921);
 c.fillStyle=mix(21);
 c.fillRect(0,height*.915,width,height*.09);
 c.fillStyle=mix(40);
 for(let j=0;j<width/6;j++)c.fillRect(rand()*width,height*(.92+rand()*.08),rand()*14,.7);
 c.strokeStyle=ink;
 c.lineWidth=1.2;
 for(const [offset,y] of [[-.38,.36],[-.33,.29],[-.29,.35]]){
  const x=peak+span*offset;
  c.beginPath();
  c.moveTo(x-4,y*height);
  c.quadraticCurveTo(x-1,y*height,x,y*height+2);
  c.quadraticCurveTo(x+1,y*height,x+4,y*height-1);
  c.stroke();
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
