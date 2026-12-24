import fs from 'node:fs';
const root='dist/classes/';
const read=p=>fs.readFileSync(root+p,'utf8').replaceAll('\r\n','\n');
const template=read('3-1/index.html');
for(const id of fs.readdirSync(root).filter(id=>/^\d-\d$/.test(id)&&id!=='3-1')){
 const [grade,num]=id.split('-');
 const body=read(id+'/index.html').match(/<body [^>]+>/)[0];
 if(!body.includes('data-sheet-id=')||!body.includes('/'+id+'.json'))throw Error(id);
 const page=template.replace(/<details id="usage">[\s\S]*?<\/details>/,'')
 .replaceAll('3-1',id).replaceAll('3–1',grade+'–'+num)
 .replaceAll('3年1組',grade+'年'+num+'組')
 .replace('3<span>年</span>1<span>組',grade+'<span>年</span>'+num+'<span>組')
 .replace(/<body [^>]+>/,body.replace(/ data-tab="[^"]+"/,'').replace('>',' data-tab="schedule">'))
 .replace(/(["'])(?:\.\/)?(app\.js|view\.js|weather\.js|style\.css)\1/g,'$1../../assets/classroom/$2$1');
 fs.writeFileSync(root+id+'/index.html',page);
 const worker=read('3-1/sw.js').replaceAll('3-1',id).replaceAll('school-daybook-31-','school-daybook-'+grade+num+'-')
 .replace(/'\.\/(app\.js|view\.js|weather\.js|style\.css)'/g,"'../../assets/classroom/$1'");
 fs.writeFileSync(root+id+'/sw.js',worker);
}
fs.mkdirSync('dist/assets/classroom',{recursive:true});
for(const name of ['app.js','style.css','view.js','weather.js'])fs.copyFileSync(root+'3-1/'+name,'dist/assets/classroom/'+name);
