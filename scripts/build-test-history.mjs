// Rebuild /test/history/ from main's first-parent history on every Pages deploy.
// Run from the repository root with a full checkout. Never archive sheet JSON.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {posix as path} from 'node:path';
import {createHash} from 'node:crypto';

const out='dist/test/history/releases';
const currentDemo=readFileSync('scripts/test-history-demo.js','utf8').replaceAll('\r\n','\n');
const notes=JSON.parse(readFileSync('scripts/test-history-notes.json','utf8'));
const git=(args,input)=>execFileSync('git',args,{input,maxBuffer:64*1024*1024});
if(git(['rev-parse','--is-shallow-repository']).toString().trim()==='true')
 throw Error('A full checkout is required to build the archive.');
// Preserve existing preview URLs for readers who opened the first 63 releases
// before linked examples were introduced. Always use the original LF bytes.
const originalDemo=git(['show','67fcd356f0332bc2f3bd8e95673456bb885b81da:scripts/test-history-demo.js']).toString();
// Versions 64 and 65 shipped together with the five-tool sample.
const toolsDemo=git(['show','8426a1b9b2724f983ef5d6db10fca20be6020949:scripts/test-history-demo.js']).toString();
const log=git(['log','--first-parent','--reverse','--format=@@%H%x09%cI%x09%s',
 '--raw','--no-abbrev','--no-renames','--','dist/test','dist/assets/js','dist/assets/styles']).toString();
const revisions=[],ids=new Set();
for(const line of log.split('\n')){
 if(line.startsWith('@@')){
  const [sha,date,...subject]=line.slice(2).split('\t');
  revisions.push({sha,date,subject:subject.join(' '),files:[]});
 }else if(line.startsWith(':')){
  const [meta,file]=line.split('\t');
  if(!/\.(?:js|css|html|webmanifest)$/.test(file)||file.startsWith('dist/test/history/'))continue;
  const hash=meta.split(' ')[3];
  const blob=/^0+$/.test(hash)?null:hash;
  if(blob)ids.add(blob);
  revisions.at(-1).files.push({file,blob});
 }
}
// Read each unique blob once, not once per release or per import.
const raw=git(['cat-file','--batch'],[...ids].join('\n')+'\n');
const blobs=new Map(),tree=new Map();
for(let pos=0;pos<raw.length;){
 const end=raw.indexOf(10,pos);
 const [id,type,size]=raw.toString('ascii',pos,end).split(' ');
 if(type!=='blob')throw Error('Missing archive object '+id);
 blobs.set(id,raw.toString('utf8',end+1,end+1+Number(size)));
 pos=end+Number(size)+2;
}
const local=(base,src)=>path.join(path.dirname(base),src.split('?')[0]);
const quote=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
const csp="default-src 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline'; img-src data:; frame-src 'self' about:; base-uri 'none'; form-action 'none'";
function compile(entry,used){
 const imports={};
 function read(file){
  used.add(file);
  if(!tree.has(file))throw Error('Missing preview dependency '+file);
  return blobs.get(tree.get(file));
 }
 function moduleName(file){
  const key='archive/'+file;
  if(Object.hasOwn(imports,key))return key;
  imports[key]='';
  let source=read(file);
  // Replace data and telemetry adapters. The iframe CSP also blocks network access.
  if(file.endsWith('/workbook.js'))
   source='export const readWorkbook=b=>JSON.parse(new TextDecoder().decode(b))';
  if(file.endsWith('/usage.js'))
   source='export function mark(){} export function switched(){}';
  source=source.replace(/(\bfrom\s*|\bimport\s*\(?\s*)(['"])(\.[^'"]+)\2/g,
   (_,prefix,q,src)=>prefix+q+moduleName(local(file,src))+q);
  // srcdoc has no URL base of its own, and both frames of the old motion demo have opaque origins.
  source=source.replaceAll('location.href).pathname','document.baseURI).pathname')
   .replaceAll('dataset.snapshot,location.href','dataset.snapshot,document.baseURI');
  if(file.endsWith('/motion.js')||file.endsWith('/preview.js'))
   source=source.replaceAll('event.origin!==location.origin','event.origin!=="null"')
    .replaceAll('event.origin===location.origin','event.origin==="null"').replaceAll(',location.origin)',',"*")');
  imports[key]='data:text/javascript;base64,'+Buffer.from(source).toString('base64');
  return key;
 }
 let html=read(entry)
  .replace(/<link\b[^>]*>/gi,tag=>{
   const href=tag.match(/href="([^"]+)"/)?.[1];
   return href&&tag.includes('rel="stylesheet"')?'<style>'+read(local(entry,href))+'</style>':'';
  })
  .replace(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/gi,(_,src)=>
   '<script type="module">import "'+moduleName(local(entry,src))+'"</script>')
  .replace(/<iframe\b([^>]*)src="\.\/demo\.html"/g,(_,attrs)=>
   '<iframe'+attrs+'srcdoc="'+quote(compile('dist/test/demo.html',used))+'"');
 const demo=releases.length<63?originalDemo:releases.length<65?toolsDemo:currentDemo;
 const head='<meta http-equiv="Content-Security-Policy" content="'+csp+'">'+
  '<style>#usage,.version-history{display:none!important}</style>'+
  '<script>'+demo+'</script><script type="importmap">'+JSON.stringify({imports})+'</script>';
 return html.replace(/<html[^>]*>(?:\s*<head>)?/i,tag=>tag+head);
}

mkdirSync(out,{recursive:true});
const releases=[];
let used=new Set();
for(const rev of revisions){
 for(const {file,blob} of rev.files){
  if(blob)tree.set(file,blob);else tree.delete(file);
 }
 const changed=rev.files.filter(({file})=>file.startsWith('dist/test/')||used.has(file));
 if(!tree.has('dist/test/index.html')||!changed.length)continue;
 used=new Set();
 const html=compile('dist/test/index.html',used);
 // Never serve a historical document as same-origin executable HTML.
 const payload=JSON.stringify({html});
 const preview=createHash('sha256').update(payload).digest('hex').slice(0,24);
 writeFileSync(path.join(out,preview+'.json'),payload);
 const files=changed.map(({file})=>file.replace(/^dist\//,''));
 const [title,description]=notes[rev.sha.slice(0,8)]??[rev.subject,''];
 releases.push({version:releases.length+1,sha:rev.sha,date:rev.date,title,description,files,preview});
}
if(!releases.length)throw Error('No test releases found.');
writeFileSync(path.join(out,'index.json'),JSON.stringify(releases.reverse()));
console.log('Built '+releases.length+' test releases.');
