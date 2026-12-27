require('@next/env').loadEnvConfig(process.cwd());
const {createClient}=require('@supabase/supabase-js');
const {blockedEmail}=require('../src/lib/email-domain.cjs');
const env=process.env;
const db=createClient(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
async function audit(){
 const hits=[],counts={};let total=0;
 for(let page=1;;page++){
 const {data,error}=await db.auth.admin.listUsers({page,perPage:300});
 if(error)throw error;
 for(const u of data.users){
 total++;
 if(!u.email||!blockedEmail(u.email))continue;
 const host=u.email.split('@').pop().toLowerCase();
 counts[host]=(counts[host]||0)+1;
 hits.push(u);
 }
 if(!data.nextPage||!data.users.length)break;
 }
 console.log({total,hits:hits.length,counts});
 const buckets=await db.storage.listBuckets();
 console.log('media',buckets.data?.filter(b=>b.id.startsWith('moon-')).map(b=>[b.id,b.public,b.file_size_limit]),buckets.error?.message);
 return hits;
}
if(require.main===module)audit().catch(e=>{console.error(e.code,e.message);process.exitCode=1});
module.exports={audit,db};
