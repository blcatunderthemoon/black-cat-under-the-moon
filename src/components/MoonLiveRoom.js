import {useEffect,useState,useRef} from 'react';
import s from '../styles/Eros.module.css';
import {containsContact} from '../lib/eros-contact';

import {consumeEvents} from '../lib/moon-events';
import {Journey,Safety} from './MoonJourney';
const endpoint='/api/eros/room';
export default function LiveRoom({token,test}) {
  const [room,setRoom]=useState(null);
  const [messages,show]=useState([]);
  const [text,write]=useState('');
  const [pledge,agree]=useState(false);
  const prompt=useRef(false);
  const [choice,choose]=useState(0);
  const input=useRef(null);
  const [busy,wait]=useState(false);
  const [error,tell]=useState('');
  const [online,connect]=useState(false);
  const connected=useRef(false);
  const last=useRef(0), version=useRef(0), draft=useRef(null), scroll=useRef(null);
  const terminal=useRef(false);
  const ended=room?.status==='ended';
  const [outgoing,setOutgoing]=useState(null);
  const pendingMessage=outgoing && !messages.some(m=>m.side===room?.side && m.id===outgoing.id);
  useEffect(()=>{
    if(ended) return;
    let stopped=false,controller,timeout,pending=false,again=false;
    const headers={Authorization:'Bearer '+token};
    async function read(){
      if(stopped || document.hidden) return;
      if(pending){again=true;return;}
      pending=true;
      const ticket=version.current;
      try {
        const res=await fetch(endpoint+'?after='+last.current,{headers});
        const data=await res.json();
        if(stopped || ticket!==version.current) return;
        if(!res.ok){tell(data.error);return;}
        update(data);
      } catch {if(!stopped) connect(false);}
      finally {
        pending=false;
        if(again){again=false;read();}
      }
    }
    async function listen(){
      if(document.hidden || stopped) return;
      const current=new AbortController();
      controller=current;
      read();
      try {
        const res=await fetch(endpoint+'?stream=1',{headers,signal:current.signal});
        if(!res.ok || !res.body) throw Error();
        await consumeEvents(res.body,message=>{
          if(stopped || terminal.current || current.signal.aborted || document.hidden)return;
          connected.current=true;
          connect(true);
          if(!message || message.seq>last.current+1){read();return;}
          if(message.seq===last.current+1){
            last.current=message.seq;
            show(old=>old.concat(message).slice(-1000));
          }
        });
      } catch {} finally {
        if(!stopped && !current.signal.aborted){
          connected.current=false;
          connect(false);
          timeout=setTimeout(listen,3000);
        }
      }
    }
    function visibility(){
      controller?.abort();
      clearTimeout(timeout);
      connected.current=false;
      connect(false);
      if(!document.hidden) listen();
    }
    listen();
    
    document.addEventListener('visibilitychange',visibility);
    const timer=setInterval(()=>{if(!connected.current) read();},4000);
    return ()=>{
      stopped=true;
      controller?.abort();
      clearTimeout(timeout);
      
      document.removeEventListener('visibilitychange',visibility);
      clearInterval(timer);
    };
  },[token,ended]);



  function update(data){
    if(terminal.current)return;
    if(data.status==='ended'){
      terminal.current=true;
      draft.current=null;
      setOutgoing(null);
      show([]);write('');tell('');
    }
    const fresh=data.messages?.filter(m=>m.seq>last.current);
    if(fresh?.length){
      last.current=fresh.at(-1).seq;
      show(old=>old.concat(fresh).slice(-1000));
    }
    setRoom({status:data.status,side:data.side,card:data.card,journey:data.journey,expires:data.expires});
  }
  useEffect(()=>{
    if(scroll.current) scroll.current.scrollTop=scroll.current.scrollHeight;
  },[messages.at(-1)?.seq,pendingMessage]);
  const patch=(action,body={})=>act('PATCH',{action,...body});
  async function act(method,payload){
    if(busy) return;
    if(method==='DELETE' && !confirm('確定結束今輪配對？雙方將無法再聊天，對話會清除。')) return;
    if(method==='POST'){
      if(!text.trim() || containsContact(text)) return tell('請輸入訊息，避免社交平台、帳號或聯絡資料。');
      if(draft.current?.text!==text) draft.current={id:crypto.randomUUID(),text,prompt:prompt.current};
      setOutgoing(draft.current);
    }
    wait(true);
    tell('');
    version.current++;
    try {
      const res=await fetch(endpoint+'?after='+last.current,{method,
        headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
        body:JSON.stringify(method==='POST'?draft.current:method==='PUT'?{pledge}:payload)});
      const data=await res.json();
      if(!res.ok) return tell(data.error || '請稍後再試');
      version.current++;
      if(method==='POST'){write('');draft.current=null;prompt.current=false;}
      if(payload?.action==='report') tell(test?'測試舉報完成，冇提交真人資料。':'已收到舉報。');
      update(data);
      if(payload?.action==='withdrawStudy') tell('已撤回研究同意。');
    } catch {tell('連線中斷，請重試。');}
    finally {setOutgoing(null);wait(false);}
  }

  const active=room?.status==='active';
  return <section className={s.chat}>
    <small>{test?'測試配對 · '+(room?.side?.toUpperCase()||''):'月下配對'}</small>
    <h2>{!room?'讀取邀請中…':ended?'配對已結束':active?'月下聊天室':room.status==='waiting'?'你已接受配對':'你有一個新配對'}</h2>
    {room && !ended && <>
      {active ? <>
        <p>{online?'已連線':'同步中…'} · 請留喺站內交流，系統會自動檢查聯絡資料。</p>
        <Journey j={room.journey} token={token} patch={patch} busy={busy}/>
        {room.card && <details className={s.topic} open={messages.length===0}>
          <summary>第 {room.card.day} 日 · 你哋嘅話題{test?'（示例）':''}</summary>
          <p>{room.card.insight} {room.card.rhythm}</p>
          <strong>{room.card.prompts[choice]}</strong><br/>
          <button disabled={busy || !!text} onClick={()=>{prompt.current=true;write(room.card.prompts[choice]);input.current?.focus();}}>放入輸入框</button>
          <button className={s.leave} onClick={()=>choose((choice+1)%room.card.prompts.length)}>換一條</button>
        </details>}
        <div ref={scroll} role="log" className="ph-no-capture">
          {!messages.length && !pendingMessage && <p>你哋都接受咗配對。試下問對方，今日有咩小事令你開心？</p>}
          {messages.map(m=><p key={m.seq} style={{textAlign:m.side===room.side?'right':'left'}}>{m.side===room.side?'我':'對方'}　{m.text}</p>)}
          {pendingMessage && <p style={{textAlign:'right',opacity:.8}}>我　{outgoing.text} <small>傳送中…</small></p>}
        </div>
        <form onSubmit={e=>{e.preventDefault();act('POST');}}>
          <input ref={input} aria-label="訊息" className="ph-no-capture" placeholder="寫低想講嘅說話…" value={text} maxLength={500} required readOnly={busy} onChange={e=>{if(!e.target.value)prompt.current=false;write(e.target.value);}}/>
          <button disabled={busy}>{outgoing?'傳送中…':draft.current?.text===text?'重試':'傳送'}</button>
        </form>
      </> : room.status==='waiting' ? <p>等緊對方接受。雙方確認後會自動進入聊天室，你亦可以稍後再登入。</p> : <>
        <p>我哋根據你哋今期嘅問卷，搵到一位同你互相符合條件嘅朋友。想唔想由一句你好開始？雙方都接受先會開放對話。</p>
        <label><input type="checkbox" checked={pledge} onChange={e=>agree(e.target.checked)}/> 我會真誠交流，唔冒認他人、唔索取站外聯絡方法，尊重彼此界線。</label><br/>
        <button disabled={busy||!pledge} onClick={()=>act('PUT')}>接受配對</button>
      </>}
      {room.expires && <p>邀請有效至 {new Date(room.expires).toLocaleString('zh-HK',{timeZone:'Asia/Hong_Kong'})}（香港）</p>}
      <Safety room={room} patch={patch} messages={messages} busy={busy} test={test}/>
      <br/><button className={s.leave} disabled={busy} onClick={()=>act('DELETE')}>{room.status==='invited'?'拒絕配對':'退出配對'}</button>
    </>}
    {ended && <p>雙方已無法再傳送訊息。{!test && <button className={s.leave} disabled={busy} onClick={()=>patch('withdrawStudy')}>撤回研究同意</button>}</p>}
    <span role="alert">{error}</span>
  </section>;
}
