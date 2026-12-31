// Server only. One outbound socket per warm process, never one per visitor.
// Cold starts, channel limits and runtimes without WebSocket keep using REST.
import {createClient} from '@supabase/supabase-js';

const rooms=new Map();
let socket;
let cooldown=0;
function drop(id,entry){
  if(rooms.get(id)!==entry)return;
  rooms.delete(id);
  clearTimeout(entry.timer);
  // A new burst must not reuse a client that is in the middle of disconnecting.
  if(!rooms.size)socket=null;
  for(const ch of entry.channels)entry.client.removeChannel(ch).catch(()=>{});
}

export function warmRelay(topics){
  const env=process.env,key=env.SUPABASE_SERVICE_ROLE_KEY;
  if(env.MOON_RELAY==='off' || !key?.startsWith('ey') || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
     typeof WebSocket==='undefined' || cooldown>Date.now())return;
  const id=topics[0];
  let entry=rooms.get(id);
  if(entry && Date.now()-entry.touched>=30000){drop(id,entry);entry=null;}
  if(!entry){
    if(rooms.size>=10)return;
    try{
      if(!socket){
        const client=createClient(env.SUPABASE_URL||env.NEXT_PUBLIC_SUPABASE_URL,env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
          {accessToken:async()=>key});
        socket={client,ready:client.realtime.setAuth(key)};
      }
      entry={client:socket.client,channels:[],joined:new Set()};
      rooms.set(id,entry);
      socket.ready.then(()=>{
        if(rooms.get(id)!==entry)return;
        for(const topic of topics){
          const ch=entry.client.channel(topic,{config:{private:true,broadcast:{ack:true,self:false}}});
          entry.channels.push(ch);
          ch.subscribe(status=>{
            if(rooms.get(id)!==entry)return;
            if(status==='SUBSCRIBED')entry.joined.add(topic);
            else {
              cooldown=Date.now()+30000;
              drop(id,entry);
            }
          });
        }
      }).catch(()=>{cooldown=Date.now()+30000;drop(id,entry);});
    }catch{cooldown=Date.now()+30000;return;}
  }
  clearTimeout(entry.timer);
  entry.touched=Date.now();
  entry.timer=setTimeout(()=>drop(id,entry),30000);
  entry.timer.unref?.();
}

export async function relay(messages){
  const id=messages[0].topic,entry=rooms.get(id);
  if(!entry || entry.joined.size!==messages.length || messages.some(m=>!entry.joined.has(m.topic)))return messages;
  const results=await Promise.all(messages.map(async({event,payload},i)=>{
    try{
      return await entry.channels[i].send({type:'broadcast',event,payload},{timeout:900})==='ok';
    }catch{return false;}
  }));
  if(results.some(ok=>!ok)){
    console.warn('Realtime socket acknowledgement missing; retry via HTTP');
    drop(id,entry);
  }
  return messages.filter((_,i)=>!results[i]);
}

export function releaseRelay(id){
  const entry=rooms.get(id);
  if(entry)drop(id,entry);
}

export function closeRelays(){
  for(const [id,entry] of rooms)drop(id,entry);
}
