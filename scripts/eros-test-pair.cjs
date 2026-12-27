const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {createClient} = require('@supabase/supabase-js');
require('@next/env').loadEnvConfig(process.cwd());
const env = process.env;
const url = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
const db = createClient(url,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const dir = path.join(env.LOCALAPPDATA,'Eros');
const file = path.join(dir,'test-pair.json');
fs.mkdirSync(dir,{recursive:true});
if (!fs.existsSync(file)) {
  const pair = crypto.randomUUID();
  const accounts = ['a','b'].map(side=>({
    side,email:'eros-'+side+'-'+pair.slice(0,10)+'@example.com',
    password:crypto.randomBytes(22).toString('base64url')+'aA!7'
  }));
  fs.writeFileSync(file,JSON.stringify({url,pair,accounts},null,2),{flag:'wx',mode:0o600});
}
const state = JSON.parse(fs.readFileSync(file,'utf8'));
async function main(){
  if(state.url!==url) throw Error('Project mismatch');
  for(const a of state.accounts){
    if(!a.id){
      const {data,error} = await db.auth.admin.createUser({
        email:a.email,password:a.password,email_confirm:true,
        app_metadata:{eros_test_pair:state.pair,eros_side:a.side},
        user_metadata:{display_name:'Eros Test '+a.side.toUpperCase()}
      });
      if(error) throw error;
      a.id=data.user.id;
      fs.writeFileSync(file,JSON.stringify(state,null,2));
    }
    const client=createClient(url,env.NEXT_PUBLIC_SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data,error}=await client.auth.signInWithPassword({email:a.email,password:a.password});
    if(error) throw error;
    if(data.user.id!==a.id || data.user.app_metadata.eros_test_pair!==state.pair) throw Error('Pair mismatch');
    await client.auth.signOut({scope:'local'});
    console.log(a.side,'verified');
  }
  console.log(file);
}
main().catch(e=>{console.error(e.code,e.message);process.exitCode=1;});
