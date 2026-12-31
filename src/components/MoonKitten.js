import s from '../styles/Eros.module.css';

export default function MoonKitten(){
  return <svg aria-hidden="true" className={s.kitten} viewBox="0 0 16 16" width="32" height="32" shapeRendering="crispEdges">
    <g className={s.tail} fill="#1a1228">
      <rect x="12" y="10" width="2" height="2"/>
      <rect x="13" y="8" width="2" height="3"/>
      <rect x="12" y="7" width="2" height="2"/>
    </g>
    <g fill="#140e22">
      <rect x="3" y="2" width="2" height="3"/>
      <rect x="11" y="2" width="2" height="3"/>
      <rect x="4" y="4" width="8" height="2"/>
      <rect x="3" y="6" width="10" height="6"/>
      <rect x="4" y="12" width="8" height="2"/>
      <rect x="5" y="14" width="2" height="1"/>
      <rect x="9" y="14" width="2" height="1"/>
    </g>
    <g fill="#c9b4ff">
      <rect x="3" y="2" width="2" height="1"/>
      <rect x="11" y="2" width="2" height="1"/>
      <rect x="4" y="4" width="8" height="1"/>
      <rect x="3" y="6" width="1" height="6"/>
      <rect x="12" y="6" width="1" height="6"/>
      <rect x="4" y="13" width="8" height="1"/>
    </g>
    <rect x="4" y="3" width="1" height="1" fill="#f2aacf"/>
    <rect x="11" y="3" width="1" height="1" fill="#f2aacf"/>
    <g className={s.blink} fill="#ffe7a2">
      <rect x="5" y="7" width="2" height="2"/>
      <rect x="9" y="7" width="2" height="2"/>
    </g>
    <rect x="7" y="10" width="2" height="1" fill="#f2aacf"/>
  </svg>;
}

export function PixelMoon({className,size=18}){
  return <svg aria-hidden="true" className={className} viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges">
    <rect x="6" y="1" width="5" height="1" fill="#ffe7a2"/>
    <rect x="4" y="2" width="6" height="1" fill="#ffe7a2"/>
    <rect x="3" y="3" width="5" height="2" fill="#ffe7a2"/>
    <rect x="3" y="5" width="4" height="6" fill="#ffe7a2"/>
    <rect x="4" y="11" width="5" height="2" fill="#ffe7a2"/>
    <rect x="6" y="13" width="5" height="1" fill="#ffe7a2"/>
    <rect x="8" y="3" width="2" height="1" fill="#fff6d2"/>
    <rect x="5" y="6" width="1" height="3" fill="#fff6d2"/>
  </svg>;
}

export function PixelPaw({size=16,className}){
  return <svg aria-hidden="true" className={className} viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges">
    <g fill="#d978a6">
      <rect x="1" y="5" width="4" height="1"/>
      <rect x="0" y="6" width="6" height="3"/>
      <rect x="1" y="9" width="4" height="1"/>
      <rect x="4" y="2" width="4" height="1"/>
      <rect x="3" y="3" width="6" height="3"/>
      <rect x="4" y="6" width="4" height="1"/>
      <rect x="8" y="2" width="4" height="1"/>
      <rect x="7" y="3" width="6" height="3"/>
      <rect x="8" y="6" width="4" height="1"/>
      <rect x="11" y="5" width="4" height="1"/>
      <rect x="10" y="6" width="6" height="3"/>
      <rect x="11" y="9" width="4" height="1"/>
      <rect x="4" y="8" width="8" height="1"/>
      <rect x="3" y="9" width="10" height="5"/>
      <rect x="4" y="14" width="8" height="1"/>
      <rect x="5" y="15" width="6" height="1"/>
    </g>
    <g fill="#ffc1dc">
      <rect x="2" y="6" width="2" height="3"/>
      <rect x="5" y="3" width="2" height="3"/>
      <rect x="9" y="3" width="2" height="3"/>
      <rect x="12" y="6" width="2" height="3"/>
      <rect x="5" y="9" width="6" height="5"/>
      <rect x="6" y="14" width="4" height="1"/>
    </g>
    <g fill="#ffe8f4">
      <rect x="2" y="6" width="1" height="1"/>
      <rect x="5" y="3" width="1" height="1"/>
      <rect x="9" y="3" width="1" height="1"/>
      <rect x="12" y="6" width="1" height="1"/>
      <rect x="6" y="10" width="2" height="1"/>
    </g>
    <g className={s.pawSpark} fill="#fff6d2">
      <rect x="14" y="0" width="1" height="3"/>
      <rect x="13" y="1" width="3" height="1"/>
    </g>
  </svg>;
}

function PixelCalendar({size=16}){
  return <svg aria-hidden="true" viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges">
    <rect x="3" y="1" width="2" height="3" fill="#ffe2b7"/>
    <rect x="11" y="1" width="2" height="3" fill="#ffe2b7"/>
    <rect x="2" y="3" width="12" height="11" fill="#c9a36a"/>
    <rect x="3" y="4" width="10" height="9" fill="#3d2a22"/>
    <rect x="3" y="4" width="10" height="2" fill="#e8c27a"/>
    <rect x="5" y="8" width="2" height="2" fill="#ffe2b7"/>
    <rect x="9" y="8" width="2" height="2" fill="#ffe2b7"/>
    <rect x="5" y="11" width="2" height="1" fill="#c9a36a"/>
    <rect x="9" y="11" width="2" height="1" fill="#c9a36a"/>
  </svg>;
}

function PixelHello({size=16}){
  return <svg aria-hidden="true" viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges">
    <rect x="2" y="3" width="12" height="8" fill="#c9a36a"/>
    <rect x="3" y="4" width="10" height="6" fill="#3d2a22"/>
    <rect x="5" y="6" width="2" height="2" fill="#ffe2b7"/>
    <rect x="9" y="6" width="2" height="2" fill="#ffe2b7"/>
    <rect x="4" y="11" width="3" height="2" fill="#c9a36a"/>
    <rect x="5" y="13" width="2" height="1" fill="#c9a36a"/>
  </svg>;
}

function TrailStars({className}){
  return <span className={className} aria-hidden="true"><i/><i/><i/><i/><i/></span>;
}

function fraction(j){
  return j.start?Math.min(1,Math.max(0,(Date.now()-j.start)/(j.days*86400000))):0;
}

export function ChatTrail({j,onDetails}){
  if(!j)return null;
  const pct=fraction(j)*100;
  return <div className={s.chatTrail}>
    <span className={s.dayMark} aria-label={j.start?'相識第 '+j.day+' 日':'打個招呼'}>
      {j.start?<><PixelCalendar/><b>{j.day}</b></>:<PixelHello/>}
    </span>
    <div className={s.sky} role="progressbar" aria-label={'相識時間，目標 '+j.days+' 日'} aria-valuenow={Math.floor(pct)}>
      <TrailStars className={s.skyStars}/>
      <div style={{width:pct+'%'}}><PixelPaw className={s.trailPaw} size={18}/></div>
      <span className={s.skyMoon} aria-hidden="true"><PixelMoon size={16}/></span>
    </div>
    {j.reveal && <span aria-label={'互相回覆 '+j.mutual+' 日，目標 '+j.minimum+' 日'}>
      {j.mutual}/{j.minimum}
    </span>}
    <button type="button" aria-haspopup="dialog" aria-label={j.stage?'查看進度及回訪':'查看相識進度'} onClick={onDetails}>{j.stage?'回訪':'詳情'} ›</button>
  </div>;
}

export function CatTrail({j}){
  const elapsed=fraction(j);
  const left=Math.max(0,Math.ceil((j.due-Date.now())/3600000));
  return <div className={s.trail}>
    <div className={s.trailHead}><b>{j.start?'相識第 '+j.day+' 日':'一齊出發'}</b>
      {j.reveal && <span>{j.eligible?'已解鎖換相':elapsed===1?'已滿 '+j.days+' 日':left<=24 && j.start?'仲有 '+left+' 小時滿期':'目標 '+j.days+' 日'}</span>}</div>
    <div className={s.path} style={{'--distance':elapsed*100+'%'}} role="progressbar" aria-label="相識時間" aria-valuenow={Math.floor(elapsed*100)}>
      <TrailStars className={s.pathStars}/>
      <div><PixelPaw className={s.trailPaw} size={18}/></div><span className={s.pathMoon} aria-hidden="true"><PixelMoon size={22}/></span>
    </div>
    {!j.start && <small>每人講一句就開始計時</small>}
    {j.reveal && <>
      <div className={s.trailHead}><b>互相回覆</b><span>{j.mutual} / {j.minimum} 日 {j.mutual>=j.minimum?'達標':''}</span></div>
      <div className={s.paws} aria-hidden="true">{Array.from({length:j.minimum},(_,i)=>
        <span key={i} data-lit={i<j.mutual}><PixelPaw size={18}/></span>)}</div>
      {!j.eligible && <small>兩項達標先可以自願換相 · 香港午夜換日</small>}
    </>}
  </div>;
}
