import {useEffect,useRef,useState} from 'react';

import {validateDisplayName} from '../lib/display-name-policy';
import {questions,questionnaireVersion} from '../lib/eros-questions';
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
const tips=['想識咩人呀？喵～','點相處最自在？','平時鍾意做咩？','一齊生活會點呢？','第一句想傾咩？','最後望多次，喵！'];
const display=value=>Array.isArray(value)?value.join('、'):value;

function IdentityChoices({values,onChange}){
  const [title,options]=questions.ideal_identity;
  const any=options[0];
  function toggle(item){
    if(values.includes(item))return onChange(values.filter(v=>v!==item));
    onChange(item===any?[any]:[...values.filter(v=>v!==any),item]);
  }
  return <fieldset className={s.multiIdentity}>
    <legend>{title} <small>可多選</small></legend>
    <details>
      <summary>{display(values)||'請選擇'}</summary>
      {options.map(item=><label key={item}>
        <input type="checkbox" checked={values.includes(item)} disabled={item!==any && values.includes(any)} onChange={()=>toggle(item)}/>
        {display(item)}
      </label>)}
    </details>
  </fieldset>;
}

function AgeRange({rules,answers,update,react}){
  const {youngest,oldest}=answers;
  const {minAge:min,maxAge:max}=rules;
  const position=n=>(n-min)/Math.max(1,max-min)*100;
  return <div className={s.agePair} role="group" aria-label="接受對方年齡">
    <div>接受對方年齡 <b>{youngest} – {oldest} 歲</b></div>
    {min!==max && <div className={s.ageTrack} style={{'--low':position(youngest)+'%','--high':position(oldest)+'%'}}>
      <div aria-hidden="true"><i/></div>
      {['youngest','oldest'].map((key,i)=><input key={key} type="range" min={min} max={max}
        aria-label={i?'接受對方最大年齡':'接受對方最小年齡'} aria-valuetext={answers[key]+' 歲'}
        value={answers[key]} onChange={e=>{
          const value=Number(e.target.value);
          update(key,i?Math.max(value,youngest):Math.min(value,oldest));
          react();
        }}/>)}
    </div>}
    {min!==max && <div className={s.ageScale} aria-hidden="true"><span>{min}</span><span>{max}</span></div>}

  </div>;
}

function Consent({title,children,checked,onChange}){
  return <div className={s.consentRow}>
    <label><input type="checkbox" required checked={checked} onChange={onChange}/>{title}</label>
    <details>
      <summary aria-label={title+'嘅詳情'}><span>詳情</span></summary>
      <p>{children}</p>
    </details>
  </div>;
}

export default function MoonForm({rules:r,onSubmit,busy,cancel,previewAnswers,previewStep}){
  const [step,go]=useState(previewAnswers?(previewStep??groups.length-1):0),[answers,save]=useState(()=>previewAnswers||({youngest:r.minAge,oldest:r.maxAge,ideal_identity:[]})),[research,agree]=useState(false);
  const [profile,setProfile]=useState(false);
  const [challenge,verify]=useState(''),[attempt,bump]=useState(0);
  const [happy,smile]=useState(false);
  const timer=useRef(null);
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  function react(){
    smile(true);
    clearTimeout(timer.current);
    timer.current=setTimeout(()=>smile(false),850);
  }
  const [displayName,setName]=useState(previewAnswers?'Hedwig':'');
  const [nameError,setNameError]=useState('');
  const nameRef=useRef(null);
  const [missing,setMissing]=useState(false);
  const last=step===groups.length-1;
  const update=(name,value)=>save({...answers,[name]:value});
  function move(n){
    if(n>step)react();
    go(n);
    window.scrollTo(0,0);
  }
  async function next(e){
    e.preventDefault();
    const name=validateDisplayName(displayName);
    if(!name.ok){go(0);setNameError(name.error);nameRef.current?.focus();return;}
    if(step===0 && !answers.ideal_identity.length){
      setMissing(true);
      const details=e.currentTarget.querySelector('details');
      details.open=true;
      details.querySelector('summary').focus();
      return;
    }
    if(!last) return move(step+1);
    const {age,youngest,oldest,...choices}=answers;
    let channel='unknown';
    try{channel=sessionStorage.getItem('moon-channel')||'unknown';}catch{}
    await onSubmit('POST',{questionnaireVersion,displayName:name.value,age:+age,answers:{...choices,youngest:+youngest,oldest:+oldest},research,studyVersion:2,challenge,intro:true,profile,channel});
    verify('');bump(n=>n+1);
  }
  return <form className={s.wizard} onSubmit={next}>
    <div className={s.questHead}>
      <small>月下配對 · {step+1} / {groups.length}</small>
        <div className={s.catWords} aria-live="polite">{tips[step]}</div>
      <span className={s.wizardCat} data-happy={happy} aria-hidden="true"/>
    </div>
    <div className={s.questMeter} role="progressbar" aria-label="問卷進度" aria-valuemin={0} aria-valuenow={step+1} aria-valuemax={groups.length}>
      <div style={{width:(step+1)*100/groups.length+'%'}}><span key={step}/></div>
    </div>
    <fieldset key={step} disabled={busy}>
      <legend>{groups[step][0]}</legend>
      {step===0 && <>
        <label className={s.question}>英文名字
          <input ref={nameRef} required type="text" autoComplete="given-name" value={displayName}
            aria-invalid={!!nameError} aria-describedby="moon-name-note" placeholder="例如 Hedwig"
            onChange={e=>{setName(e.target.value);setNameError('');}}/>
        </label>
        <small id="moon-name-note" role={nameError?'alert':undefined}>{nameError||'2–10 個英文字母，只供報名核對，對方睇唔到。'}</small>
        <label className={s.age}>你嘅年齡
          <input required type="number" min={r.minAge} max={r.maxAge} placeholder={r.minAge+'–'+r.maxAge}
            inputMode="numeric" value={answers.age??''} onChange={e=>update('age',e.target.value)}/>
        </label>
        <AgeRange rules={r} answers={answers} update={update} react={react}/>
      </>}
      {groups[step].slice(1).map(k=>k==='ideal_identity'?<IdentityChoices key={k} values={answers[k]} onChange={items=>{
        update(k,items);setMissing(false);react();
      }}/>:step===0?<label key={k} className={s.question}>{questions[k][0]}
        <select name={k} required value={answers[k]||''} onChange={e=>{update(k,e.target.value);react();}}>
          <option value="" disabled>請選擇</option>
          {questions[k][1].map(item=><option key={item} value={item}>{display(item)}</option>)}
        </select>
      </label>:<fieldset key={k} className={s.pickGroup}>
        <legend>{questions[k][0]}</legend>
        <div>
          {questions[k][1].map(item=><label key={item}>
            <input type="radio" required name={k} value={item} checked={answers[k]===item}
              onChange={()=>{update(k,item);react();}}/>
            <span>{display(item)}</span>
          </label>)}
        </div>
      </fieldset>)}
      {step===0 && missing && <small role="alert">請揀最少一個想認識嘅類型。</small>}
      {last && <>
        <p>你 {answers.age} 歲，想認識 {answers.youngest}–{answers.oldest} 歲嘅朋友。每人最多一位，報名唔保證配對。</p>
        <details><summary>核對全部答案</summary><p>英文名字<br/><strong>{displayName.trim()}</strong></p>{Object.entries(questions).map(([k,[q]])=><p key={k}>{q}<br/><strong>{display(answers[k])}</strong></p>)}</details>
        <p className={s.consentNote}>以下三項必須同意</p>
        <Consent title="我確認年齡屬實，同意持續參加配對">
          我同意儲存帳戶識別碼、英文名字、報名時間同新版問卷答案，用嚟安排今期及之後每輪配對、寄出邀請同確認電郵，以及生成雙方可見嘅話題。我可以隨時退出。
          {r.selfie && '交表後可自願自拍核對，同分時優先。唔自拍亦可參加。'}
        </Consent>
        <Consent title="我同意確認配對前向對方展示基本資料" checked={profile} onChange={e=>setProfile(e.target.checked)}>
          雙方確認前，今次配對對象會見到我嘅年齡、身份、關係期望、想一齊做嘅事同理想週末。
          {r.prompts && '其他生活選擇可以先預覽，雙方另行同意先會顯示對照。唔分享都可以傾偈。'}
        </Consent>
        <Consent title="我同意參與配對研究（不含對話內容）" checked={research} onChange={e=>agree(e.target.checked)}>
          雙方同意先記錄配對、真人確認狀態、邀請及交流時間、每日訊息數量、回覆節奏、功能使用、換相、退出同自願回訪。研究唔收集對話、默契題答案或相片。由首次記錄起最多保存 90 日，可撤回並刪除研究紀錄，唔影響配對。
        </Consent>
        <a className={s.policyLink} href="/privacy.html" target="_blank" rel="noopener">私隱政策及資料用途</a>
        <HumanCheck key={attempt} onToken={verify}/>
      </>}
      <nav><button type="button" className={s.leave} onClick={()=>step?move(step-1):cancel()}>返回</button>
        <button disabled={last && !!process.env.NEXT_PUBLIC_CF_TURNSTILE_SITE_KEY && !challenge}>{last?'提交問卷':'下一步 →'}</button></nav>
    </fieldset>
  </form>;
}
