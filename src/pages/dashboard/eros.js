import { useState, useEffect } from 'react';
import MoonPhotoEvents from '../../components/MoonPhotoEvents';
import MoonResearch from '../../components/MoonResearch';
import {ConfirmAction} from '../../components/MoonConfirm';
import MoonReview from '../../components/MoonReview';
import Layout from '../../components/dashboard/Layout';
import { dashboardFetch } from '../../lib/dashboard-fetch';
import s from '../../styles/Eros.module.css';

async function loadPhotoEvents(){
  const response=await dashboardFetch('/api/dashboard/photo-events');
  if(!response.ok)throw Error();
  return (await response.json()).events;
}

export default function Settings() {
  const [rules,set] = useState(null);
  const [stats,setStats]=useState(null);
  const [count,total] = useState(0);
  const [delivery,report]=useState(null);
  async function notify(retry=false){
    wait(true);
    try{
      let pending;
      do {
        const res=await dashboardFetch('/api/dashboard/eros-invites',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({retry})});
        const data=await res.json();
        if(!res.ok) return tell(data.error || '未能寄出通知');
        retry=false;
        report(data);
        pending=data.remaining;
      } while(pending>0);
      tell('通知處理完成，請核對寄送數目。');
    } catch {tell('連線中斷，請按繼續寄送。');}
    finally {wait(false);}
  }
  const [safety,setSafety]=useState(false);
  const [preview,show]=useState(null);
  const [result,summary]=useState(null);
  const [note,tell] = useState('');
  const [busy,wait] = useState(false);
  async function sync(save) {
    wait(true);
    try {
      const res = await dashboardFetch('/api/dashboard/eros',save ? {
        method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(rules)
      } : {});
      const data = await res.json();
      if (!res.ok) return tell(data.error || '請重新登入');
      show(null);
      summary(data.finalized ? data.pairCount : null);
      set(data.rules);
      total(data.count);
      setStats(data.stats);
      tell(save ? '已儲存，首頁重新載入後生效。' : '');
    } catch { tell('連線失敗，請重試'); }
    finally { wait(false); }
  }
  useEffect(() => { sync(false); },[]);
  const change = (key,value) => {show(null);set({...rules,[key]:value});};
  async function match(commit) {

    wait(true);
    try {
      const res=await dashboardFetch('/api/dashboard/eros',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({revision:rules.revision,stamp:commit?preview.stamp:undefined})});
      const data=await res.json();
      if(!res.ok) {show(null);tell(data.error);return;}
      if(commit) {await sync(false);await notify();}
      else {show(data);tell('預覽按已儲存設定計算，未儲存嘅修改唔會生效。');}
    } catch {tell('未能確認結果，請重新載入');}
    finally {wait(false);}
  }
  return <Layout pageTitle="Eros 實驗設定" breadcrumb="儀表板 / Eros">
    <section className={s.panel}>
      <small>月下配對 · 第 {stats?.round || '001'} 期 · {stats?.environment}</small>
      {rules && <MoonPhotoEvents load={loadPhotoEvents}/>}
      {rules && <MoonResearch key={String(result)} current={stats?.complete}/>}
      <h2>第 {stats?.round || '001'} 期 · 已報名 {rules ? count : '…'} 人</h2>
      {stats && <details className="ph-no-capture">
        <summary>新版問卷 v{stats.version} · 有效 {stats.complete} 份 · 已排除 {stats.excluded} 份</summary>
        <p>只列今輪有效報名。舊版、資料不完整同測試配對唔會加入配對池。時間為香港時間。</p>
        {stats.registrations?.length ? <ol>{stats.registrations.map((row,i)=>
          <li key={i}>{row.displayName} · {row.carried?'跨輪沿用':'今輪填寫'} · {new Date(row.at).toLocaleString('zh-HK',{timeZone:'Asia/Hong_Kong'})}</li>
        )}</ol> : <p>未有新版報名。</p>}
      </details>}
      <p>首位參加者報名後，只可調整名額、截止時間同招募狀態。匿名期、話題同換相設定會顯示喺首頁，雙方接受後開放聊天。</p>
      <p>已交新版問卷而且未退出嘅人，開放新一期時會自動沿用最近一份問卷參加。退出後要再填問卷先會再參加。</p>
      {stats && rules && !rules.open && result!==null && <ConfirmAction disabled={busy} title="開始下一期？" info="今期資料會保留，已報名而且未退出嘅人會喺下期開放後自動參加。" label="開始下一期" onConfirm={async()=>{
        wait(true);
        try {
          const res=await dashboardFetch('/api/dashboard/eros',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'next-round'})});
          const data=await res.json();
          if(!res.ok) return tell(data.error || '未能開始下一期');
          summary(null); show(null); set(data.rules); total(data.count); setStats(data.stats); tell('已開始第 '+data.stats.round+' 期，請檢查設定後再開啟報名。');
        } catch { tell('連線失敗，請重試'); }
        finally { wait(false); }
      }}>開始下一期</ConfirmAction>}
      {rules && <form onSubmit={e=>{e.preventDefault();sync(true);}}>
        <fieldset disabled={busy || result!==null}>
          <label><input type="checkbox" checked={rules.applications===0} onChange={e=>change('applications',e.target.checked?0:60)}/> 問卷不限份數</label>
          {rules.applications!==0 && <label>問卷報名上限（人）<input type="number" min={rules.limit} max={200} required value={rules.applications} onChange={e=>change('applications',e.target.valueAsNumber||'')}/></label>}
          <label>問卷截止時間（香港時間，留空由管理員手動截止）
            <input type="datetime-local" value={rules.closeAt?new Date(rules.closeAt+28800000).toISOString().slice(0,16):''} onChange={e=>change('closeAt',e.target.value?Date.parse(e.target.value+':00+08:00'):0)}/>
          </label>
          <p>到期後自動停止收表。預覽配對前請取消「開放報名」並儲存。</p>
          <label>成功配對人數上限（雙數）<input type="number" min={2} max={20} step={2} required value={rules.limit} onChange={e=>change('limit',+e.target.value)}/></label>
          <fieldset disabled={count>0}>
            <label>最低內部配對分數（0–100）<input type="number" min={0} max={100} required value={rules.minScore} onChange={e=>change('minScore',e.target.valueAsNumber ?? '')}/></label>
            <label>實驗名稱<input required maxLength={50} value={rules.title} onChange={e=>change('title',e.target.value)}/></label>
            <label>最低年齡（歲）<input type="number" min={23} max={rules.maxAge || 40} required value={rules.minAge} onChange={e=>change('minAge',e.target.valueAsNumber || '')}/></label>
            <label>最高年齡（歲）<input type="number" min={rules.minAge || 23} max={40} required value={rules.maxAge} onChange={e=>change('maxAge',e.target.valueAsNumber || '')}/></label>
            <p>最低同最高年齡都可以報名。只限制報名資格，唔代表參加者接受整個年齡範圍。</p>
            <label>匿名期（日）<input type="number" min={1} max={30} required value={rules.days} onChange={e=>change('days',+e.target.value)}/></label>
            {['activeDays','extension','inviteHours'].map((key,i)=><label key={key}>{['最低雙向交流日數','可延長日數（0–7）','邀請有效時數'][i]}
              <input type="number" min={i===1?0:1} max={[rules.days,7,168][i]} required value={rules[key]} onChange={e=>change(key,e.target.valueAsNumber)}/>
            </label>)}
            <label><input type="checkbox" checked={rules.selfie} onChange={e=>change('selfie',e.target.checked)}/> 自願自拍確認（只限同分優先）</label>
            <label><input type="checkbox" checked={rules.prompts} onChange={e=>change('prompts',e.target.checked)}/> 每日話題及雙人默契題</label>
            <label><input type="checkbox" checked={rules.reveal} onChange={e=>change('reveal',e.target.checked)}/> 匿名期後雙方同意換相</label>
          </fieldset>
          <label><input type="checkbox" checked={rules.open} onChange={e=>change('open',e.target.checked)}/> 開放報名</label>
          <button>儲存設定</button>
        </fieldset>
      </form>}
      {result!==null ? <>
        <p>已鎖定 {result} 對。寄送期間請保持此頁開啟。</p>
        {delivery && <p>SMTP 已接收 {delivery.sent} · 待發 {delivery.remaining} · 略過 {delivery.skipped} · 失敗 {delivery.failed} · 待核對 {delivery.review}</p>}
        {delivery?.ready && <p>聊天室通知 · SMTP 已接收 {delivery.ready.sent} · 失敗 {delivery.ready.failed} · 待核對 {delivery.ready.review}</p>}
        <button disabled={busy} onClick={()=>notify(true)}>繼續寄送及重試失敗通知</button>
      </> : rules && !rules.open && count>0 && <>
        <button disabled={busy} onClick={()=>match(false)}>預覽一對一配對</button>
        {preview && <p>完整問卷 {preview.eligible} 份，可配 {preview.preview} 對。<br/>
          {preview.preview>0 && <ConfirmAction disabled={busy} title="確認配對並寄信？" info="確認後今輪無法重新配對或開放報名。系統會向成功配對者寄出個別通知，請保持此頁開啟。" label="確認並寄信" onConfirm={()=>match(true)}>確認配對並寄出通知</ConfirmAction>}
        </p>}
      </>}
      <details onToggle={e=>setSafety(e.currentTarget.open)}><summary>核對及安全 · 查看待辦</summary>{safety && <MoonReview key={String(result)+':'+count}/>}</details>
      <p role="status">{note}</p>
      <button disabled={busy} onClick={()=>sync(false)}>重新載入</button>
    </section>
  </Layout>;
}
