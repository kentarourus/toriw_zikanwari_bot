export function navigation(switched){
 const mobile=matchMedia('(max-width:780px)');
 const buttons=[...document.querySelectorAll('.dock button')];
 const sections=buttons.map(b=>document.getElementById(b.dataset.target));
 let pinned=false;
 function select(id){
  if(id===document.body.dataset.tab)return;
  document.body.dataset.tab=id;
  for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.target===id));
 }
 function track(){
  if(pinned||!mobile.matches)return;
  const max=document.documentElement.scrollHeight-innerHeight;
  const top=Math.min(160,innerHeight*.25);
  const end=Math.min(max,scrollY+sections[2].getBoundingClientRect().top-top);
  const middle=Math.min(end*.65,scrollY+sections[1].getBoundingClientRect().top-top);
  select(scrollY<=1?'schedule':scrollY>=end-2?'related-links':scrollY>=middle?'news':'schedule');
 }
 function release(){pinned=false}
 for(const e of ['wheel','touchmove','keydown','pointerdown'])window.addEventListener(e,release,{passive:true});
 let frame=0;
 window.addEventListener('scroll',()=>{
  if(!frame&&!pinned&&mobile.matches)frame=requestAnimationFrame(()=>{frame=0;track()});
 },{passive:true});
 window.addEventListener('resize',()=>{release();track()});
 window.addEventListener('pageshow',track);
 return function switchTab(id,swipe=false){
  switched(document.body.dataset.tab,id,swipe);
  select(id);
  document.dispatchEvent(new Event('tabchange'));
  const section=document.getElementById(id);
  if(!mobile.matches){section.scrollIntoView({block:'nearest'});return}
  pinned=true;
  const top=id==='schedule'?0:Math.max(0,scrollY+section.getBoundingClientRect().top-14);
  window.scrollTo({top,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 };
}
