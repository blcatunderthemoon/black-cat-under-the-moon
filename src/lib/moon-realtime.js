import {relay,warmRelay,releaseRelay} from './moon-relay.js';
import {createHmac} from 'node:crypto';

// Never expose the other account ID or a Redis key to a subscriber.
export function inbox(ctx,side){
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!key)return null;
  const room=createHmac('sha256',key).update(ctx.room).digest('hex');
  const owner=ctx.test?'qa:'+ctx.room.split(':').pop()+':'+side:
    'user:'+ctx.pair[side==='a'?0:1].slice(5);
  return 'moon:v1:'+room+':'+owner;
}

export function prepareRelay(ctx){
  warmRelay([inbox(ctx,'a'),inbox(ctx,'b')]);
}

// Publish only canonical committed rows. Retries must never broadcast a changed draft.
export async function broadcast(ctx,action,data,id,send=fetch){
  if(['read','download','report','withdrawStudy','survey'].includes(action) || data.denied || data.limited)return;
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!key)return;
  if(data.status==='ended')releaseRelay(inbox(ctx,'a'));
  const row=action==='send' && data.messages?.find(m=>m.id===id && m.side===ctx.side);
  const payload=row?{seq:row.seq,side:row.side,id:row.id,text:row.text}:{refresh:true};
  let messages=['a','b'].map(side=>({topic:inbox(ctx,side),private:true,event:'room',payload}));
  if(send===fetch && action==='send' && row){
    messages=await relay(messages);
    if(!messages.length)return 'ws';
  }
  const base=process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const headers={apikey:key,'Content-Type':'application/json'};
  if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key;
  const response=await send(new URL('/realtime/v1/api/broadcast',base),{
    method:'POST',headers,body:JSON.stringify({messages}),signal:AbortSignal.timeout(3500)
  });
  await response.body?.cancel().catch(()=>{});
  if(!response.ok)throw Object.assign(Error('Broadcast failed'),{status:response.status});
  return 'http';
}
