export const pageSize=50;
export function appendPage(previous,incoming){
  if(!incoming.length)return previous;
  const end=previous.at(-1)?.seq??0;
  const fresh=incoming.filter(m=>m.seq>end);
  if(!fresh.length)return previous;
  // A long absence can skip an entire page. Never splice two distant ranges.
  return (fresh[0].seq>end+1?fresh:previous.concat(fresh)).slice(-pageSize);
}

// Only real interaction or a received message extends the live window.
// Heartbeats and SSE reconnects must not restart it.
export function activityClock(onChange,clock=globalThis){
  let idle=false,hidden=false,stopped=false,timer,poll;
  function clear(){
    clock.clearTimeout(timer);
    clock.clearInterval(poll);
  }
  function touch(){
    if(hidden || stopped)return;
    clear();
    timer=clock.setTimeout(()=>{
      idle=true;
      poll=clock.setInterval(()=>onChange('poll'),60000);
      onChange('idle');
    },120000);
    if(idle){
      idle=false;
      onChange('live');
    }
  }
  return {
    touch,
    visibility(value){
      if(stopped)return;
      hidden=value;
      clear();
      idle=true;
      if(hidden)onChange('hidden');
      else touch();
    },
    stop(){stopped=true;clear();}
  };
}
