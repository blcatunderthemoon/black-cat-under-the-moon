import {CheckSelfie} from '../components/MoonVerification';
import MoonForm from '../components/MoonForm';
import LiveRoom from '../components/MoonLiveRoom';
import Head from 'next/head';
import {useRouter} from 'next/router';
import { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth-context';
import { experiment } from '../lib/eros-store';
import { initial } from '../lib/eros-rules';
import s from '../styles/Eros.module.css';

export async function getServerSideProps({res}) {
  if (process.env.SITE_MODE === 'classic') return {redirect:{destination:'/index.html',permanent:false}};
  res.setHeader('Cache-Control','private, no-store');
  try { return {props:{start:await experiment()}}; }
  catch { return {props:{start:{rules:initial,offline:true}}}; }
}

export default function Home({start}) {
  const [now,setNow]=useState(0);
  const invited=useRouter().query.invite==='1';
  const {session,loading} = useAuth();
  const testPair = session?.user?.app_metadata?.eros_test_pair;
  const token = session?.access_token;
  const [data,set] = useState(start);
  const [filling,begin]=useState(false);
  const [busy,wait] = useState(false);
  const [error,tell] = useState('');
  const {rules:r,count,joined,offline} = data;
  useEffect(()=>{
    if(!r.closeAt) return;
    setNow(Date.now());
    const timer=setInterval(()=>setNow(Date.now()),15000);
    return ()=>clearInterval(timer);
  },[r.closeAt]);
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
      if (!res.ok) tell(d.error); else begin(false);
    } catch { tell('未能確認結果，請重新載入。'); }
    finally { wait(false); }
  }
  return <main className={s.home}>
    <Head>
      <link rel="manifest" href="/moon.webmanifest"/>
      <link rel="apple-touch-icon" href="/apple-touch-icon.png"/>
      <meta name="apple-mobile-web-app-capable" content="yes"/>
      <meta name="apple-mobile-web-app-title" content="Black Cat"/>
      <meta name="theme-color" content="#1e1230"/>
      <title>{'Black Cat Under The Moon · ' + r.title}</title></Head>
    <header><a href={token?'/account':'/login?redirect=/'}>{token?'我的帳戶':'登入'}</a></header>

    {(testPair || data.matched || data.previousPair) && token ? <LiveRoom key={session.user.id} test={!!testPair} token={token}/> : <article>
      {filling && token && !joined ? <MoonForm rules={r} busy={busy} cancel={()=>begin(false)} onSubmit={register}/> : <>
      <div className={s.brand}>
        <div className={s.scene} aria-hidden="true">
          <i/><i/><i/><i/><i/><i/>
          <img src="/BlackCatPixLogo.png" alt="" width="140" height="140"/>
        </div>
        <span>Black Cat</span><span>Under <strong>The Moon</strong></span>
      </div>
      <div className={s.landing}>
        <small>✦　{r.title}　✦</small>
        <h1>用 {r.days} 日，慢慢認識你。</h1>
        <p>一對一匿名傾偈，{r.reveal?'兩個人都願意先換相。':'由文字開始。'}</p>
        <div className={s.facts}>{r.minAge}–{r.maxAge} 歲　·　最多 {r.limit/2} 對</div>
      {invited && !busy && !loading && !data.matched && <p role="status">{token?'呢個帳戶暫時冇有效邀請。請確認用返收到通知嘅帳戶登入，或者配對已結束。':'請用收到通知嘅帳戶登入。'}</p>}
      <section aria-live="polite">
        {busy||loading ? '載入中…' : joined ? <>{data.finalized?'多謝你參加，今輪未能安排配對。':'多謝你填好問卷！如果搵到合適嘅人，我哋會用電郵邀請你。你亦可以返嚟睇配對結果。'}{r.selfie && !data.finalized && token && <CheckSelfie token={token}/>}<br/><button onClick={()=>{if(confirm('確定撤回問卷及退出今輪配對？')) register('DELETE');}}>{data.matched?'退出配對':'撤回報名'}</button></>
          : offline ? '暫時未能讀取招募狀態，請稍後再試。'
          : data.finalized ? '今輪配對已完成' : r.closeAt>0 && now>=r.closeAt ? '今輪問卷已截止，多謝支持。' : r.applications>0 && count>=r.applications ? '今期問卷已額滿' : !r.open ? '暫未開放報名'
          : !token ? <a href="/login?redirect=/">登入參加配對 →</a>
          : <button className={s.mainAction} onClick={()=>{begin(true);tell('');window.scrollTo(0,0);}}>填寫配對問卷 →</button>}
      </section>
      {r.closeAt>0 && r.open && <small>香港時間 {new Date(r.closeAt+28800000).toISOString().slice(0,16).replace('T',' ')} 截止</small>}
      <details className={s.how}>
        <summary>了解配對玩法</summary>
        <ol>
          <li>填今期問卷，分享生活習慣同擇偶偏好。每人只可以填一次。唔係先到先得，名額有限，未必人人配到。</li>
          <li>雙方年齡同身份偏好要互相符合，再按相處方式配對。每人最多一位，成功先寄電郵。請喺收到邀請後 {r.inviteHours} 小時內登入確認。</li>
          <li>雙方都接受配對，就可以開始傾偈。你可以隨時退出。{r.prompts?'有話題卡陪你開口。':''}{r.reveal?'由互相回覆起計，滿 '+r.days+' 日並有 '+r.activeDays+' 日雙方都傾過，先可自願換相。':''}</li>
        </ol>
      </details>
      </div></>}
      {error && <p role="alert">{error}</p>}
    </article>}
    <details className={s.install}><summary>安裝到主畫面</summary>
      iPhone／iPad 請用 Safari 開啟，撳「分享」→「加入主畫面」，如有「以網頁 App 開啟」就開啟，再撳「加入」。如喺社交平台內開啟，請先轉去 Safari。其他瀏覽器可於選單搵「安裝應用程式」或「加入主畫面」。
    </details>
    <footer>Black Cat Under The Moon <a href="/privacy.html">私隱政策</a></footer>
  </main>;
}
