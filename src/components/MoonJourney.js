import {useState,useEffect,useRef} from 'react';
import {surveys,timingChoices} from '../lib/moon-insights';
import {ForumClockIcon} from './UiIcons';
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

function Exchange({j,token,patch}){
  const [photo,set]=useState('');
  const [fileName,setFileName]=useState('');
  const [other,show]=useState(null);
  const [error,tell]=useState('');
  const fileRef=useRef(null);
  async function preview(file){
    set('');tell('');
    setFileName(file?file.name:'');
    if(!file) return;
    if(file.size>5242880) return tell('請揀 5 MB 或以下嘅相片。');
    const image=new Image();
    const url=URL.createObjectURL(file);
    try{
      image.src=url;
      await image.decode();
      set(resizePhoto(image));
    } catch {tell('未能讀取呢個格式，請改用 JPEG 或 PNG。');}
    finally {URL.revokeObjectURL(url);}
  }
  async function view(){
    try{
      const r=await fetch('/api/eros/room?photo=1',{headers:{Authorization:'Bearer '+token},cache:'no-store'});
      if(!r.ok) throw Error();
      show(await r.blob());tell('');
    } catch {tell('相片暫時無法讀取。');}
  }
  if(j.declined) return <p>今次唔換相，你哋可以繼續傾偈。</p>;
  if(j.revealed) return <>
    {j.available ? <div className={s.photoStage}>
      <ObjectPhoto blob={other}/>
      <button className={s.photoCta} onClick={()=>other?show(null):view()}>{other?'收起相片':'查看對方相片'}</button>
      <small className={s.photoHint}>換相後最多可睇七日。請尊重對方，唔好截圖或轉發。</small>
    </div> : <div className={s.photoExpired} role="status">
      <ForumClockIcon size={18} className={s.photoExpiredIcon}/>
      <div>
        <strong>相片已過期，已自動收起</strong>
        <small>為保障雙方私隱，換相 7 日後會自動移除。</small>
      </div>
    </div>}
    {j.canChoose && <div className={s.photoChoice}>
      <p>{j.bothYes?'你哋都想繼續了解對方。':j.choice==='later'?'你選擇咗慢慢考慮。':j.choice?'你選擇咗繼續了解。':'見面之後，想點樣繼續？只會喺大家都想繼續時通知對方。'}</p>
      <div className={s.choicePair} role="group" aria-label="見面之後想點樣繼續">
        <button type="button" aria-pressed={j.choice==='yes'} onClick={()=>patch('choice',{text:'yes'})}>想繼續了解</button>
        <button type="button" aria-pressed={j.choice==='later'} onClick={()=>patch('choice',{text:'later'})}>想慢慢感受</button>
      </div>
    </div>}
    {error && <span role="alert">{error}</span>}
  </>;
  return <>
    {j.uploaded ? <>
      <p>已提交，等緊雙方同意。解鎖前可以撤回。</p>
      <button onClick={()=>patch('undo')}>撤回相片</button>
    </> : <>
      <p>換相完全自願。重新選擇一張相，雙方確認後會同時開放。對方可能截圖。未解鎖可撤回。</p>
      <div className={s.photoPick}>
        <input ref={fileRef} className={s.photoPickInput} type="file" tabIndex={-1} aria-label="選擇換相相片" accept="image/jpeg,image/png,image/heic,image/webp" onChange={e=>{preview(e.target.files[0]);e.target.value='';}}/>
        <button type="button" className={s.photoPickBtn} onClick={()=>fileRef.current?.click()}>{fileName?'重新選擇相片':'選擇相片'}</button>
        <span className={s.photoPickName}>{fileName||'未選擇相片'}</span>
      </div>
      {photo && <><img className={s.picture} src={photo} alt="我嘅相片預覽"/>
        <button onClick={()=>patch('photo',{image:photo,consent:true})}>同意與對方交換呢張相</button></>}
    </>}
    <button className={s.leave} onClick={()=>confirm('今次唔換相？雙方已提交嘅相片會清除。')&&patch('decline')}>唔換相，繼續傾</button>
    {error && <span role="alert">{error}</span>}
  </>;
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

export function Journey({j,token,patch,busy,celebrate}){
  const [note,set]=useState('');
  if(!j) return null;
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
    {j.eligible && j.reveal && <Exchange j={j} token={token} patch={patch}/>}
  </fieldset>;
}

export function Safety({messages,room,patch,busy,test}){
  const [seq,choose]=useState(''), [reason,select]=useState('騷擾');
  const others=messages.filter(m=>m.side!==room.side);
  const picked=others.find(m=>String(m.seq)===seq);
  return <details open={room.status==="active"} className={s.journey}>
    <summary>舉報、封鎖及研究選項</summary>
    <fieldset disabled={busy}>
      <label>舉報原因<select value={reason} onChange={e=>select(e.target.value)}>
        {['騷擾','冒認','詐騙','不當內容','其他'].map(r=><option key={r}>{r}</option>)}
      </select></label>
      <label>自願提供一條對方訊息<select value={seq} onChange={e=>choose(e.target.value)}>
        <option value="">不附訊息</option>{others.map(m=><option key={m.seq} value={m.seq}>{m.text.slice(0,28)}</option>)}
      </select></label>
      {picked && <p>將提交嘅內容：{picked.text}</p>}
      <p>只會交所選原因同證據俾管理員，最多保存 30 日。舉報後仍可封鎖。</p>
      <button onClick={()=>confirm('確定提交以上舉報？')&&patch('report',{text:reason,id:picked?seq:''})}>提交舉報</button>
      <button className={s.leave} onClick={()=>confirm('封鎖會立即結束配對並清除對話，確定？之後輪次仍會繼續，直至你退出。')&&patch('block')}>封鎖並結束</button>
      {!test && <button className={s.leave} onClick={()=>confirm('撤回研究並清除本對研究紀錄？唔影響交流。')&&patch('withdrawStudy')}>撤回研究同意</button>}
    </fieldset>
  </details>;
}
