import {RoomConfirm} from './MoonConfirm';
import {useEffect,useState,useRef} from 'react';
import s from '../styles/Eros.module.css';
import {containsContact} from '../lib/eros-contact';

import {activityClock,appendPage,pageSize} from '../lib/moon-history';
import {getBrowserClient} from '../lib/auth-context';
import {exitReasons} from '../lib/moon-insights';
import MoonInvitation from './MoonInvitation';
import MoonDaily from './MoonDaily';
import MoonConversation from './MoonConversation';
import {ChatTrail,PixelMoon} from './MoonKitten';
import {Journey,Safety} from './MoonJourney';
import {HeaderCancelIcon} from './UiIcons';

function ToolMark({name}){
  const marks={
    話題:<path d="M16 16H9l-5 4V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3ZM8 9h8m-8 3h5"/>,
    默契題:<path d="M12 20 4 12C-1 6 7 0 12 7c5-7 13-1 8 5Z"/>,
    雙人報告:<><circle cx="9" cy="8" r="3.5"/><path d="M2 20a7 7 0 0 1 14 0m0-15a3.5 3.5 0 0 1 0 7m2 2a6 6 0 0 1 4 6"/></>,
    換相:<><path d="M5 7h2l2-3h6l2 3h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/></>,
    account:<><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
    report:<><path d="M12 2 3 6v5q0 7 9 11 9-4 9-11V6Z"/><path d="M12 8v5m0 3v.1"/></>
  };
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{marks[name]}</svg>;
}
const endpoint='/api/eros/room';
export default function LiveRoom({token,test,enrolled}) {

  const [finish,setFinish]=useState(!test && enrolled===false?'left':'');
  const demo=token==='local-only';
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
  const revealSeen=useRef(false);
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
  const [request,setRequest]=useState(null);
  const confirmation=useRef(null);
  function ask(title,info,label,run){
    setRequest({title,info,label,run});
    confirmation.current.showModal();
  }
  async function act(method,payload,approved=false){
    if(busy)return;
    if(!approved){
      const run=()=>act(method,payload,true);
      const future='之後輪次仍會繼續，直至你退出。';
      if(method==='DELETE')return room.status==='invited'
        ?ask('婉拒今次配對？','今輪唔會再安排其他配對。'+future,'確認婉拒',run)
        :ask('退出今次配對？','雙方將無法再傾偈，對話會清除。唔會舉報或封鎖對方。'+future,'確認退出',run);
      if(payload?.action==='report')return ask('提交舉報？',
        '管理員會收到「'+payload.text+'」嘅舉報'+(payload.id?'同你揀嘅一條訊息':'，唔附訊息')+'。提交後仍可繼續傾偈。','確認提交',run);
      if(payload?.action==='block')return ask('封鎖並結束配對？','對話會立即清除，之後唔會再同對方配對。'+future,'確認封鎖',run);
      if(payload?.action==='withdrawStudy')return ask('撤回研究同意？','會刪除今次配對嘅研究紀錄，唔影響配對同交流。','確認撤回',run);
    }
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
  const [seen,setSeen]=useState({});
  const dailySignal=today?.theirs?'答案已揭曉':today?.partnerReady?'對方已答':'';
  const j=room?.journey;
  const photoSignal=j?.available?'相片已解鎖':j?.eligible&&!j.uploaded&&!j.declined&&!j.revealed?'可以換相':'';
  useEffect(()=>{
    const name=panel==='默契題'?'daily':panel==='換相'?'photo':null;
    if(!name)return;
    const value=name==='daily'?today?.date+dailySignal:photoSignal;
    setSeen(prev=>({...prev,[name]:value}));
  },[panel,today?.date,dailySignal,photoSignal]);
  const notices={
    默契題:seen.daily!==today?.date+dailySignal && dailySignal,
    換相:seen.photo!==photoSignal && photoSignal
  };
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
  const toolbar=(<nav id="chat-tools" className={s.tools} aria-label="聊天工具">
          {tools.filter(Boolean).map(name=><button key={name} onClick={()=>open(name)} aria-haspopup="dialog" aria-pressed={panel===name}>
            <ToolMark name={name}/>
            <span className={s.toolLabel}>{name==='雙人報告'?'我哋之間':name}
              {notices[name] && <span role="status" className={s.toolDot} aria-label={notices[name]} title={notices[name]}/>}
            </span>
          </button>)}
        </nav>);
  async function leaveActivity(){
    wait(true);
    tell('');
    try{
      if(!demo){
        const response=await fetch('/api/eros/registration',{method:'DELETE',headers:{Authorization:'Bearer '+token}});
        if(!response.ok || (await response.json()).error)throw Error();
      }
      setFinish('left');
    }catch{tell('未能退出，請再試。');}
    finally{wait(false);}
  }
  const touch=()=>activity.current?.touch();
  return <section ref={chat} className={active?s.chat+" "+s.live:ended?s.chat+" "+s.finished:s.chat} onPointerDown={touch} onKeyDown={touch} onWheel={touch}>
    {ended && <div className={s.finishMoon} data-waiting={finish==='wait'} aria-hidden="true"><img src="/BlackCatPixLogo.png" width="54" height="54" alt=""/></div>}
    {(!room || ended) && <><small>{test?'測試配對 · '+(room?.side?.toUpperCase()||''):'月下配對'}</small>
    <h2>{!room?'讀取邀請中…':finish==='left'?'已退出配對活動':finish==='wait'?'等待下一輪':'配對已結束'}</h2></>}
    {room && !ended && <>
      {active ? <>
        <div className={s.roomBar}>
          <strong>
            <img src="/BlackCatPixLogo.png" width="28" height="28" alt=""/>
            月下聊天室{test && <span className={s.sideTag} title="測試帳戶">{room.side.toUpperCase()}</span>}
          </strong>
          <small className={s.linkStatus} data-state={idle?'idle':online?'on':'sync'}>{idle?'閒置中':online?'已連線':'同步中…'}</small>
          <button className={s.leave+' '+s.reportFlag} title="舉報與封鎖" aria-label="舉報與封鎖" onClick={()=>open('舉報與封鎖')}>
            <ToolMark name="report"/>
          </button>
          <a className={s.roomAccount} href={token==='local-only'?'?scene=invited':'/account'} aria-label="我的帳戶" title="我的帳戶"><ToolMark name="account"/></a>
        </div>
        <ChatTrail j={room.journey} onDetails={()=>open('進度')}/>
        {toolbar}
        <dialog className={s.sheet} ref={sheet} aria-label={panel==='雙人報告'?'我哋之間':panel} onClose={()=>selectPanel('')}>
          <div className={s.roomBar}><strong>{panel==='換相'?<ToolMark name={panel}/>:panel!=='雙人報告' && <PixelMoon size={16}/>}{panel==='雙人報告'?'我哋之間':panel}</strong>
            <button className={s.leave+' '+s.sheetClose} aria-label="關閉" onClick={()=>sheet.current.close()}>
              <HeaderCancelIcon size={18}/>
            </button>
          </div>
          {error && <span role="alert">{error}</span>}
          <div hidden={panel!=='默契題'}><MoonDaily daily={room.daily} busy={busy} patch={patch}/></div>
          {(panel==='換相'||panel==='進度') && <Journey exchange={panel==='換相'} revealSeen={revealSeen} j={room.journey} token={token} patch={patch} busy={busy} celebrate={panel==='進度'}/>}
          {room.card && (panel==='話題'||panel==='雙人報告') && <MoonConversation reportSeen={reportSeen} card={room.card} test={test} busy={busy} patch={patch}
            track={track} report={panel==='雙人報告'} occupied={!!text}
            insert={question=>{sheet.current.close();prompt.current=panel==='雙人報告'?'report':'topic';track(prompt.current+'Insert');write(question);input.current?.focus();}}/>}
          {panel==='舉報與封鎖' && <>
            <p className={s.safetyHint}><ToolMark name="report"/>請留喺站內交流，系統會檢查 IG、Telegram 同 @帳號。</p>
            <Safety room={room} patch={patch} messages={visible} busy={busy} test={test}/>
            <div className={s.safetyExit}>
              <button className={s.leave} disabled={busy} onClick={()=>act('DELETE')}>退出今次配對（唔舉報）</button>
            </div>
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
            <span className={s.wizardCat} aria-hidden="true"/>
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
      </> : <MoonInvitation room={room} test={test} pledge={pledge} agree={agree} busy={busy} act={act} withdraw={()=>patch('withdrawStudy')}/>}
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
    {ended && <>
      <p role="status">{finish==='left'?'之後唔會再自動參加配對。':finish==='wait'?'唔使再填問卷。下次配對成功，會有電郵通知。':'下輪開放時，如果符合條件，你會自動參加。'}</p>
      {test && <small className={s.testNote}>測試配對，唔會實際報名或寄信。</small>}
      {!finish && <button className={s.nextRound} disabled={busy} onClick={()=>setFinish('wait')}>等待下一輪</button>}
      {finish!=='left' && (!test||demo) && <button className={s.leave+' '+s.quitActivity} disabled={busy} onClick={()=>ask('退出配對活動？','之後輪次都唔會再自動參加。','確認退出',leaveActivity)}>退出配對活動</button>}
      {!test && <button className={s.leave} disabled={busy} onClick={()=>patch('withdrawStudy')}>撤回研究同意</button>}
    </>}
    <RoomConfirm key={room?.status} confirmation={confirmation} request={request} busy={busy} onClose={()=>setRequest(null)}/>
    {error && !panel && <span role="alert">{error}</span>}
  </section>;
}
