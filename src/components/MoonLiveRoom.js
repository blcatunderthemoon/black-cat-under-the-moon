import {useEffect,useState,useRef} from 'react';
import s from '../styles/Eros.module.css';
import {containsContact} from '../lib/eros-contact';

import {activityClock,appendPage,pageSize} from '../lib/moon-history';
import {getBrowserClient} from '../lib/auth-context';
import {exitReasons} from '../lib/moon-insights';
import MoonInvitation from './MoonInvitation';
import MoonDaily from './MoonDaily';
import MoonConversation from './MoonConversation';
import MoonKitten,{ChatTrail,PixelMoon} from './MoonKitten';
import {Journey,Safety} from './MoonJourney';
import {HeaderCancelIcon} from './UiIcons';

function ToolMark({name}){
  const marks={
    話題:<><rect x="2" y="3" width="12" height="8"/><rect x="4" y="11" width="3" height="2"/><rect x="4" y="6" width="8" height="1" fill="#2a1d3a"/><rect x="4" y="8" width="5" height="1" fill="#2a1d3a"/></>,
    默契題:<><rect x="7" y="1" width="2" height="2"/><rect x="6" y="3" width="4" height="2"/><rect x="3" y="5" width="10" height="2"/><rect x="5" y="7" width="6" height="2"/><rect x="4" y="9" width="3" height="3"/><rect x="9" y="9" width="3" height="3"/></>,
    雙人報告:<><rect x="2" y="3" width="4" height="4"/><rect x="10" y="3" width="4" height="4"/><rect x="1" y="8" width="6" height="5"/><rect x="9" y="8" width="6" height="5"/></>,
    換相:<><rect x="2" y="5" width="12" height="8"/><rect x="6" y="3" width="4" height="2"/><rect x="6" y="7" width="4" height="4" fill="#2a1d3a"/></>
  };
  return marks[name]?<svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" shapeRendering="crispEdges" fill="currentColor">{marks[name]}</svg>:null;
}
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
  useEffect(()=>{
    try{
      const saved=sessionStorage.getItem('moon-chat-draft');
      if(!saved)return;
      sessionStorage.removeItem('moon-chat-draft');
      write(saved);
    }catch{}
  },[]);
  const [pledge,agree]=useState(false);
  const prompt=useRef(false);
  const [exitForm,askExit]=useState(false),[reason,pick]=useState('');
  const reportSeen=useRef({choices:new Set()});
  const seenFeatures=useRef(new Map());
  const track=id=>{
    if(!room?.journey?.study || Date.now()-(seenFeatures.current.get(id)||0)<60000)return;
    seenFeatures.current.set(id,Date.now());
    fetch(endpoint,{method:'PATCH',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({action:'feature',id})}).then(r=>{
        if(!r.ok)seenFeatures.current.delete(id);
      }).catch(()=>seenFeatures.current.delete(id));
  };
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
    const client=getBrowserClient();
    let stopped=false,channel,pending=false,again=false,paused=false;
    const clock=activityClock(mode=>{
      if(mode==='poll'){read();return;}
      paused=mode!=='live';
      setIdle(mode==='idle');
      disconnect();
      connect(false);
      if(!paused)read();
    });
    activity.current=clock;
    const headers={Authorization:'Bearer '+token};
    async function read(){
      if(stopped || document.hidden) return;
      if(pending){again=true;return;}
      pending=true;
      const ticket=version.current;
      try {
        const res=await fetch(endpoint+'?after='+last.current+(paused?'&idle=1':''),{headers});
        const data=await res.json();
        if(stopped || ticket!==version.current) return;
        if(!res.ok){
          if(res.status===401 || res.status===403)update({status:'ended'});
          tell(data.error);
          return;
        }
        const received=data.messages?.some(m=>m.seq>last.current);
        update(data);
        if(data.status!=='ended')listen(data.topic);
        if(received)clock.touch();
      } catch {if(!stopped) connect(false);}
      finally {
        pending=false;
        if(again){again=false;read();}
      }
    }
    function disconnect(){
      const old=channel;
      channel=null;
      connected.current=false;
      if(old)client.removeChannel(old).catch(()=>{});
    }
    function listen(topic){
      if(!client || !topic || paused || stopped || document.hidden || channel)return;
      const current=client.channel(topic,{config:{private:true}});
      channel=current;
      current.on('broadcast',{event:'room'},({payload:m})=>{
        if(stopped || channel!==current || terminal.current || document.hidden)return;
        if(!Number.isSafeInteger(m?.seq) || m.seq>last.current+1){read();return;}
        if(m.seq<=last.current)return;
        clock.touch();
        last.current=m.seq;
        show(old=>appendPage(old,[m]));
      }).subscribe(status=>{
        if(stopped || channel!==current)return;
        const live=status==='SUBSCRIBED';
        connected.current=live;
        connect(live);
        if(live)read(); // close the gap between the initial read and subscription
        else if(status==='CLOSED')disconnect();
      });
    }
    function visibility(){clock.visibility(document.hidden);}
    visibility();
    
    document.addEventListener('visibilitychange',visibility);
    const timer=setInterval(()=>{if(!paused && !connected.current) read();},4000);
    const repair=setInterval(()=>{if(!paused && connected.current) read();},30000);
    return ()=>{
      stopped=true;
      clock.stop();
      activity.current=null;
      disconnect();
      clearInterval(repair);
      
      document.removeEventListener('visibilitychange',visibility);
      clearInterval(timer);
    };
  },[token,ended]);



  function update(data){
    if(terminal.current)return;
    if(data.status==='ended'){
      terminal.current=true;
      askExit(!!data.askExit);
      selectPanel('');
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
    setRoom(prev=>({status:data.status,side:data.side,intro:data.intro,notify:data.notify,card:data.card,journey:data.journey,expires:data.expires,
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
    if(method==='DELETE' && !confirm(room.status==='invited'?'確定婉拒今次配對？今輪唔會再安排其他配對。之後輪次仍會繼續，直至你退出。':'確定結束今輪配對？雙方將無法再聊天，對話會清除。之後輪次仍會繼續，直至你退出。')) return;
    if(method==='POST'){
      if(!text.trim() || containsContact(text)) return tell('請輸入訊息，避免提及 IG、Telegram 或 @帳號。');
      if(draft.current?.text!==text) draft.current={id:crypto.randomUUID(),text,prompt:!!prompt.current,source:prompt.current||undefined};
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
      if(payload?.action==='exitReason'){askExit(false);tell('多謝你嘅意見。');return;}
      if(payload?.action==='withdrawStudy')askExit(false);
      update(data);
      if(payload?.action==='withdrawStudy') tell('已撤回研究同意。');
    } catch {tell('連線中斷，請重試。');}
    finally {setOutgoing(null);wait(false);}
  }

  const active=room?.status==='active';
  const [panel,selectPanel]=useState('');
  const sheet=useRef(null),chat=useRef(null);
  const today=room?.daily?.[0];
  const tools=[room?.card && '話題',today && '默契題',room?.card && '雙人報告',room?.journey?.eligible && '換相'];
  useEffect(()=>{
    if(room?.journey?.study && (navigator.standalone || window.matchMedia('(display-mode: standalone)').matches))track('appOpen');
  },[room?.journey?.study]);
  function open(name){
    const feature={'話題':'topicOpen','默契題':'dailyOpen','雙人報告':'reportOpen'}[name];
    if(feature)track(feature);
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
    {(!room || ended) && <><small>{test?'測試配對 · '+(room?.side?.toUpperCase()||''):'月下配對'}</small>
    <h2>{!room?'讀取邀請中…':'配對已結束'}</h2></>}
    {room && !ended && <>
      {active ? <>
        <div className={s.roomBar}>
          <strong>
            <img src="/BlackCatPixLogo.png" width="28" height="28" alt=""/>
            月下聊天室{test?' · '+room.side.toUpperCase():''}
          </strong>
          <small className={s.linkStatus} data-state={idle?'idle':online?'on':'sync'}>{idle?'閒置中':online?'已連線':'同步中…'}</small>
          <span className={s.roomSplit} aria-hidden="true"/>
          <button className={s.leave+' '+s.reportFlag} aria-label="舉報與封鎖" onClick={()=>open('舉報與封鎖')}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 21V4"/>
              <path d="M5 4h11l-1.8 4L16 12H5"/>
            </svg>
          </button>
        </div>
        <ChatTrail j={room.journey} onDetails={()=>open('進度')}/>
        <nav className={s.tools} aria-label="聊天工具">
          {tools.filter(Boolean).map(name=><button key={name} onClick={()=>open(name)} aria-haspopup="dialog" aria-pressed={panel===name}>
            <ToolMark name={name}/>
            {name==='雙人報告'?'我哋之間':name}{name==='默契題' && <span role="status" className={s.dailyStatus}>{today.partnerReady?'對方已答':today.theirs?'已揭曉':''}</span>}
          </button>)}
        </nav>
        <dialog className={s.sheet} ref={sheet} aria-label={panel==='雙人報告'?'我哋之間':panel} onClose={()=>selectPanel('')}>
          <div className={s.roomBar}><strong>{panel!=='雙人報告' && <PixelMoon size={16}/>}{panel==='雙人報告'?'我哋之間':panel}</strong>
            <button className={s.leave+' '+s.sheetClose} aria-label="關閉" onClick={()=>sheet.current.close()}>
              <HeaderCancelIcon size={18}/>
            </button>
          </div>
          {error && <span role="alert">{error}</span>}
          <div hidden={panel!=='默契題'}><MoonDaily daily={room.daily} busy={busy} patch={patch}/></div>
          {(panel==='換相'||panel==='進度') && <Journey j={room.journey} token={token} patch={patch} busy={busy} celebrate={panel==='進度'}/>}
          {room.card && (panel==='話題'||panel==='雙人報告') && <MoonConversation reportSeen={reportSeen} card={room.card} test={test} busy={busy} patch={patch}
            track={track} report={panel==='雙人報告'} occupied={!!text}
            insert={question=>{sheet.current.close();prompt.current=panel==='雙人報告'?'report':'topic';track(prompt.current+'Insert');write(question);input.current?.focus();}}/>}
          {panel==='舉報與封鎖' && <>
            <p>請留喺站內交流，系統會檢查 IG、Telegram 同 @帳號。</p>
      <Safety room={room} patch={patch} messages={visible} busy={busy} test={test}/>
      <br/><button className={s.leave} disabled={busy} onClick={()=>act('DELETE')}>{room.status==='invited'?'今次唔適合':'退出今次配對'}</button>
          </>}
        </dialog>
        {(history || visible[0]?.seq>oldest) && <nav className={s.pages} aria-label="聊天紀錄">
          <button type="button" className={s.leave} disabled={paging||visible[0]?.seq<=oldest} onClick={()=>page(-1)}>較早訊息</button>
          {history && <button type="button" className={s.leave} disabled={paging} onClick={()=>page(1)}>較新訊息</button>}
          {history && <button type="button" className={s.leave} onClick={latest}>回到最新{messages.at(-1)?.seq>history.at(-1).seq?' ↓':''}</button>}
          {paging && <small role="status">讀取中…</small>}
        </nav>}
        <div ref={scroll} role="log" className="ph-no-capture">
          {!messages.length && !pendingMessage && <div className={s.emptyLog}>
            <MoonKitten/>
            <p>你哋都想認識對方。試下問對方，今日有咩小事令你開心？</p>
            {room.card && <button type="button" onClick={()=>open('話題')}>睇今日話題</button>}
          </div>}
          {visible.map(m=><p key={m.seq} data-mine={m.side===room.side}><b className={s.speaker}>{m.side===room.side?'我':'對方'}</b>{m.text}</p>)}
          {pendingMessage && <p data-mine="true" style={{opacity:.8}}>{outgoing.text}</p>}
        </div>
        <form onSubmit={e=>{e.preventDefault();act('POST');}}>
          <input ref={input} aria-label="訊息" className="ph-no-capture" placeholder="寫低想講嘅說話…" value={outgoing?'':text} maxLength={500} required readOnly={busy} onChange={e=>{if(!e.target.value)prompt.current=false;write(e.target.value);}}/>
          <button className={s.sendButton} disabled={busy} aria-busy={!!outgoing}
            aria-label={outgoing?'傳送中':draft.current?.text===text?'重試':'傳送'}>
            {outgoing ? <svg className={s.sendOrbit} aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="12" cy="12" r="9" opacity=".22"/>
              <path d="M12 3a9 9 0 0 1 9 9" strokeLinecap="round"/>
            </svg> : draft.current?.text===text?'重試':'傳送'}
          </button>
        </form>
      </> : <MoonInvitation room={room} test={test} pledge={pledge} agree={agree} busy={busy} act={act} withdraw={()=>confirm('退出研究並刪除研究紀錄？唔影響配對。')&&patch('withdrawStudy')}/>}
    </>}
    {ended && exitForm && <div className={s.journey+' ph-no-capture'}>
      <strong>今次點解想停低？</strong>
      <p>配對已經結束。呢條問題自願回答，只作研究，對方睇唔到。</p>
      <select aria-label="退出原因" value={reason} onChange={e=>pick(e.target.value)}>
        <option value="">揀一個原因</option>
        {exitReasons.map((label,i)=><option key={label} value={'r'+(i+1)}>{label}</option>)}
      </select>
      <button disabled={busy||!reason} onClick={()=>patch('exitReason',{id:reason})}>提交</button>
      <button disabled={busy} className={s.leave} onClick={()=>askExit(false)}>跳過</button>
    </div>}
    {ended && <p>雙方已無法再傳送訊息。之後每輪仍會繼續參加，直至你退出。{!test && <> <button className={s.leave} disabled={busy} onClick={()=>patch('withdrawStudy')}>撤回研究同意</button> <button className={s.leave} disabled={busy} onClick={async()=>{if(!confirm('確定退出配對？之後輪次都唔會再自動參加。')) return; await fetch('/api/eros/registration',{method:'DELETE',headers:{Authorization:'Bearer '+token}}); location.reload();}}>退出之後配對</button></>}</p>}
    {error && !panel && <span role="alert">{error}</span>}
  </section>;
}
