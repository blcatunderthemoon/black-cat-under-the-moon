import {useState,useEffect} from 'react';
import {dashboardFetch} from '../lib/dashboard-fetch';
import {ObjectPhoto} from './MoonJourney';
import s from '../styles/Eros.module.css';

export default function MoonReview(){
  const [data,set]=useState(null),[image,show]=useState(null),[error,tell]=useState(''),[busy,wait]=useState(false);
  async function sync(action,id){
    tell('');wait(true);show(null);
    try{
      const res=await dashboardFetch('/api/dashboard/moon',action?{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,id})
      }:{});
      if(!res.ok) throw Error();
      if(action==='image') show({id,blob:await res.blob()});
      else set(await res.json());
    } catch {tell('無法處理，請重新載入檢查權限、核對時限或相片清理狀態。');}
    finally {wait(false);}
  }
  useEffect(()=>{sync();},[]);
  useEffect(()=>{
    if(!image) return;
    const timer=setTimeout(()=>show(null),60000);
    return ()=>clearTimeout(timer);
  },[image]);
  return <section className={s.review}>
    <h2>核對及安全</h2>
    <button disabled={busy} onClick={()=>sync()}>更新狀態</button>
    {error && <p role="alert">{error}</p>}
    {data && <fieldset disabled={busy}>
      <p>到期待清除相片 {data.overdue} · 待核對 {data.checks.length} · 待處理舉報 {data.reports.length}</p>
      {data.checks.map(c=><article key={c.id}>
        <p>{c.pose} · 到期 {new Date(c.expires).toLocaleString('zh-HK')}</p>
        {image?.id===c.id ? <>
          <ObjectPhoto blob={image.blob}/>
          <button onClick={()=>sync('approve',c.id)}>確認動作並刪相</button>
          <button onClick={()=>sync('reject',c.id)}>未通過並刪相</button>
        </>:<button onClick={()=>sync('image',c.id)}>查看核對相片</button>}
      </article>)}
      {data.reports.map(r=><details key={r.id}>
        <summary>{r.reason} · {new Date(r.at).toLocaleString('zh-HK')}</summary>
        <p>{r.room} · 提交方 {r.side} · {r.evidence||'無附加訊息'}</p>
        <button onClick={()=>confirm('處理完成並刪除證據？')&&sync('resolve',r.id)}>結案並刪除</button>
      </details>)}
      <h2>自願研究 · 以配對為單位</h2>
      <p>只包括雙方同意研究嘅房間。未到觀察時間嘅組合暫不計入。</p>
      {data.ratios.map(r=><p key={r.label}>{r.label}　{r.total?r.count+' / '+r.total+'（'+Math.round(100*r.count/r.total)+'%）':'未有資料'}</p>)}
      <h3>自願回訪 · 最少五份先顯示平均</h3>
      {data.feedback.map(f=><p key={f.key+f.question}>{{third:'第三日',before:'換相前',after:'換相後'}[f.key]} · {f.question} {f.mean} / 5（{f.count} 份）</p>)}
    </fieldset>}
  </section>;
}
