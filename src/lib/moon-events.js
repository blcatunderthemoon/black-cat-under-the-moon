// SSE frames can split across byte chunks, including inside a Chinese character.
export async function consumeEvents(stream,receive){
  const decoder=new TextDecoder();
  const reader=stream.getReader();
  let buffer='';
  try{
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      buffer+=decoder.decode(value,{stream:true});
      let end;
      while((end=buffer.indexOf('\n\n'))!==-1){
        const frame=buffer.slice(0,end);
        buffer=buffer.slice(end+2);
        if(!frame.startsWith('data: '))continue;
        const data=frame.slice(6);
        if(data==='refresh')await receive(null);
        else await receive(JSON.parse(data));
      }
    }
  }finally{reader.releaseLock();}
}
