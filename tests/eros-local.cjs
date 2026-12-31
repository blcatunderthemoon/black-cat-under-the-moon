const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');


require('@next/env').loadEnvConfig(process.cwd());
const {accounts}=JSON.parse(fs.readFileSync(path.join(process.env.LOCALAPPDATA,'Eros','test-pair.json'),'utf8'));
const base='http://127.0.0.1:3180';
async function main(){
  for(const {email,password} of accounts){
    const login=await fetch(base+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})});
    assert.equal(login.status,200,'login');
    const {access_token}=await login.json();
    const headers={Authorization:'Bearer '+access_token,'Content-Type':'application/json'};
    const url=base+'/api/eros/room';
    const room=await fetch(url,{headers});
    assert.equal(room.status,200,'room');
    const d=await room.json();
    assert(d.side && d.status!=='ended');
    assert.match(d.topic,/^moon:v1:[0-9a-f]{64}:qa:/);
    assert.equal((await fetch(url,{headers,method:'POST',body:JSON.stringify({text:'i.g @foo'})})).status,422);
    assert.equal((await fetch(base+'/api/eros/registration',{headers})).status,403);
    console.log(d.side,'login, room, contact rejection and quota isolation OK');
  }
  for(const route of ['/','/login?redirect=%2F%3Finvite%3D1','/?invite=1','/dashboard/eros','/moon.webmanifest','/apple-touch-icon.png']){
    const r=await fetch(base+route,{redirect:'manual'});
    assert.equal(r.status,200);
    if(route==='/') assert((await r.text()).includes('moon.webmanifest'));
    console.log(route,r.status);
  }
}
main().catch(e=>{console.error(e.message,e.actual);process.exitCode=1});
