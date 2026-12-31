import {useState} from 'react';
import {questions} from '../lib/eros-questions';
import {HumanCheck} from './MoonVerification';
import s from '../styles/Eros.module.css';

const groups=[
  ['你想認識邊個？','identity','ideal_identity'],
  ['你想點樣相處？','relationship_goal','time_commitment','love_languages','daily_love_ritual','security_needs'],
  ['你嘅日常','social_energy','weekend_mode','interests','travel_mode'],
  ['兩個人嘅生活','communication_style','expense_splitting','living_together','decision_making','deal_breakers'],
  ['點樣打開話題？','chat_window','opener','comfort'],
  ['確認你嘅選擇']
];
const ages=[['age','你嘅年齡'],['youngest','接受對方最細幾歲？'],['oldest','接受對方最大幾歲？']];
export default function MoonForm({rules:r,onSubmit,busy,cancel}){
  const [step,go]=useState(0),[answers,save]=useState({}),[research,agree]=useState(false);
  const [profile,setProfile]=useState(false);
  const [challenge,verify]=useState(''),[attempt,bump]=useState(0);
  const last=step===groups.length-1;
  const update=(name,value)=>save({...answers,[name]:value});
  function move(n){
    go(n);
    window.scrollTo(0,0);
  }
  async function next(e){
    e.preventDefault();
    if(!last) return move(step+1);
    const {age,youngest,oldest,...choices}=answers;
    let channel='unknown';
    try{channel=sessionStorage.getItem('moon-channel')||'unknown';}catch{}
    await onSubmit('POST',{age:+age,answers:{...choices,youngest:+youngest,oldest:+oldest},research,studyVersion:2,challenge,intro:true,profile,channel});
    verify('');bump(n=>n+1);
  }
  return <form className={s.wizard} onSubmit={next}>
    <small>月下配對　{step+1} / {groups.length}</small>
    {step===0 && <p className={s.formNote}>對方睇唔到你嘅電郵同完整問卷。<a href="/privacy.html" target="_blank" rel="noopener">私隱政策</a></p>}
    <progress value={step+1} max={groups.length}/>
    <fieldset key={step} disabled={busy}>
      <legend>{groups[step][0]}</legend>
      {step===0 && ages.map(([key,label])=><label key={key} className={s.age}>{label}
        <input required type="number" min={key==='age'?r.minAge:key==='oldest'?Number(answers.youngest)||18:18}
          max={key==='age'?r.maxAge:120} inputMode="numeric" value={answers[key]??''} onChange={e=>update(key,e.target.value)}/>
      </label>)}
      {groups[step].slice(1).map(k=><label key={k} className={s.question}>{questions[k][0]}
        <select required value={answers[k]||''} onChange={e=>update(k,e.target.value)}>
          <option value="" disabled>請選擇</option>
          {questions[k][1].map(item=><option key={item}>{item}</option>)}
        </select>
      </label>)}
      {last && <>
        <p>你 {answers.age} 歲，想認識 {answers.youngest}–{answers.oldest} 歲嘅朋友。每人最多一位，報名唔保證配對。</p>
        <details><summary>核對全部答案</summary>{Object.entries(questions).map(([k,[q]])=><p key={k}>{q}<br/><strong>{answers[k]}</strong></p>)}</details>
        {r.prompts && <p>配對後可以預覽自己嘅生活選擇。雙方都同意分享，先會逐項對照。唔分享都可以傾偈。</p>}
        {r.selfie && <p>交表後可以自願自拍核對，同分時優先。唔自拍亦可參加。</p>}
        <p><a className={s.policyLink} href="/privacy.html" target="_blank" rel="noopener">私隱政策及資料用途</a></p>
        <label><input type="checkbox" required/> 我確認年齡屬實，同意儲存帳戶識別碼、報名時間及答案作今期同之後每輪配對，直至我退出，並用作寄發邀請及確認電郵、生成雙方可見嘅話題。接受前，配對對象會見到我想一齊做嘅事同理想週末。可隨時退出。</label>
        <label><input type="checkbox" checked={profile} onChange={e=>setProfile(e.target.checked)}/> 自願喺確認想認識前，向今次配對對象展示我嘅年齡、自我描述（身份）同關係期望。唔勾選亦可配對。</label>
        <label><input type="checkbox" checked={research} onChange={e=>agree(e.target.checked)}/> 自願參與研究。雙方都同意先記錄配對、真人確認狀態、邀請及交流時間、每日訊息數量、回覆節奏、功能使用、換相、退出及自願回訪。研究唔收集對話、默契題答案或相片。由首次記錄起最多保存 90 日，可撤回刪除，唔影響配對。</label>
        <HumanCheck key={attempt} onToken={verify}/>
      </>}
      <nav><button type="button" className={s.leave} onClick={()=>step?move(step-1):cancel()}>返回</button>
        <button disabled={last && !!process.env.NEXT_PUBLIC_CF_TURNSTILE_SITE_KEY && !challenge}>{last?'提交問卷':'下一步 →'}</button></nav>
    </fieldset>
  </form>;
}
