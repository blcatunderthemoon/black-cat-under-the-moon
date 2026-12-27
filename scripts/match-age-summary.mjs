import env from '@next/env';
import {createClient} from '@supabase/supabase-js';
import {pickLatestResponsesPerPerson} from '../src/lib/response-dedupe.js';
env.loadEnvConfig(process.cwd());
const db=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
const rows=[];
for(;;){
 const {data,error,count}=await db.from('responses').select('id,created_at,email,normalized_email,user_id,age,claim_status',{count:'exact'}).order('id').range(rows.length,rows.length+499);
 if(error) throw Error(error.message);
 rows.push(...data);
 if(rows.length===count)break;
 if(!data.length) throw Error('Incomplete');
}
const active=rows.filter(r=>[null,'unclaimed','claimed'].includes(r.claim_status));
const real=active.filter(r=>!/@example\.(com|org|net)\.?$/i.test((r.normalized_email||r.email||'').trim()));
const people=pickLatestResponsesPerPerson(real);
const ages=people.map(r=>r.age).filter(a=>Number.isInteger(a)&&a>=18&&a<=100).sort((a,b)=>a-b);
const n=(lo,hi)=>ages.filter(a=>a>=lo&&a<=hi).length;
console.log({rows:rows.length,active:active.length,real:real.length,people:people.length,adult:ages.length,under18:people.filter(r=>r.age>0&&r.age<18).length,median:(ages[Math.floor((ages.length-1)/2)]+ages[Math.floor(ages.length/2)])/2,dates:[rows[0]?.created_at,rows.at(-1)?.created_at]});
for(const [lo,hi] of [[18,20],[21,23],[24,26],[27,29],[30,32],[33,35],[36,100],[22,30],[18,25],[18,29],[20,29],[21,30],[22,32],[23,32],[24,33],[25,34],[25,35],[21,35],[18,35]])console.log(lo,hi,n(lo,hi),(100*n(lo,hi)/ages.length).toFixed(1));
for(const width of [9,10,12])console.log('best',Array.from({length:25},(_,i)=>[18+i,17+i+width,n(18+i,17+i+width)]).sort((a,b)=>b[2]-a[2])[0]);
