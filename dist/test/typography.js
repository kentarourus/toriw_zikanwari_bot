export const types={A:'Zen Old Mincho',B:'Shippori Mincho',C:'Zen Kaku Gothic New',D:'Klee One',E:'Kaisei Tokumin'};

export function applyTypeface(choice){
 const font=Object.hasOwn(types,choice)?types[choice]:null;
 if(font&&!document.getElementById('font-'+choice)){
  const link=document.createElement('link');
  link.rel='stylesheet';
  link.id='font-'+choice;
  link.href='https://fonts.googleapis.com/css2?family='+font.replaceAll(' ','+')+':wght@'+(choice==='D'?'400;600':'400;700')+'&display=swap';
  link.fetchPriority='low';
  document.head.append(link);
 }
 document.documentElement.style.setProperty('--font',font?'"'+font+'",sans-serif':'system-ui,sans-serif');
}
