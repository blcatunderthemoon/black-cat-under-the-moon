import {useState} from 'react';
import {containsContact} from '../lib/eros-contact';
import s from '../styles/Eros.module.css';

function Answers({item}){
  return <dl className={s.dailyAnswers}>
    <dt>你</dt><dd>{item.mine}</dd>
    {item.theirs && <><dt>對方</dt><dd>{item.theirs}</dd></>}
  </dl>;
}

function Today({item,busy,patch}){
  const [draft,write]=useState('');
  const text=draft.trim();
  const contact=containsContact(text);
  return <>
    <strong>{item.question}</strong>
    {item.mine ? <>
      <Answers item={item}/>
      {!item.theirs && <p role="status">已收好你嘅答案。今晚十二點前雙方都答咗，就會一齊揭曉。得一邊答嘅話，答案會到期刪除。</p>}
    </> : <form className={s.dailyForm} onSubmit={e=>{
      e.preventDefault();
      if(text && !contact && !busy)patch('daily',{id:String(item.date),text});
    }}>
      <div className={s.answerBox}>
        <textarea aria-label="今日默契題答案" aria-describedby="daily-count" placeholder="寫低你嘅答案…" value={draft}
        maxLength={160} rows={3} required disabled={busy} onChange={e=>write(e.target.value)}/>
      {contact && <p role="alert">請避免提及 IG、Telegram 或 @帳號。</p>}
        <small id="daily-count">{draft.length} / 160</small>
      </div>
      <div className={s.answerActions}>
        <button type="submit" disabled={busy || !text || contact}>交答案</button>
      </div>
    </form>}
  </>;
}

export default function MoonDaily({daily,busy,patch}){
  if(!daily?.length)return null;
  const [item,...past]=daily;
  return <div className={s.journey+' ph-no-capture'}>
    <strong>{item.theirs?'答案已揭曉':item.mine?'等待揭曉':item.partnerReady?'對方已答，交答案後就可以一齊睇':'今日一題'}</strong>
    <Today key={item.date} item={item} busy={busy} patch={patch}/>
    {!!past.length && <details>
      <summary>最近七日已揭曉嘅答案</summary>
      {past.map(p=><section key={p.date}>
        <small>{new Date(p.date*86400000).toISOString().slice(5,10)}</small>
        <p>{p.question}</p>
        <Answers item={p}/>
      </section>)}
    </details>}
  </div>;
}
