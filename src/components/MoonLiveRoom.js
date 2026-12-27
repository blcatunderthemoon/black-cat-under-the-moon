import {useEffect,useState,useRef} from 'react';
import s from '../styles/Eros.module.css';
import {containsContact} from '../lib/eros-contact';

import {activityClock,appendPage,pageSize} from '../lib/moon-history';
import {consumeEvents} from '../lib/moon-events';
import MoonDaily from './MoonDaily';
import MoonConversation from './MoonConversation';
import {Journey,Safety} from './MoonJourney';
const endpoint='/api/eros/room';
export default function LiveRoom({token,test}) {
  const [room,setRoom]=useState(null);
  const [messages,show]=useState([]);
  const [history,browse]=useState(null);
  const [paging,turn]=useState(false);
  const [oldest,setOldest]=useState(1);
  const [idle,setIdle]=useState(false);
  const activity=useRef(null),pageRequest=useRef(0);
  const visible=history??messages;
  const [text,write]=useState('');
  const [pledge,agree]=useState(false);
  const prompt=useRef(false);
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
    let stopped=false,controller,timeout,pending=false,again=false,paused=false;
    const clock=activityClock(mode=>{
      if(mode==='poll'){read();return;}
      paused=mode!=='live';
      setIdle(mode==='idle');
      controller?.abort();
      clearTimeout(timeout);
      connected.current=false;
      connect(false);
      if(!paused)listen();
    });
    activity.current=clock;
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
        if(!res.ok){
          if(res.status===401 || res.status===403)update({status:'ended'});
          tell(data.error);
          return;
        }
        const received=data.messages?.some(m=>m.seq>last.current);
        update(data);
        if(received)clock.touch();
      } catch {if(!stopped) connect(false);}
      finally {
        pending=false;
        if(again){again=false;read();}
      }
    }
    async function listen(){
      if(document.hidden || stopped || paused) return;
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
          if(message)clock.touch();
          if(!message || message.seq>last.current+1){read();return;}
          if(message.seq===last.current+1){
            last.current=message.seq;
            show(old=>appendPage(old,[message]));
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
    function visibility(){clock.visibility(document.hidden);}
    visibility();
    
    document.addEventListener('visibilitychange',visibility);
    const timer=setInterval(()=>{if(!paused && !connected.current) read();},4000);
    return ()=>{
      stopped=true;
      clock.stop();
      activity.current=null;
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
      pageRequest.current++;
      browse(null);
      draft.current=null;
      setOutgoing(null);
      show([]);write('');tell('');
    }
    if(data.firstSeq && data.lastSeq>=last.current){
      setOldest(data.firstSeq);
      show(old=>old[0]?.seq<data.firstSeq?old.filter(m=>m.seq>=data.firstSeq):old);
      browse(old=>old && old[0].seq<data.firstSeq?null:old);
    }
    const fresh=data.messages?.filter(m=>m.seq>last.current);
    if(fresh?.length){
      last.current=fresh.at(-1).seq;
      show(old=>appendPage(old,fresh));
    }
    setRoom(prev=>({status:data.status,side:data.side,card:data.card,journey:data.journey,expires:data.expires,
      daily:data.status==='active' && data.card ? data.daily??prev?.daily : null}));
  }
  function latest(){
    pageRequest.current++;
    turn(false);
    browse(null);
  }
  async function page(direction){
    if(paging || !visible.length)return;
    const before=direction<0?visible[0].seq:visible.at(-1).seq+pageSize+1;
    if(direction>0 && before>last.current){latest();return;}
    const request=++pageRequest.current;
    turn(true);
    try{
      const res=await fetch(endpoint+'?before='+before,{headers:{Authorization:'Bearer '+token},cache:'no-store'});
      const data=await res.json();
      if(terminal.current || request!==pageRequest.current)return;
      if(res.status===401 || res.status===403){update({status:'ended'});tell(data.error);return;}
      if(!res.ok)throw Error();
      if(data.status==='ended'){update(data);return;}
      if(!data.messages?.length){latest();tell('呢段紀錄已經過期。');return;}
      setOldest(data.firstSeq);
      browse(data.messages);
    }catch{if(request===pageRequest.current)tell('未能讀取舊訊息，請重試。');}
    finally{if(request===pageRequest.current)turn(false);}
  }
  useEffect(()=>{
    if(scroll.current)scroll.current.scrollTop=history?0:scroll.current.scrollHeight;
  },[history,visible.at(-1)?.seq,pendingMessage]);
  const patch=(action,body={})=>act('PATCH',{action,...body});
  async function act(method,payload){
    if(busy) return;
    if(method==='DELETE' && !confirm('確定結束今輪配對？雙方將無法再聊天，對話會清除。')) return;
    if(method==='POST'){
      if(!text.trim() || containsContact(text)) return tell('請輸入訊息，請避免提及 IG 或 Telegram。');
      if(draft.current?.text!==text) draft.current={id:crypto.randomUUID(),text,prompt:prompt.current};
      latest();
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
  const [panel,selectPanel]=useState('');
  const sheet=useRef(null),chat=useRef(null);
  const today=room?.daily?.[0];
  const tools=[room?.card && '話題',today && '默契題',room?.card && '雙人報告',room?.journey?.eligible?'換相':'進度'];
  function open(name){
    selectPanel(name);
    sheet.current.showModal();
    sheet.current.scrollTop=0;
  }
  useEffect(()=>{
    const viewport=window.visualViewport;
    if(!active || !viewport)return;
    function resize(){
      if(!chat.current || viewport.scale!==1)return;
      chat.current.style.setProperty('--screen',viewport.height+'px');

    }
    resize();
    viewport.addEventListener('resize',resize);

    return ()=>{
      viewport.removeEventListener('resize',resize);

    };
  },[active]);
  const touch=()=>activity.current?.touch();
  return <section ref={chat} className={active?s.chat+" "+s.live:s.chat} onPointerDown={touch} onKeyDown={touch} onWheel={touch}>
    {!active && <><small>{test?'測試配對 · '+(room?.side?.toUpperCase()||''):'月下配對'}</small>
    <h2>{!room?'讀取邀請中…':ended?'配對已結束':active?'月下聊天室':room.status==='waiting'?'你已接受配對':'你有一個新配對'}</h2></>}
    {room && !ended && <>
      {active ? <>
        <div className={s.roomBar}>
          <strong>☾ 月下聊天室{test?' · '+room.side.toUpperCase():''}</strong>
          <small>{idle?'閒置中':online?'已連線':'同步中…'}</small>
          <button className={s.leave} onClick={()=>open('安全')}>安全</button>
        </div>
        <nav className={s.tools} aria-label="聊天工具">
          {tools.filter(Boolean).map(name=><button key={name} onClick={()=>open(name)} aria-haspopup="dialog">
            {name}{name==='默契題' && today.theirs && <i aria-label="答案已揭曉"/>}
          </button>)}
        </nav>
        <dialog className={s.sheet} ref={sheet} aria-label={panel} onClose={()=>selectPanel('')}>
          <div className={s.roomBar}><strong>{panel}</strong>
            <button className={s.leave} onClick={()=>sheet.current.close()}>關閉</button>
          </div>
          {error && <span role="alert">{error}</span>}
          <div hidden={panel!=='默契題'}><MoonDaily daily={room.daily} busy={busy} patch={patch}/></div>
          {(panel==='換相'||panel==='進度') && <Journey j={room.journey} token={token} patch={patch} busy={busy}/>}
          {room.card && (panel==='話題'||panel==='雙人報告') && <MoonConversation card={room.card} test={test} busy={busy} patch={patch}
            report={panel==='雙人報告'} occupied={busy||!!text}
            insert={question=>{sheet.current.close();prompt.current=true;write(question);input.current?.focus();}}/>}
          {panel==='安全' && <>
            <p>請留喺站內交流，系統會檢查 IG 同 Telegram 相關字眼。</p>
      <Safety room={room} patch={patch} messages={visible} busy={busy} test={test}/>
      <br/><button className={s.leave} disabled={busy} onClick={()=>act('DELETE')}>{room.status==='invited'?'拒絕配對':'退出配對'}</button>
          </>}
        </dialog>
        {(history || visible[0]?.seq>oldest) && <nav className={s.pages} aria-label="聊天紀錄">
          <button type="button" className={s.leave} disabled={paging||visible[0]?.seq<=oldest} onClick={()=>page(-1)}>較早訊息</button>
          {history && <button type="button" className={s.leave} disabled={paging} onClick={()=>page(1)}>較新訊息</button>}
          {history && <button type="button" className={s.leave} onClick={latest}>回到最新{messages.at(-1)?.seq>history.at(-1).seq?' ↓':''}</button>}
          {paging && <small role="status">讀取中…</small>}
        </nav>}
        <div ref={scroll} role="log" className="ph-no-capture">
          {!messages.length && !pendingMessage && <p>你哋都接受咗配對。試下問對方，今日有咩小事令你開心？</p>}
          {visible.map(m=><p key={m.seq} data-mine={m.side===room.side}><b className={s.speaker}>{m.side===room.side?'我':'對方'}</b>{m.text}</p>)}
          {pendingMessage && <p data-mine="true" style={{opacity:.8}}>{outgoing.text} <small>傳送中…</small></p>}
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
      {!active && <>
      <Safety room={room} patch={patch} messages={visible} busy={busy} test={test}/>
      <br/><button className={s.leave} disabled={busy} onClick={()=>act('DELETE')}>{room.status==='invited'?'拒絕配對':'退出配對'}</button>
      </>}
    </>}
    {ended && <p>雙方已無法再傳送訊息。{!test && <button className={s.leave} disabled={busy} onClick={()=>patch('withdrawStudy')}>撤回研究同意</button>}</p>}
    {error && !panel && <span role="alert">{error}</span>}
  </section>;
}
