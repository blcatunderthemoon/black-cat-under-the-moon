import {useRef,useState} from 'react';
import s from '../styles/Eros.module.css';

const paths={
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 11v6m0-10v.4',
  heart:'M12 21 3.6 12.3C-1 6 7 0 12 6c5-6 13 0 8.4 6.3Z',
  star:'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z',
  day:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-12 5h2m4 0h2',
  no:'M6 6l12 12M18 6 6 18',
  chat:'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4l-1-2V6a2 2 0 0 1 2-2ZM8 10h8m-8 4h4',
  caret:'M6 9l6 6 6-6'
};
function Icon({name}){
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>;
}

export default function MoonInvitation({room,test,pledge,agree,busy,act,withdraw}){
  const checkbox=useRef(null);
  const [hint,setHint]=useState(false);
  function accept(){
    if(busy)return;
    if(pledge)return act('PUT');
    setHint(true);
    checkbox.current.focus();
    if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
      checkbox.current.animate?.([
        {transform:'translateX(0)'},
        {transform:'translateX(-3px)'},
        {transform:'translateX(3px)'},
        {transform:'translateX(0)'}
      ],{duration:260});
    }
  }
  const waiting=room.status==='waiting';
  const i=room.intro||{};
  const facts=[['heart','期望',i.relationship_goal?.split('：')[0]],['star','想一齊',i.interests],['day','週末',i.weekend_mode]].filter(([, ,v])=>v);
  return <div className={s.invite+' ph-no-capture'}>
    <img src="/BlackCatPixLogo.png" width="72" height="72" alt=""/>
    {test && <small>測試 {room.side.toUpperCase()} · 示例</small>}
    <h2>{waiting?'已收到你嘅選擇':'新配對'}</h2>
    {(i.age || i.identity) && <div className={s.tags}>
      {i.age && <span>{i.age} 歲</span>}{i.identity && <span>{i.identity}</span>}
    </div>}
    {facts.length>0 && <dl>{facts.map(([icon,label,value])=><div key={icon}>
      <dt><Icon name={icon}/>{label}</dt><dd>{value}</dd>
    </div>)}</dl>}
    <p role="status"><Icon name="chat"/>{waiting?'已經收到你嘅選擇，等雙方都確認先行下一步。':'雙方都有興趣，就開始對話。'}</p>
    {!test && room.notify && <small>配對確認後會再寄電郵通知</small>}
    {room.expires && <small>香港時間 {new Date(room.expires).toLocaleString('zh-HK',{timeZone:'Asia/Hong_Kong',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})} 前確認</small>}
    {!waiting && <label id="pledge-copy"><input ref={checkbox} type="checkbox" checked={pledge} aria-invalid={hint} aria-describedby={hint?'pledge-hint':undefined} onChange={e=>{setHint(false);agree(e.target.checked);}}/>
      我會尊重界線，唔冒認、唔索取站外聯絡方法</label>}
    {!waiting && hint && <small id="pledge-hint" className={s.pledgeHint} role="alert">請先剔選上面嘅承諾，再確認配對。</small>}
    <div className={s.decide}>
      <button type="button" className={s.leave} disabled={busy} onClick={()=>act('DELETE')}><Icon name="no"/>{waiting?'退出今次配對':'今次唔適合'}</button>
      {!waiting && <button type="button" disabled={busy} data-pending={!pledge} aria-describedby={!pledge?"pledge-copy":undefined} onClick={accept}><Icon name="heart"/>我想認識佢</button>}
    </div>
    <details>
      <summary><Icon name="info"/>配對及私隱<Icon name="caret"/></summary>
      <small>資料由對方自填，只顯示對方同意公開嘅摘要。資料唔啱或者有安全疑慮，可以先揀「今次唔適合」。</small>
      {!test && <button className={s.leave} disabled={busy} onClick={withdraw}>撤回研究同意</button>}
    </details>
  </div>;
}
