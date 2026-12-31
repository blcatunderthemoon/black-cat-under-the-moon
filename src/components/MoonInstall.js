import {useEffect,useRef,useState} from 'react';
import s from '../styles/Eros.module.css';

import MoonKitten from './MoonKitten';

const hideKey='moon-hide-install';

function isIOSDevice(){
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
}

function isAndroidDevice(){
  return /Android/i.test(navigator.userAgent);
}

function isInAppBrowser(){
  const ua=navigator.userAgent||'';
  if (/\b(FBAN|FBAV|Instagram|Threads|Barcelona|Line\/|MicroMessenger|TikTok|Snapchat|Twitter)\b/i.test(ua)) return true;
  if (/Android/i.test(ua) && /\bwv\b/i.test(ua)) return true;
  if (/iPhone|iPad|iPod/i.test(ua) && /AppleWebKit/i.test(ua) && !/Version\/|CriOS|FxiOS|EdgiOS/i.test(ua) && !/Safari/i.test(ua)) return true;
  return false;
}

function isIOSSafari(){
  const ua=navigator.userAgent||'';
  return isIOSDevice() && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|mercury/i.test(ua);
}

export default function MoonInstall(){
  const [visible,show]=useState(false);
  function dismiss(){
    show(false);
    try{localStorage.setItem(hideKey,'1');}catch{}
  }
  const prompt=useRef(null),guide=useRef(null);
  const [installed,setInstalled]=useState(false);
  const [ios,setIOS]=useState(false);
  const [android,setAndroid]=useState(false);
  const [inApp,setInApp]=useState(false);
  const [iosSafari,setIOSSafari]=useState(false);
  const [update,setUpdate]=useState(false);
  useEffect(()=>{
    const standalone=window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    setInstalled(!!standalone);
    setIOS(isIOSDevice());
    setAndroid(isAndroidDevice());
    setInApp(isInAppBrowser());
    setIOSSafari(isIOSSafari());
    const mobile=isAndroidDevice() || isIOSDevice();
    let hidden=false;
    try{hidden=localStorage.getItem(hideKey)==='1';}catch{}
    const offer=mobile && !standalone && !hidden;
    const timer=offer?setTimeout(()=>show(true),1500):null;
    const capture=e=>{if(offer){e.preventDefault();prompt.current=e;}};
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
      clearTimeout(timer);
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
  if(installed || !visible)return null;
  const installLabel=android && !ios ? '安裝應用程式' : '加入主畫面';
  return <div className={s.install}>
    <aside className={s.installCard} aria-label="安裝提示">
      <MoonKitten/>
      <button type="button" onClick={install}>{installLabel}</button>
      <button type="button" aria-label="關閉安裝提示" onClick={dismiss}>×</button>
    </aside>
    <dialog ref={guide} aria-label="安裝到主畫面">
      <strong>{installLabel}</strong>
      {inApp ? <p>而家喺其他 App 入面。請先用 {ios?'Safari':'Chrome'} 開啟呢個網站，再{ios?'加入主畫面':'安裝應用程式'}。</p>
        : ios && !iosSafari ? <ol><li>請改用 Safari 開啟呢個網站。</li><li>撳「分享」，再揀「加入主畫面」。</li><li>如見「以網頁 App 開啟」就開啟，再撳「加入」。</li></ol>
        : ios ? <ol><li>用 Safari 開啟呢個網站。</li><li>撳「分享」，再揀「加入主畫面」。</li><li>如見「以網頁 App 開啟」就開啟，再撳「加入」。</li></ol>
        : <p>請打開 Chrome 選單，揀「安裝應用程式」或「加入主畫面」。如果未見到安裝，請確認用緊 Chrome，而唔係其他 App 入面嘅瀏覽器。</p>}
      <p>每次重新載入都會使用最新網頁，毋須重新安裝。</p>
      <button onClick={()=>guide.current.close()}>知道了</button>
    </dialog>
  </div>;
}
