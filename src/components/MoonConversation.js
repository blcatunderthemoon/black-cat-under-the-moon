import {useEffect,useRef,useState} from 'react';
import {HeaderChatIcon} from './UiIcons';
import {reportIdeas,groupIdeas} from '../lib/moon-conversation';
import s from '../styles/Eros.module.css';

function Question({ideas,context,insert,occupied,busy,track}){
  const [index,choose]=useState(0);
  const question=ideas[index%ideas.length];
  return <div className={s.idea}>
    {context && <p>{context[index%ideas.length]}</p>}
    <strong aria-live="polite">{question}</strong>
    <div>
      <button type="button" disabled={busy||occupied} onClick={()=>insert(question)}>放入輸入框</button>
      <button type="button" className={s.swapIdea} onClick={()=>{track?.('topicSwap');choose((index+1)%ideas.length);}}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 4v6h-6M4 20v-6h6M20 10a8.2 8.2 0 0 0-15-3M4 14a8.2 8.2 0 0 0 15 3"/>
        </svg>
        換一條 · {index%ideas.length+1}/{ideas.length}</button>
    </div>
    {occupied && !busy && <p role="status">聊天室有未發送嘅訊息。請先發送或清空草稿，再放入問題。</p>}
  </div>;
}

const sections=[
  {title:'一齊生活嘅想像',event:'reportLife',keys:['interests','weekend_mode','social_energy','travel_mode']},
  {title:'平日點聯繫',event:'reportTalk',keys:['opener','daily_love_ritual','decision_making']},
  {title:'點樣表達在意',event:'reportCare',keys:['comfort','communication_style','love_languages']}
];

function Report({card,insert,occupied,patch,busy,track,reportSeen}){
  const [focus,select]=useState('');
  const activePrompt=useRef(null);
  useEffect(()=>{
    if(focus)activePrompt.current?.scrollIntoView({block:'nearest'});
  },[focus]);
  const rows=card.full?card.rows:card.preview;

  const body=useRef(null);
  useEffect(()=>{
    if(!card.full || !window.IntersectionObserver || window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const observer=new IntersectionObserver(entries=>{
      for(const {target,intersectionRatio} of entries){
        if(intersectionRatio<0.6)continue;
        observer.unobserve(target);
        const key=target.dataset.choice;
        if(reportSeen.current.choices.has(key))continue;
        reportSeen.current.choices.add(key);
        target.classList.add(s.choiceBreath);
      }
    },{root:body.current,threshold:0.6});
    body.current.querySelectorAll('[data-choice]').forEach(item=>observer.observe(item));
    return ()=>observer.disconnect();
  },[card.full,reportSeen]);
  function toggle(row,group){
    if(focus===row.key){select('');return;}
    select(row.key);
    track(group.event+(row.shared?'Same':'Different'));
  }
  const controls={insert,occupied,busy};
  return <div className={s.pairReport+' ph-no-capture'}>
    <div ref={body} className={s.reportBody} tabIndex={0} aria-label="相處卡">
      {!card.full && <div className={s.pairHero}>
        <img src="/BlackCatPixLogo.png" width="70" height="70" alt=""/>
        <strong>{card.sharing?'等緊對方分享':'你嘅相處卡'}</strong>
        <p>{!rows.length?'暫時冇可以分享嘅選擇。':card.sharing?'雙方同意後就可以睇對照。':
          '雙方同意先睇到對照，唔分享都可以傾偈。'}</p>
      </div>}
      {card.full && !rows.length && <p>暫時冇共同填過嘅題目，可以由今日話題開始。</p>}
      {sections.map(group=>{
        const items=group.keys.map(key=>rows.find(row=>row.key===key)).filter(Boolean);
        if(!items.length)return null;
        const selected=items.find(row=>row.key===focus);
        return <section className={s.reportGroup} key={group.event}>
          <h3>{group.title}</h3>
          {items.map(row=>card.full?
            <div key={row.key} className={selected===row?s.activeChoice:undefined}>
              <button type="button" className={s.reportRow} aria-expanded={selected===row}
                aria-controls={'ask-'+row.key} onClick={()=>toggle(row,group)}>
                <span>{row.label}<small>{selected===row?
                  <>收起 <span aria-hidden="true">▴</span></>:
                  <><HeaderChatIcon size={15}/>問多句</>}</small></span>
                {row.shared?<span data-choice={row.key} className={s.sameChoice}>我哋都揀「{row.mine}」</span>:
                  <span className={s.twoChoices}><span>你 · {row.mine}</span><span>對方 · {row.theirs}</span></span>}
              </button>
              <div id={'ask-'+row.key} hidden={selected!==row} ref={selected===row?activePrompt:null} className={s.reportPrompt}>
                {selected===row && <Question {...controls} ideas={reportIdeas(row)}/>}
              </div>
            </div>:
            <div key={row.key} className={s.myChoice}><span>{row.label}</span><b>{row.mine}</b></div>)}
          {card.full && !selected && <div className={s.reportPrompt}>
            <small>不如問吓</small>
            <Question {...controls} ideas={groupIdeas(items)}/>
          </div>}
        </section>;
      })}
    </div>
    {(card.sharing||rows.length>0) && <div className={s.reportActions}>
      <button type="button" className={card.sharing?s.leave:undefined} disabled={busy}
        onClick={()=>patch('compare',{text:card.sharing?'no':'yes'})}>
        {card.sharing?'停止分享':'同意分享'}
      </button>
    </div>}
  </div>;
}

export default function MoonConversation(props){
  const {card,report,track,insert,occupied,busy}=props;
  if(report)return <Report key={String(card.full)} {...props}/>;
  return <div className={s.topic+' ph-no-capture'}>
    <span className={s.topicTag}>第 {card.day} 日 · {card.theme}</span>
    <Question track={track} context={card.context} key={card.day+'-'+card.full} ideas={card.prompts} insert={insert} occupied={occupied} busy={busy}/>
  </div>;
}
