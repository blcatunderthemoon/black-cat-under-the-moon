import {useState,useEffect,useRef,useId} from 'react';
import {surveys,timingChoices} from '../lib/moon-insights';
import {UiImageIcon} from './UiIcons';
import s from '../styles/Eros.module.css';

export function resizePhoto(source,size=1200){
  const w=source.videoWidth || source.naturalWidth, h=source.videoHeight || source.naturalHeight;
  if(!w || !h) throw Error();
  const canvas=document.createElement('canvas');
  const ratio=Math.min(size/Math.max(w,h),1);
  canvas.width=Math.round(w*ratio);
  canvas.height=Math.round(h*ratio);
  canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/jpeg',0.84);
}

export function ObjectPhoto({blob}){
  const [url,set]=useState('');
  useEffect(()=>{
    if(!blob) return;
    const path=URL.createObjectURL(blob);
    set(path);
    return ()=>URL.revokeObjectURL(path);
  },[blob]);
  return blob&&url?<img className={s.picture} src={url} alt="私人相片"/>:null;
}

function CatPortrait({animate}){
  const heart=useId();
  return <svg aria-hidden="true" className={animate?s.catArrives:s.catPortrait} viewBox="0 0 1280 1280" width="192" height="192">
    <defs>
      <clipPath id={heart}>
        <path d="M490 196 C479 90 584 52 632 136 C702 54 790 100 771 194 Q757 267 633 332 Q514 273 490 196Z"/>
      </clipPath>
    </defs>
    <image href="/moon-unlock.webp" width="1280" height="1280"/>
    <g className={s.unlockHeart}>
      <image href="/moon-unlock.webp" width="1280" height="1280" clipPath={'url(#'+heart+')'}/>
    </g>
    <g className={s.unlockBlink}>
      {[464,810].map(x=><g key={x} transform={'translate('+x+' 655)'}>
        <ellipse rx="96" ry="102" fill="#392c42"/>
        <path d="M-71 12 Q0 -54 71 12" fill="none" stroke="#180f20" strokeWidth="19" strokeLinecap="round"/>
      </g>)}
    </g>
  </svg>;
}

function Exchange({j,token,patch,revealSeen}){
  const [photo,set]=useState('');
  const [other,show]=useState(null);
  const [error,tell]=useState('');
  const [loading,wait]=useState(false);
  const fileRef=useRef(null);
  const [animate,setAnimate]=useState(()=>j.available && !revealSeen.current);
  useEffect(()=>{if(j.available)revealSeen.current=true;},[j.available,revealSeen]);
  async function preview(file){
    if(!file)return;
    tell('');
    if(file.size>5242880)return tell('請揀 5 MB 或以下嘅相片。');
    wait(true);
    const image=new Image();
    const url=URL.createObjectURL(file);
    try{
      image.src=url;
      await image.decode();
      set(resizePhoto(image));
    }catch{tell('讀唔到張相，試吓 JPEG 或 PNG。');}
    finally{URL.revokeObjectURL(url);wait(false);}
  }
  const request=useRef(null);
  const visible=useRef(false);
  function hide(){
    visible.current=false;
    request.current?.abort();
    request.current=null;
    show(null);
    wait(false);
  }
  useEffect(()=>{
    if(!j.available)return;
    function shortcut(e){
      if(!request.current || e.repeat)return;
      const capture=e.key==='PrintScreen'||e.code==='PrintScreen'||
        (e.metaKey && e.shiftKey && ['Digit3','Digit4','Digit5','KeyS'].includes(e.code));
      const record=e.metaKey && e.altKey && e.code==='KeyR';
      if(!capture && !record)return;
      const wasVisible=visible.current;
      hide();
      tell('已收起相片，請勿截圖或錄屏。');
      if(wasVisible)fetch('/api/eros/room',{
        method:'PATCH',keepalive:true,
        headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
        body:JSON.stringify({action:'photoSignal',type:record?'record':'capture'})
      }).catch(()=>{});
    }
    window.addEventListener('keydown',shortcut,true);
    const events=['blur','pagehide','beforeprint','pointerup','pointercancel'];
    events.forEach(name=>window.addEventListener(name,hide));
    document.addEventListener('visibilitychange',hide);
    return ()=>{
      window.removeEventListener('keydown',shortcut,true);
      request.current?.abort();
      events.forEach(name=>window.removeEventListener(name,hide));
      document.removeEventListener('visibilitychange',hide);
    };
  },[j.available,token]);
  async function view(){
    if(request.current || document.hidden)return;
    const controller=new AbortController();
    request.current=controller;
    wait(true);
    try{
      const r=await fetch('/api/eros/room?photo=1',{headers:{Authorization:'Bearer '+token},cache:'no-store',signal:controller.signal});
      if(!r.ok)throw Error();
      const blob=await r.blob();
      if(controller.signal.aborted || document.hidden)return;
      const code=r.headers.get('X-Moon-Viewer');
      if(!/^[A-F0-9]{12}$/.test(code||''))throw Error();
      visible.current=true;
      show({blob,code});setAnimate(false);tell('');
    }catch{if(!controller.signal.aborted)tell('暫時睇唔到，請再試。');}
    finally{if(request.current===controller)wait(false);}
  }
  if(j.declined)return <p>今次唔換相，繼續傾偈。</p>;
  return <div className={s.exchange+' ph-no-capture'}>
    {j.revealed ? <>
      {j.available ? <>
        <div className={s.privateFrame} onContextMenu={e=>e.preventDefault()}>
          {other?<><ObjectPhoto blob={other.blob}/><span aria-hidden="true">{[0,1,2].map(n=><b key={n}>☾ {other.code}</b>)}</span></>:<>
            <CatPortrait animate={animate}/>
            <strong role="status">相片解鎖咗！</strong>
          </>}
        </div>
        <button type="button" className={s.photoCta+' '+s.holdPhoto}
          onContextMenu={e=>e.preventDefault()} onBlur={hide}
          onPointerDown={e=>{
            if(!e.isPrimary || e.button!==0)return;
            e.currentTarget.setPointerCapture(e.pointerId);
            view();
          }}
          onLostPointerCapture={hide}
          onKeyDown={e=>{
            if(e.key===' ' || e.key==='Enter'){
              e.preventDefault();
              if(!e.repeat)view();
            }
          }}
          onKeyUp={e=>{if(e.key===' ' || e.key==='Enter')hide();}}>
          {loading?'載入中…':other?'放手收起':'按住睇相'}
        </button>
        <small>換相後 7 日內可睇 · 請勿截圖、錄屏或轉發</small>
      </>:<div className={s.expiredPhoto} role="status">
        <svg aria-hidden="true" width="48" height="48" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 37H10a5 5 0 0 1-5-5V12a5 5 0 0 1 5-5h24a5 5 0 0 1 5 5v7"/>
          <circle cx="15" cy="16" r="3"/>
          <path d="m6 32 10-9 5 4 9-10 4 4M30 31v-3a5 5 0 0 1 10 0v3"/>
          <rect x="27" y="31" width="16" height="12" rx="3"/><path d="M35 36v2"/>
        </svg>
        <strong>相片已過期</strong>
        <small>為保障私隱，已經唔可以再睇呢張相。</small>
      </div>}
      {j.canChoose && <div className={s.photoChoice}>
        <small>{j.bothYes?'你哋都想繼續了解對方。':'雙方都想繼續先會通知對方'}</small>
        <div className={s.choicePair} role="group" aria-label="之後想點樣繼續">
          <button className={j.choice!=='later'?s.continuePhoto:undefined} aria-pressed={j.choice==='yes'} onClick={()=>patch('choice',{text:'yes'})}>繼續了解</button>
          <button aria-pressed={j.choice==='later'} onClick={()=>patch('choice',{text:'later'})}>再諗吓</button>
        </div>
      </div>}
    </> : <>
      {j.uploaded ? <>
        <CatPortrait/>
        <strong role="status" className={s.waitStatus}>已提交，等緊對方<span className={s.waitDots} aria-hidden="true"><i/><i/><i/></span></strong>
        <button className={s.photoCta} onClick={()=>patch('undo')}>撤回相片</button>
      </>:<>
        <input ref={fileRef} type="file" hidden aria-label="選擇換相相片"
          accept="image/jpeg,image/png,image/heic,image/webp" onChange={e=>{preview(e.target.files[0]);e.target.value='';}}/>
        <button className={s.photoTile} type="button" disabled={loading} onClick={()=>fileRef.current?.click()}>
          {photo?<><img src={photo} alt="我嘅相片預覽"/><span>重新揀相</span></>:
            <><UiImageIcon size={34}/><strong>{loading?'讀取中…':'揀一張相'}</strong><small>最多 5 MB</small></>}
        </button>
        <small>雙方確認先交換 · 解鎖前可撤回</small>
        {photo && <>
          <small>請勿截圖、錄屏或轉發。相片有個人水印，部分截圖或錄屏快捷鍵會觸發收相，管理員可見代碼、時間同類別。網站無法全面偵測或阻止，請謹慎揀相。</small>
          <button disabled={loading||!!error} className={s.photoCta} onClick={()=>patch('photo',{image:photo,consent:true})}>確認交換呢張相</button>
        </>}
      </>}
    </>}
    {error && <span role="alert">{error}</span>}
  </div>;
}

function Pulse({stage,patch,study}){
  const [timing,chooseTiming]=useState('0');
  const [values,set]=useState(['','','']);
  return <details open className="ph-no-capture">
    <summary>自願回訪 · {stage==='third'?'第三日':stage==='before'?'換相前':'換相後'}</summary>
    <p>1 代表最低，5 代表最高。只作研究，對方睇唔到答案。</p>
    {surveys[stage].map((label,i)=><label key={i}>{label}
      <select value={values[i]} onChange={e=>set(values.map((v,k)=>i===k?e.target.value:v))}>
        <option value="">揀一項</option>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}
      </select></label>)}
    {study && stage==='third' && <label>你想幾時換相？
      <select value={timing} onChange={e=>chooseTiming(e.target.value)}>
        <option value="0">略過呢題</option>
        {timingChoices.map((label,i)=><option value={i+1} key={label}>{label}</option>)}
      </select>
    </label>}
    <button disabled={values.includes('')} onClick={()=>patch('survey',{text:values.join('')+(study && stage==='third'?timing:''),id:stage})}>提交回訪</button>
    <button className={s.leave} onClick={()=>patch('survey',{text:'skip',id:stage})}>跳過</button>
  </details>;
}

import {CatTrail} from './MoonKitten';

export function Journey({j,token,patch,busy,celebrate,exchange,revealSeen}){
  const [note,set]=useState('');
  if(!j) return null;
  if(exchange && j.eligible && j.reveal)return <fieldset disabled={busy} className={s.journey}>
    <Exchange key={j.available?'open':j.uploaded?'waiting':'pick'} j={j} token={token} patch={patch} revealSeen={revealSeen}/>
  </fieldset>;
  return <fieldset disabled={busy} className={s.journey}>
    <CatTrail j={j} celebrate={celebrate}/>
    {j.canExtend && (j.extended?<p>你已同意延長交流期。</p>:<button onClick={()=>patch('extend')}>同意延長至 {new Date(j.deadline).toLocaleString('zh-HK',{timeZone:'Asia/Hong_Kong'})}（香港）</button>)}
    {j.reveal && j.start>0 && !j.eligible && Date.now()>=j.deadline && <p>今次未能解鎖相片。你哋可以繼續傾偈。</p>}
    {j.appreciation ? <p>對方欣賞你嘅地方 · {j.appreciation}</p> :
      j.day>=Math.max(1,j.days-1) && !j.revealed && <details>
        <summary>留一句欣賞對方嘅說話（自願）</summary>
        <p>兩個人都寫咗先睇到，未公開前可以撤回。</p>
        {j.note?<><p>{j.note}</p><button onClick={()=>patch('note',{text:''})}>撤回</button></>:
        <><textarea maxLength={160} value={note} onChange={e=>set(e.target.value)} aria-label="欣賞對方嘅地方"/>
        <button disabled={!note.trim()} onClick={()=>patch('note',{text:note})}>收好呢句說話</button></>}
      </details>}
    {j.stage && <Pulse study={j.study} key={j.stage} stage={j.stage} patch={patch}/>}

  </fieldset>;
}

export function Safety({messages,room,patch,busy,test}){
  const [seq,choose]=useState(''), [reason,select]=useState('騷擾');
  const others=messages.filter(m=>m.side!==room.side);
  const picked=others.find(m=>String(m.seq)===seq);
  return <fieldset className={s.safetyForm} disabled={busy}>
      <label>舉報原因<select value={reason} onChange={e=>select(e.target.value)}>
        {['騷擾','冒認','詐騙','不當內容','其他'].map(r=><option key={r}>{r}</option>)}
      </select></label>
      <label>自願提供一條對方訊息<select value={seq} onChange={e=>choose(e.target.value)}>
        <option value="">不附訊息</option>{others.map(m=><option key={m.seq} value={m.seq}>{m.text.slice(0,28)}</option>)}
      </select></label>
      {picked && <p>將提交嘅內容：{picked.text}</p>}
      <p>只會交所選原因同證據俾管理員，最多保存 30 日。舉報後仍可封鎖。</p>
      <div className={s.safetyActions}>
        <button onClick={()=>patch('report',{text:reason,id:picked?seq:''})}>提交舉報</button>
        <button onClick={()=>patch('block')}>封鎖並結束</button>
      </div>
      {!test && <button className={s.leave} onClick={()=>patch('withdrawStudy')}>撤回研究同意</button>}
  </fieldset>;
}
