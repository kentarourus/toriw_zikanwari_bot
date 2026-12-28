// Compact seasonal figures, not a time-dependent sky map.
// Coordinates in the header artwork, with relative brightness and optional tint.
export const constellations={
 spring:{name:'しし座',points:[[0,12,1],[11,7,.7],[13,12,.65],[26,14,1.15],[25,10,.65],[23,7,.9],[24,3,.8],[28,1,.6],[31,3,.65]]},
 summer:{name:'はくちょう座',points:[[2,15,.85,'#ffe2aa'],[11,10,.65],[17,7,1],[25,2,1.18],[12,2,.8],[21,11,.85],[24,15,.6]]},
 autumn:{name:'カシオペヤ座',points:[[0,4,.9],[7,13,.95,'#ffddb2'],[14,6,1.1],[20,10,.88],[26,1,.78]]},
 winter:{name:'オリオン座',points:[[6,3,1.15,'#ffbd8e'],[12,1,.6],[16,4,.93],[9,8,.82],[11,7.5,.85],[13,6.8,.83],[10,10.5,.55],[8,15,.83],[17,14,1.22,'#c2e5ff']]}
};

// The scene is anchored at the bottom right. Wide screens have extra sky
// on the left; narrow ones have extra sky above the mountain.
export function starLayout(left,top,season){
 const {points}=constellations[season];
 const wide=Math.max(0,15-left);
 const tall=Math.max(0,-top);
 const narrow=Math.max(0,1-(wide+tall*3)/48);
 const cx=73-wide*.39+Math.min(21,tall*.83)+narrow*11;
 const cy=13.2-narrow*1.6+Math.min(4.6,wide*.045)-tall*.62;
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
 const xMin=Math.min(...xs),yMin=Math.min(...ys);
 const width=Math.max(...xs)-xMin,height=Math.max(...ys)-yMin;
 const extra=Math.min(8,Math.max(0,wide-10)*.075+tall*.3);
 const scale=Math.min((16+extra-narrow*2.5)/height,(35+extra*1.5)/width);
 const stars=points.map(([x,y,r,color])=>[
  cx+(x-xMin-width/2)*scale,cy+(y-yMin-height/2)*scale,r*1.22,color
 ]);
 const halfWidth=width*scale/2+5,halfHeight=height*scale/2+4;
 return {stars,near:(x,y)=>Math.abs(x-cx)<halfWidth&&Math.abs(y-cy)<halfHeight};
}
export function drawStars(ctx,left,top,season){
 const {stars,near}=starLayout(left,top,season);
 let seed=42931;
 const random=()=>((seed=seed*16807%2147483647)/2147483647);
 ctx.save();
 for(let i=0;i<(240-left)*.24;i++){
  const x=240-random()*(240-left),y=top+1+random()*(47-top);
  if(Math.hypot(x-208,y-22)<14||near(x,y))continue;
  ctx.globalAlpha=.25+random()*.51;
  ctx.fillStyle=random()<.25?'#ffe7c0':'#d7edff';
  ctx.beginPath();ctx.arc(x,y,.28+random()*.42,0,Math.PI*2);ctx.fill();
 }
 ctx.globalAlpha=1;
 for(const [x,y,r,color='#fff6dc'] of stars){
  ctx.fillStyle=color;
  ctx.shadowColor=color;ctx.shadowBlur=r*3;
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
 return near;
}
