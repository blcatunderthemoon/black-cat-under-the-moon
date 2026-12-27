import {useEffect,useRef,useState} from 'react';
import s from '../styles/Eros.module.css';

export default function MoonInstall(){
  const prompt=useRef(null),guide=useRef(null);
  const [installed,setInstalled]=useState(false);
  const [ios,setIOS]=useState(false);
  const [update,setUpdate]=useState(false);
  useEffect(()=>{
    const standalone=window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    setInstalled(!!standalone);
    setIOS(/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1));
    const capture=e=>{e.preventDefault();prompt.current=e;};
    const done=()=>{prompt.current=null;guide.current?.close();setInstalled(true);};
    let last=Date.now();
    async function check(){
      if(!standalone || document.hidden || Date.now()-last<300000)return;
      last=Date.now();
      try{
        const res=await fetch('/api/eros/version',{cache:'no-store'});
        if(!res.ok)return;
        const {version}=await res.json();
        if(version && version!==process.env.NEXT_PUBLIC_MOON_BUILD)setUpdate(true);
      }catch{/* Keep the current page usable offline. */}
    }
    document.addEventListener('visibilitychange',check);
    window.addEventListener('beforeinstallprompt',capture);
    window.addEventListener('appinstalled',done);
    return ()=>{
      document.removeEventListener('visibilitychange',check);
      window.removeEventListener('beforeinstallprompt',capture);
      window.removeEventListener('appinstalled',done);
    };
  },[]);
  async function install(){
    const event=prompt.current;
    if(event){
      prompt.current=null;
      try{
        await event.prompt();
        if((await event.userChoice).outcome==='accepted')setInstalled(true);
        return;
      }catch{/* Browser menu fallback. */}
    }
    guide.current?.showModal();
  }
  if(update)return <div className={s.updateApp}>有新版本，重新載入會清除未交嘅草稿。
    <button onClick={()=>location.reload()}>立即更新</button>
    <button onClick={()=>setUpdate(false)}>稍後</button>
  </div>;
  if(installed)return null;
  return <div className={s.install}>
    <button type="button" onClick={install}>安裝到主畫面</button>
    <dialog ref={guide} aria-label="安裝到主畫面">
      <strong>加入主畫面</strong>
      {ios?<ol><li>用 Safari 開啟呢個網站。</li><li>撳「分享」，再揀「加入主畫面」。</li><li>如見「以網頁 App 開啟」就開啟，再撳「加入」。</li></ol>:
        <p>請打開瀏覽器選單，揀「安裝應用程式」或「加入主畫面」。如果喺其他 App 入面，請先用瀏覽器開啟。</p>}
      <p>每次重新載入都會使用最新網頁，毋須重新安裝。</p>
      <button onClick={()=>guide.current.close()}>知道了</button>
    </dialog>
  </div>;
}
