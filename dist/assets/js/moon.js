// Approximate geocentric Moon–Sun elongation, days from J2000.
export function moonAppearance(ms){
 const d=ms/86400000-10957.5;
 const rad=Math.PI/180;
 const D=(297.8502+12.19074912*d)*rad;
 const M=(357.5291+.98560028*d)*rad;
 const L=(134.9634+13.06499295*d)*rad;
 const F=(93.2721+13.22935024*d)*rad;
 const elongation=D+rad*(6.289*Math.sin(L)+1.274*Math.sin(2*D-L)+.658*Math.sin(2*D)
  +.214*Math.sin(2*L)-2.101*Math.sin(M)-.114*Math.sin(2*F)
  +.059*Math.sin(2*D-2*L)+.057*Math.sin(2*D-M-L));

 // Approximate ecliptic positions, then express the direction of sunlight
 // relative to the local vertical at the school (same site as the forecast).
 const sunLon=(280.4665+.98564736*d+1.915*Math.sin(M)+.020*Math.sin(2*M))*rad;
 const moonLat=rad*(5.128*Math.sin(F)+.280*Math.sin(L+F)+.277*Math.sin(L-F)
  +.173*Math.sin(2*D-F));
 const obliquity=(23.4393-.000000356*d)*rad;
 function equatorial(lon,lat){
  const ra=Math.atan2(Math.sin(lon)*Math.cos(obliquity)-Math.tan(lat)*Math.sin(obliquity),Math.cos(lon));
  const dec=Math.asin(Math.sin(lat)*Math.cos(obliquity)+Math.cos(lat)*Math.sin(obliquity)*Math.sin(lon));
  return {ra,dec};
 }
 const sun=equatorial(sunLon,0);
 const moon=equatorial(sunLon+elongation,moonLat);
 const sidereal=(280.46061837+360.98564736629*d+134.24)*rad;
 // Position angle, measured eastward from celestial north at the Moon.
 function bearing(ra,dec){
  const delta=ra-moon.ra;
  return Math.atan2(Math.sin(delta),Math.cos(moon.dec)*Math.tan(dec)-Math.sin(moon.dec)*Math.cos(delta));
 }
 const zenith=bearing(sidereal,35.508*rad);
 const sunlight=bearing(sun.ra,sun.dec);
 // Canvas angles start at the right edge and increase clockwise.
 return {elongation,rotation:zenith-sunlight-Math.PI/2};
}
export function drawMoon(ctx,x,y,r,ms){
 const {elongation,rotation}=moonAppearance(ms);
 const k=Math.cos(elongation);
 ctx.save();
 ctx.translate(x,y);
 ctx.rotate(rotation);
 ctx.scale(r,r);
 ctx.fillStyle='#fff6cc';
 ctx.beginPath();
 ctx.arc(0,0,1,-Math.PI/2,Math.PI/2);
 // Project the terminator onto the disk without painting over the sky.
 for(let i=48;i>=0;i--){
  const a=Math.PI*(i/48-.5);
  ctx.lineTo(k*Math.cos(a),Math.sin(a));
 }
 ctx.closePath();ctx.fill();
 ctx.restore();
}
