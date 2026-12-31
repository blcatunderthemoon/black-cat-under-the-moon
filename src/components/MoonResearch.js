import {useEffect,useState} from 'react';
import {dashboardFetch} from '../lib/dashboard-fetch';
import s from '../styles/MoonResearch.module.css';

const stages={third:'第三日起',before:'換相前',after:'換相兩日後'};
const tabs=['配對流程','交流節奏','功能成效','換相前後','退出及回訪'];
const value=n=>n==null?'—':n;
const ratio=(n,d)=>d?n+' / '+d+' · '+Math.round(100*n/d)+'%':'—';
function Bars({rows,total}){
  return <div className={s.bars}>{rows.map(({label,count,total:den=total})=>
    <div key={label}><div><span>{label}</span><b>{ratio(count,den)}</b></div>
      <div className={s.track}><i style={{width:(den?Math.min(100,100*count/den):0)+'%'}}/></div>
    </div>)}</div>;
}
function Split({items}){
  return <div className={s.split}>{items.map(([label,n])=><div key={label}><small>{label}</small><strong>{value(n)}</strong></div>)}</div>;
}
function Responses({data}){
  return data.n<5?<p>收到 {data.n} 份，最少五份先顯示分布。</p>:<Bars rows={data.items} total={data.n}/>;
}
function Cards({rows}){
  return <div className={s.cards}>{rows.map(c=>
    <article key={c.key}>
      <small>{c.label}</small>
      <strong>{c.display}</strong>
      {c.rate!=null && <b>{Math.round(100*c.rate)}%</b>}
      <p>{c.unit} · {c.window}</p>
      {!c.hidden && <p>觀察中 {c.pending} · 未能觀察 {c.missing}</p>}
      {c.note && <p>{c.note}</p>}
    </article>)}</div>;
}
function Board({board}){
  if(!board) return null;
  return <>
    <h3>本輪營運</h3>
    <p>第 {board.round} 期 · {board.mode==='paid'?'收費':'免費'} · metric_v={board.metric_v} · {board.status} · 截止 {new Date(board.as_of).toLocaleString('zh-HK',{timeZone:'Asia/Hong_Kong'})} 香港</p>
    <Split items={[['合資格人數',board.eligible],['獲邀人數',board.invitedPeople],['雙方接受對數',board.mutualPairs],['已解鎖對數',board.unlockedPairs]]}/>
    <Cards rows={board.ops}/>
    <p>候補 {board.waitlist} 人。營運里程碑未寫入 {board.missingOps} 對，舊資料唔會用付款或頁面點擊補造。未同意研究唔會計入「沒有回覆」。</p>
    {board.silent48 && <p>解鎖滿 48 小時仍未雙向：無人先講 {board.silent48.none} · 只有一人傳訊 {board.silent48.one} · 提早退出 {board.silent48.left}</p>}
    <h3>研究樣本</h3>
    <Cards rows={board.research}/>
    <p>研究卡只計雙方同意、未撤回且未到期嘅配對。拒絕或撤回唔代表體驗失敗。</p>
    <h3>收費指標</h3>
    <p>{board.paid.note}</p>
    <Cards rows={board.paid.cards}/>
    <h3>渠道</h3>
    {board.channels.shown.length
      ?<Bars rows={board.channels.shown.map(c=>({label:c.channel,count:c.n,total:board.eligible}))}/>
      :<p>{board.channels.note||'未有渠道紀錄'}</p>}
    {board.channels.note && board.channels.shown.length>0 && <p>{board.channels.note}</p>}
  </>;
}
function Study({d,current}){
  const [tab,set]=useState(0);
  const samples=d.samples;
  const turns=d.gaps.reduce((a,r)=>a+r.count,0);
  const volume=d.periods.reduce((a,r)=>a+r.count,0);
  const names=['話題','每日默契題','雙人報告','主畫面'];
  const groups=[d.features.slice(0,4),d.features.slice(4,7),d.features.slice(7,13),d.features.slice(13)];
  return <>
    <Board board={d.roundBoard}/>
    <Split items={[[d.total?'鎖定時有效問卷':'目前有效問卷',d.total?d.submitted:current],['配對總數',d.total],['研究樣本（對）',samples],['研究已接受',d.funnel[2].count]]}/>
    <p>只分析雙方同意新版研究、未撤回且未到期嘅配對。其餘 {d.total-samples} 對唔當作流失。— 代表未有足夠觀察，唔係零。舊版 24 小時同第 3、7 日仍用接受／首次雙向起計，唔同上面 metric_v=2 混計。</p>
    <nav aria-label="研究分類">{tabs.map((label,i)=><button type="button" key={label} aria-pressed={tab===i} onClick={()=>set(i)}>{label}</button>)}</nav>
    <div className={s.body}>
    {tab===0 && <>
      <h3>由收到邀請到繼續認識</h3>
      <Bars rows={d.funnel} total={samples}/>
      <h3>真人確認與雙方接受</h3>
      {d.verification.length?<Bars rows={d.verification}/>:<p>兩組各滿五對先顯示。確認狀態只用嚟分組，唔代表因果關係。</p>}
      <h3>雙向交流</h3><Bars rows={[d.ratios[0],d.ratios[2],d.ratios[3]]}/>
      <p>只計已過完整觀察期嘅配對。第 3、7 日由首次雙向交流起計。</p>
    </>}
    {tab===1 && <>
      <h3>雙方接受後首七日</h3>
      <div className={s.scroll}><table><thead><tr>{['日數','雙向 / 到期','總訊息','每對中位','輪替','偏側 / 可比'].map(x=><th key={x}>{x}</th>)}</tr></thead>
      <tbody>{d.daily.map(r=><tr key={r.day}><th>D{r.day}</th>
        <td>{r.total?r.active+' / '+r.total:'—'}</td><td>{r.total?r.messages:'—'}</td>
        <td>{value(r.median)}</td><td>{r.total?r.turns:'—'}</td><td>{r.comparable?r.uneven+' / '+r.comparable:'—'}</td></tr>)}</tbody></table></div>
      <p>每 24 小時為一日。包含已退出配對嘅零訊息日。輪替指相鄰訊息由不同人發出。每日最少 10 條、其中一方佔八成或以上列為偏側。</p>
      <Split items={[['首個回覆中位（分鐘）',d.firstReply],['各對最長間隔中位（分鐘）',d.silent]]}/>
      <p>觀察滿七日、首七日有至少三日發言，而且每次都由同一方開口嘅配對　{ratio(d.oneSided,d.initiators)}</p>
      <h3>輪替間隔 · {turns} 次</h3><Bars rows={d.gaps} total={turns}/>
      <h3>發訊時段 · 香港時間 · {volume} 條</h3><Bars rows={d.periods} total={volume}/>
    </>}
    {tab===2 && <>
      <p>每項計曾使用嘅配對，分母係已接受研究配對。按鈕事件可能因離線而漏記。</p>
      {groups.map((rows,i)=><div key={names[i]}><h3>{names[i]}</h3><Bars rows={rows}/>{i===2 && d.reportDetails && <Bars rows={d.reportDetails}/>}</div>)}
      <p>曾經用主畫面 App 嘅配對，至少兩個香港曆日用 App 進入聊天室　{ratio(d.appReturn,d.appTotal)}</p>
      <h3>有冇帶動對話？</h3>
      <Bars rows={[d.ratios[1],d.ratios[9],{label:'有人作答嘅默契題中，雙方完成',count:d.completed,total:d.started},
        {label:'沉默六小時後使用工具，兩小時內恢復雙向交流',count:d.recovered,total:d.attempts}]}/>
      <p>默契題按每對每日計。恢復按觀察窗口計，唔代表功能造成回覆。</p>
    </>}
    {tab===3 && <>
      <h3>換相節奏偏好 · 第三日起</h3><Responses data={d.preferences}/>
      <h3>換相之後仲有冇交流？</h3><Bars rows={[10,11,4,7,5,8,6].map(i=>d.ratios[i])}/>
      <p>可比訊息量有 {d.photoN} 對。換相前約 48 小時按鐘點估算，換相後計足 48 小時，包括冇再傾嘅配對。</p>
      <Split items={[['換相前平均訊息',d.pre],['換相後平均訊息',d.post],['換相後首訊中位（分鐘）',d.postDelay]]}/>
      <h3>同一人前後評分 · {d.paired} 人</h3>
      {d.comparison.length?d.comparison.map(x=><p key={x.label}>{x.label}　{x.before} → {x.after} / 5</p>):<p>最少五人完成前後兩次回訪先顯示。</p>}
    </>}
    {tab===4 && <>
      <h3>主動離開 · {d.exits} 對</h3>
      <p>接受前 {d.declined} · 接受後未換相 {d.exits-d.declined-d.afterPhoto} · 換相後 {d.afterPhoto}。另有封鎖 {d.blocked}、已偵測到期 {d.expired} 對。</p>
      <p>由接受至退出中位日數　{value(d.exitDays)}</p>
      <h3>自願退出原因</h3><Responses data={d.reasons}/>
      {d.coverage.map(c=><div key={c.key}><h3>{stages[c.key]} · {c.n} 份，跳過 {c.skipped} 份</h3>
        {c.n<5?<p>最少五份先顯示平均分。</p>:d.feedback.filter(f=>f.key===c.key).map(f=><p key={f.question}>{f.question}　{f.mean} / 5</p>)}
      </div>)}
    </>}
    </div>
  </>;
}

export default function MoonResearch({current}){
  const [data,set]=useState(null),[loading,wait]=useState(false),[error,tell]=useState(false);
  async function load(){
    wait(true);tell(false);
    try{
      const res=await dashboardFetch('/api/dashboard/research?metric_v=2&mode=free');
      if(!res.ok)throw Error();
      set(await res.json());
    }catch{set(null);tell(true);}finally{wait(false);}
  }
  useEffect(()=>{load();},[]);
  return <section className={s.root+' ph-no-capture'}>
    <div className={s.heading}><h2>研究概覽</h2><button type="button" disabled={loading} onClick={load}>{loading?'載入中…':'更新統計'}</button></div>
    {error && <p role="alert">未能載入統計，請重新登入或重試。</p>}
    {data && <><small>第 {data.roundBoard?.round || '001'} 期 · {new Date(data.now).toLocaleString('zh-HK',{timeZone:'Asia/Hong_Kong'})} 香港</small><Study d={data} current={current}/></>}
  </section>;
}
