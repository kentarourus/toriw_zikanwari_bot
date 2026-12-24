import {fetchStats} from './stats-api.mjs';
import {metrics} from '../dist/assets/js/usage.js';
import {appendFileSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

export function aggregate(result){
 if(!Array.isArray(result.hits)||result.more)throw Error('Incomplete results');
 const rows=new Map();
 for(const hit of result.hits){
  const code=/^\/?twtest1-([A-Za-z]+)$/.exec(hit.path)?.[1];
  if(!Object.hasOwn(metrics,code))continue;
  if(!Array.isArray(hit.stats))throw Error('Invalid event data');
  for(const row of hit.stats){
   if(!Number.isSafeInteger(row.daily)||row.daily<0)throw Error('Invalid count');
   rows.set(code,(rows.get(code)||0)+row.daily);
  }
 }
 return Object.fromEntries([...rows].filter(([,n])=>n>=5));
}
export function range(now,days){
 const end=Date.parse(new Date(now+9*3600000).toISOString().slice(0,10)+'T00:00:00+09:00');
 return {start:new Date(end-days*86400000).toISOString(),end:new Date(end-1).toISOString()};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {GOATCOUNTER_API_KEY:token,GITHUB_STEP_SUMMARY:file}=process.env;
 const site=process.env.GOATCOUNTER_SITE||JSON.parse(readFileSync('dist/stats/config.json','utf8')).site;
 if(site!=='toriw-zikanwari-bot'||!token)throw Error('Missing site configuration');
 const now=Date.now();
 const lines=['## テスト版・3年1組 操作集計（日本時間）','集計対象のページ表示ごとに各項目最大1件。人数・総クリック数ではありません。5件未満は非表示。集計遅延あり。'];
 for(const days of [1,7]){
  const span=range(now,days);
  const query=new URLSearchParams({...span,limit:100,group:'day'});
  const rows=aggregate(await fetchStats('https://'+site+'.goatcounter.com/api/v0/stats/hits?'+query,token));
  lines.push('### 前日までの'+days+'日間');
  for(const [key,n] of Object.entries(rows))lines.push('- '+metrics[key]+' '+n);
  if(!Object.keys(rows).length)lines.push('表示基準を満たす項目なし');
  console.log('TEST_USAGE '+JSON.stringify({days,...span,rows}));
 }
 if(file)appendFileSync(file,lines.join('\n')+'\n');
}
