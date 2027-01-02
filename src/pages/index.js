import {MoonWordmark,PixelWords} from '../components/AuthBrandHeader';
import MoonInstall from '../components/MoonInstall';
import {CheckSelfie} from '../components/MoonVerification';
import MoonForm from '../components/MoonForm';
import MoonSample from '../components/MoonSample';
import MoonNotifySheet from '../components/MoonNotifySheet';
import {ForumLockIcon,UiCameraIcon} from '../components/UiIcons';
import {RoomConfirm} from '../components/MoonConfirm';
import LiveRoom from '../components/MoonLiveRoom';
import Head from 'next/head';
import {useRouter} from 'next/router';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../lib/auth-context';
import { experiment } from '../lib/eros-store';
import { initial } from '../lib/eros-rules';
import {channelFromSearch} from '../lib/moon-channel';
import s from '../styles/Eros.module.css';

export async function getServerSideProps({res}) {
  if (process.env.SITE_MODE === 'classic') return {redirect:{destination:'/index.html',permanent:false}};
  res.setHeader('Cache-Control','private, no-store');
  try { return {props:{start:await experiment()}}; }
  catch { return {props:{start:{rules:initial,offline:true}}}; }
}

function SelfieDetails({token}) {
  const [open,setOpen]=useState(false);
  return <details onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary><UiCameraIcon size={20}/>自願自拍確認
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 6 5 5 5-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" fill="none"/></svg>
    </summary>
    {open && <CheckSelfie token={token}/>}
  </details>;
}

export default function Home({start}) {
  const [now,setNow]=useState(0);
  const invited=useRouter().query.invite==='1';
  const {session,loading} = useAuth();
  const testPair = session?.user?.app_metadata?.eros_test_pair;
  const token = session?.access_token;
  const [data,set] = useState(start);
  const [howOpen,setHowOpen]=useState(false);
  const [notifyOpen,setNotifyOpen]=useState(false);
  const leaveDialog=useRef(null);
  const howDetailsRef=useRef(null);
  const [filling,begin]=useState(false);
  const [leftUser,setLeftUser]=useState(null);
  const [busy,wait] = useState(false);
  const [error,tell] = useState('');
  const {rules:r,count,joined,offline,enrolled,skipThisRound} = data;
  useEffect(()=>{
    if(!r.closeAt) return;
    setNow(Date.now());
    const timer=setInterval(()=>setNow(Date.now()),15000);
    return ()=>clearInterval(timer);
  },[r.closeAt]);
  useEffect(()=>{
    const channel=channelFromSearch(window.location.search);
    if(channel==='unknown') return;
    try{sessionStorage.setItem('moon-channel',channel);}catch{}
  },[]);
  useEffect(()=>{
    let active = true;
    if(!token) set(start);
    if (token && !testPair) {
      wait(true);
      fetch('/api/eros/registration',{headers:{Authorization:'Bearer '+token}})
        .then(res=>res.json()).then(d=>{if(active) d.rules ? set(d) : tell(d.error);})
        .catch(()=>{if(active) tell('未能讀取報名狀態');})
        .finally(()=>{if(active) wait(false);});
    } else wait(false);
    return ()=>{active=false;};
  },[token,start,testPair]);
  async function register(method,fields={}) {
    wait(true);
    tell('');
    try {
      const res = await fetch('/api/eros/registration',{method,headers:{
        Authorization:'Bearer '+token,'Content-Type':'application/json'
      },body:JSON.stringify({adult:true,...fields,revision:r.revision})});
      const d = await res.json();
      if (d.rules) set(d);
      if (!res.ok) tell(d.error); else {begin(false);setLeftUser(method==='DELETE'?session.user.id:null);}
    } catch { tell('未能確認結果，請重新載入。'); }
    finally { wait(false); }
  }
  const closedPair = !busy && !loading && !joined && !offline && !data.finalized
    && !(r.closeAt > 0 && now >= r.closeAt)
    && !(r.applications > 0 && count >= r.applications)
    && !r.open;
  const phase = token && !loading && !offline && (
    joined ? (data.finalized?'missed':'queued') :
    enrolled ? (skipThisRound?'skipped':'next') :
    leftUser===session.user.id ? 'left' : null
  );
  const statusCopy = {
    queued:['報名成功','名額有限，配對成功先會收到電郵邀請。'],
    missed:['今輪未配到','多謝你參加。今輪未能為你安排配對。'],
    skipped:['已退出今輪','今輪唔會再為你安排配對。'],
    next:['等待下一輪','配對成功時，我哋會用電郵通知你。'],
    left:['已退出配對活動','之後嘅輪次都唔會再自動幫你報名。']
  };
  const howBody = <>
    <ol>
      <li>新舊帳戶都要填一次新版問卷。之後每輪都會繼續參加，直至你揀退出。名額有限，未必人人配到。</li>
      <li>條件互相符合先配對。成功先寄電郵，{r.inviteHours} 小時內確認。</li>
      <li>雙方有興趣先開始傾，隨時可以退出。{r.reveal?'傾滿 '+r.days+' 日先可自願換相。':''}</li>
    </ol>
    <MoonSample/>
  </>;
  const howDetails = <details ref={howDetailsRef} className={s.how} onToggle={closedPair ? event => {
    const open=event.currentTarget.open;
    setHowOpen(open);
    if(open) setNotifyOpen(false);
  } : undefined}>
    <summary><span>了解配對玩法</span></summary>
    {!closedPair && howBody}
  </details>;
  return <main className={s.home}>
    <Head>
      <title>{'Black Cat Under The Moon · ' + r.title}</title>
      <link rel="stylesheet" href="/css/site-chrome.css?v=20270101footer2" />
    </Head>
    <header>
      <a href={token?'/account':'/login?redirect=/'}>{token?<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="7" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>:<ForumLockIcon size={15}/>}{token?'我的帳戶':'登入'}</a>
    </header>

    {(testPair || data.matched || data.previousPair) && token ? <LiveRoom enrolled={enrolled} key={session.user.id} test={!!testPair} token={token}/> : phase ? <article className={s.matchStatus}>
      <div aria-live="polite">
        <img src="/BlackCatPixLogo.png" width="76" height="76" alt=""/>
        <h1>{statusCopy[phase][0]}</h1>
        {phase==='queued' && <ol className={s.matchSteps} aria-label="配對進度">
          <li><span aria-hidden="true">✓</span>已交問卷</li>
          <li aria-current="step"><span/>等緊配對</li>
          <li><span/>收到邀請</li>
        </ol>}
        <p>{statusCopy[phase][1]}</p>
        {phase==='queued' && r.closeAt>0 && now>0 && <small>{now>=r.closeAt?'今輪已截止報名':new Date(r.closeAt+28800000).toISOString().slice(5,16).replace('T',' ')+' 截止報名（香港時間）'}</small>}
        {phase!=='left' && <small>之後符合條件嘅輪次會自動參加。</small>}
        {invited && <p>呢個帳戶暫時冇有效邀請，請確認登入咗收信嘅帳戶。</p>}
      </div>
      {phase==='queued' && r.selfie && <SelfieDetails token={token}/>}
      {phase==='left' ? <button onClick={()=>setLeftUser(null)}>返回首頁</button> :
        <button type="button" className={s.leave} disabled={busy} aria-haspopup="dialog" onClick={()=>leaveDialog.current.showModal()}>退出配對活動</button>}
      {error && <p role="alert">{error}</p>}
    </article> : <article>
      {filling && token && !joined ? <MoonForm rules={r} busy={busy} cancel={()=>begin(false)} onSubmit={register}/> : <>
      <div className={s.brand}>
        <div className={s.scene} aria-hidden="true">
          <i/><i/><i/><i/><i/><i/>
          <img src="/BlackCatPixLogo.png" alt="" width="140" height="140"/>
        </div>
        <MoonWordmark/>
      </div>
      <div className={s.landing}>
        <small>{r.title}<span aria-hidden="true">·</span><span className={s.betaLogo}><PixelWords text="BETA"/></span></small>
        <h1>試吓用 {r.days} 日<br/>慢慢認識一個人</h1>
        <div className={s.facts}><span>{r.minAge}–{r.maxAge} 歲</span><span>最多 {r.limit/2} 對</span><span>一對一匿名傾偈</span></div>
      {invited && !busy && !loading && !data.matched && <p role="status">{token?'呢個帳戶暫時冇有效邀請。請確認用返收到通知嘅帳戶登入，或者配對已結束。':'請用收到通知嘅帳戶登入。'}</p>}
      <section aria-live="polite">
        {busy||loading ? <p className={s.wait} role="status">載入中<span aria-hidden="true">…</span></p>
          : offline ? '暫時未能讀取招募狀態，請稍後再試。'
          : data.finalized ? '今輪配對已完成' : r.closeAt>0 && now>=r.closeAt ? '今輪問卷已截止，多謝支持。' : r.applications>0 && count>=r.applications ? '今期問卷已額滿' : !r.open ? <><p className={s.closedNote} role="status" aria-label="暫未開放報名"><span>- 暫未開放報名 -</span></p><div className={s.ctaPair}><MoonNotifySheet defaultEmail={session?.user?.email||''} open={notifyOpen} onOpenChange={open=>{setNotifyOpen(open);if(open){setHowOpen(false);if(howDetailsRef.current)howDetailsRef.current.open=false;}}}/>{howDetails}</div>{howOpen && <div className={s.howBody}>{howBody}</div>}</>
          : !token ? <a href="/login?redirect=/">立即參加配對 →</a>
          : <><p>舊帳戶可以照用，請重新填寫新版問卷。</p><button className={s.mainAction} onClick={()=>{begin(true);tell('');window.scrollTo(0,0);}}>填寫配對問卷 →</button></>}
      </section>
      {r.closeAt>0 && r.open && <small>香港時間 {new Date(r.closeAt+28800000).toISOString().slice(0,16).replace('T',' ')} 截止</small>}
      {!closedPair && howDetails}
      </div></>}
      {error && <p role="alert">{error}</p>}
    </article>}
    <MoonInstall/>
    <footer className="site-chrome-footer">
      <nav className="site-chrome-footer__nav" aria-label="法律與聯絡">
        <a href="/about.html">關於我們</a>
        <span className="site-chrome-footer__sep" aria-hidden="true">·</span>
        <a href="/tos.html">使用條款</a>
        <span className="site-chrome-footer__sep" aria-hidden="true">·</span>
        <a href="/privacy.html">私隱政策</a>
        <span className="site-chrome-footer__sep" aria-hidden="true">·</span>
        <a href="/refund.html">退款政策</a>
        <span className="site-chrome-footer__sep" aria-hidden="true">·</span>
        <a href="/contact.html">聯絡我們</a>
      </nav>
      <p className="site-chrome-footer__meta">© Black Cat Under The Moon</p>
    </footer>
    <RoomConfirm confirmation={leaveDialog} busy={busy} request={{title:"退出配對活動？",info:"之後輪次都唔會再自動參加。",label:"確認退出",run:()=>register("DELETE")}}/>
  </main>;
}
