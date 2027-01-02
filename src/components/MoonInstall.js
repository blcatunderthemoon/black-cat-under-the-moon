import {useEffect,useRef,useState} from 'react';
import {HeaderCancelIcon} from './UiIcons';
import s from '../styles/Eros.module.css';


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
    window.addEventListener('beforeinstallprompt',capture);
    window.addEventListener('appinstalled',done);
    return ()=>{
      clearTimeout(timer);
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
  if(installed || !visible)return null;
  const installLabel=android && !ios ? '安裝應用程式' : '加入主畫面';
  return <div className={s.install}>
    <aside className={s.installCard} aria-label="安裝提示">
      <i className={s.wizardCat} aria-hidden="true"/>
      <span>帶黑貓返屋企</span>
      <button type="button" onClick={install} aria-haspopup="dialog">加去主畫面</button>
      <button type="button" aria-label="關閉安裝提示" onClick={dismiss}><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M4 4l10 10M14 4 4 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg></button>
    </aside>
    <dialog ref={guide} aria-label="安裝到主畫面">
      <button type="button" className={s.popupClose} aria-label="關閉" onClick={()=>guide.current.close()}><HeaderCancelIcon size={19}/></button>
      <strong>{installLabel}</strong>
      {inApp ? <p>而家喺其他 App 入面。請先用 {ios?'Safari':'Chrome'} 開啟呢個網站，再{ios?'加入主畫面':'安裝應用程式'}。</p>
        : ios && !iosSafari ? <ol><li>請改用 Safari 開啟呢個網站。</li><li>撳「分享」，再揀「加入主畫面」。</li><li>如見「以網頁 App 開啟」就開啟，再撳「加入」。</li></ol>
        : ios ? <ol><li>用 Safari 開啟呢個網站。</li><li>撳「分享」，再揀「加入主畫面」。</li><li>如見「以網頁 App 開啟」就開啟，再撳「加入」。</li></ol>
        : <p>請打開 Chrome 選單，揀「安裝應用程式」或「加入主畫面」。如果未見到安裝，請確認用緊 Chrome，而唔係其他 App 入面嘅瀏覽器。</p>}
      <p>網站有更新時，已安裝嘅應用程式會自動用最新版本，毋須重新安裝。</p>
      <button onClick={()=>guide.current.close()}>知道了</button>
    </dialog>
  </div>;
}
