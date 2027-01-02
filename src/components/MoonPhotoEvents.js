import React,{useEffect,useState} from 'react';

export default function MoonPhotoEvents({load,demo=false}){
  const [events,set]=useState(null);
  const [failed,fail]=useState(false);
  useEffect(()=>{
    let disposed=false,busy=false;
    async function refresh(){
      if(document.hidden||busy)return;
      busy=true;
      try{
        const rows=await load();
        if(!disposed){set(rows);fail(false);}
      }catch{if(!disposed){set(null);fail(true);}}
      finally{busy=false;}
    }
    refresh();
    const timer=setInterval(refresh,30000);
    document.addEventListener('visibilitychange',refresh);
    if(demo)window.addEventListener('storage',refresh);
    return ()=>{
      disposed=true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange',refresh);
      window.removeEventListener('storage',refresh);
    };
  },[load,demo]);
  return <details style={{padding:'1rem',maxWidth:'100%',overflowWrap:'anywhere'}} open={demo||undefined}>
    <summary style={{cursor:'pointer'}}><span role="status">{demo?'本機模擬 · ':''}換相私隱提示 · {failed?'讀取失敗':events?events.length+' 條':'讀取中…'}</span></summary>
    <p>只係瀏覽器收到嘅快捷鍵訊號，無法證實截圖或錄屏。香港時間，每 30 秒更新。</p>
    <div style={{maxHeight:'45vh',overflowY:'auto'}}>
      {events?.map(({at,code,type})=><p key={at+code+type}>
        {new Date(at).toLocaleString('zh-HK',{timeZone:'Asia/Hong_Kong'})} · <code>{code}</code> · 疑似{type==='record'?'錄屏':'截圖'}快捷鍵
      </p>)}
    </div>
  </details>;
}
