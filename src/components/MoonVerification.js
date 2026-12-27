import Script from 'next/script';
import {useEffect,useRef,useState} from 'react';
import {resizePhoto} from './MoonJourney';
import s from '../styles/Eros.module.css';

export function HumanCheck({onToken}){
  const key=process.env.NEXT_PUBLIC_CF_TURNSTILE_SITE_KEY;
  const ref=useRef(null);
  const [ready,set]=useState(false);
  useEffect(()=>{
    if(!ready || !key || !ref.current) return;
    const id=window.turnstile.render(ref.current,{sitekey:key,action:'moon_join',size:'flexible',theme:'dark',
      callback:onToken,'expired-callback':()=>onToken('')});
    return ()=>window.turnstile.remove(id);
  },[ready,key,onToken]);
  return key?<><Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={()=>set(true)}/><div ref={ref}/></>:null;
}

export function CheckSelfie({token}){
  const [state,set]=useState({});
  const [preview,show]=useState(null);
  const [note,tell]=useState('');
  const [busy,wait]=useState(false);
  const [consent,agree]=useState(false);
  const camera=useRef(null),session=useRef(null);
  function stop(){
    session.current?.getTracks().forEach(t=>t.stop());
    session.current=null;
  }
  async function act(method){
    wait(true);tell('');stop();
    try{
      const r=await fetch('/api/eros/check',{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
        body:method==='GET'?undefined:JSON.stringify({consent,id:state.id,image:method==='PUT'?preview:undefined})});
      const data=await r.json();
      if(!r.ok) return tell(data.error);
      set(data);show(null);
      if(method==='POST'){
        const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:false});
        session.current=stream;
        if(!camera.current || document.hidden) return stop();
        camera.current.srcObject=stream;
        await camera.current.play();
      }
    }catch{stop();tell('未能開啟鏡頭或完成操作，可以跳過，不影響報名。');}
    finally {wait(false);}
  }
  useEffect(()=>{
    act('GET');
    const hide=()=>{if(document.hidden) stop();};
    document.addEventListener('visibilitychange',hide);
    return ()=>{stop();document.removeEventListener('visibilitychange',hide);};
  },[token]);
  const done=['verified','pending'].includes(state.status);
  return <fieldset className={s.journey} disabled={busy}>
    <legend>即時自拍確認 · 自願</legend>
    <p>只限指定人員核對當次動作。唔會公開或用作換相。同分時已確認嘅人數較多嘅組合優先，唔保證配對成功。</p>
    {done?<p>{state.status==='verified'?'已完成今期自拍確認。':'已收到自拍，等候人工核對。'}</p>:<>
      <label><input type="checkbox" checked={consent} onChange={e=>{agree(e.target.checked);if(!e.target.checked){stop();show(null);}}}/> 我自願提交自拍。核對後刪除，未核對最長可供查閱 24 小時。詳見私隱政策。</label>
      {state.status==='rejected' && <p>未能完成確認，可重新嘗試或跳過。</p>}
      {consent && <>
        <p>{state.pose && '請喺三分鐘內'+state.pose}</p>
        <video ref={camera} muted playsInline autoPlay className={s.picture} hidden={!!preview || state.status!=='challenge'}/>
        {preview && <img className={s.picture} src={preview} alt="自拍預覽"/>}
        {preview ? <button onClick={()=>act('PUT')}>確認上傳</button> :
          state.status==='challenge' && <button onClick={()=>{
            if(!session.current || !camera.current.videoWidth) return tell('請重新開啟鏡頭。');
            show(resizePhoto(camera.current,640));stop();
          }}>拍攝</button>}
        <button onClick={()=>act('POST')}>{state.pose?'重拍或換動作':'開啟前置鏡頭'}</button>
      </>}
    </>}
    {state.status && state.status!=='none' && <button className={s.leave} onClick={()=>{agree(false);show(null);act('DELETE');}}>撤回自拍確認</button>}
    <p role="status">{note}</p>
  </fieldset>;
}
