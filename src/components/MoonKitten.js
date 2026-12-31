import {useEffect,useRef,useState} from 'react';
import s from '../styles/Eros.module.css';

const LIFT_KEY='moon-chat-trail-lift';
const LIFT_MS=1800;

function hongKongDate(now=Date.now()){
  return new Date(now+8*3600000).toISOString().slice(0,10);
}

function readLift(){
  try{return JSON.parse(localStorage.getItem(LIFT_KEY)||'null');}catch{return null;}
}

function writeLift(value){
  try{localStorage.setItem(LIFT_KEY,JSON.stringify(value));}catch{}
}

function prefersReducedMotion(){
  return typeof matchMedia==='function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function useHongKongDate(){
  const [date,setDate]=useState(hongKongDate);
  useEffect(()=>{
    const sync=()=>setDate(hongKongDate());
    const timer=setInterval(sync,30000);
    document.addEventListener('visibilitychange',sync);
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',sync);};
  },[]);
  return date;
}

function shouldLift(j,surface,date){
  if(!j?.start) return false;
  if(hongKongDate(j.start)>=date) return false;
  const prev=readLift();
  if(!prev || prev.start!==j.start) return true;
  if(prev.date<date) return true;
  if(prev.date===date && prev[surface]) return false;
  return prev.date===date && !!prev.qualified;
}

function markLift(j,surface,date){
  const prev=readLift();
  const same=prev?.start===j.start && prev.date===date;
  writeLift({
    start:j.start,date,day:j.day,mutual:j.mutual,pct:fraction(j)*100,qualified:true,
    trail:surface==='trail'||!!(same&&prev.trail),
    sheet:surface==='sheet'||!!(same&&prev.sheet)
  });
}

function liftPlan(j,surface,enabled){
  const date=hongKongDate();
  if(!enabled || !shouldLift(j,surface,date) || prefersReducedMotion()) return null;
  const prev=readLift();
  const target=fraction(j)*100;
  const previous=prev?.start===j.start && typeof prev.pct==='number'?prev.pct:Math.max(0,target-100/Math.max(1,j.days||7));
  return {fromPct:Math.min(previous,target)};
}

function useDailyLift(j,surface,enabled=true){
  const date=useHongKongDate();
  const [lift,setLift]=useState(()=>!!liftPlan(j,surface,enabled));
  const [fromPct,setFromPct]=useState(()=>liftPlan(j,surface,enabled)?.fromPct??null);
  const started=useRef(false);
  useEffect(()=>{
    started.current=false;
    if(!enabled || !shouldLift(j,surface,date) || prefersReducedMotion()){
      if(enabled && j?.start && shouldLift(j,surface,date)) markLift(j,surface,date);
      setLift(false);setFromPct(null);
      return;
    }
    const plan=liftPlan(j,surface,enabled);
    started.current=true;
    setFromPct(plan.fromPct);
    setLift(true);
    const timer=setTimeout(()=>{
      markLift(j,surface,date);
      started.current=false;
      setLift(false);
      setFromPct(null);
    },LIFT_MS);
    return ()=>{
      clearTimeout(timer);
      if(started.current) markLift(j,surface,date);
      started.current=false;
    };
  },[enabled,surface,date,j?.start,j?.day,j?.mutual,j?.days]);
  return {lift,fromPct};
}

function useLiftWidth(pct,lift,fromPct){
  const [width,setWidth]=useState(()=>lift && fromPct!=null?fromPct:pct);
  useEffect(()=>{
    if(!lift || fromPct==null){setWidth(pct);return;}
    setWidth(fromPct);
    let inner=0;
    const outer=requestAnimationFrame(()=>{inner=requestAnimationFrame(()=>setWidth(pct));});
    return ()=>{cancelAnimationFrame(outer);cancelAnimationFrame(inner);};
  },[pct,lift,fromPct]);
  return width;
}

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
  const pct=j?fraction(j)*100:0;
  const {lift,fromPct}=useDailyLift(j,'trail');
  const width=useLiftWidth(pct,lift,fromPct);
  if(!j)return null;
  return <div className={s.chatTrail} data-lift={lift||undefined}>
    {lift && <span className={s.speaker} role="status">相識進度已更新</span>}
    <span className={s.dayMark} aria-label={j.start?'相識第 '+j.day+' 日':'打個招呼'}>
      {j.start?<><PixelCalendar/><b>{j.day}</b></>:<PixelHello/>}
    </span>
    <div className={s.sky} role="progressbar" aria-label={'相識時間，目標 '+j.days+' 日'} aria-valuenow={Math.floor(pct)}>
      <TrailStars className={s.skyStars}/>
      <div style={{width:width+'%'}}><PixelPaw className={s.trailPaw} size={18}/></div>
      <span className={s.skyMoon} aria-hidden="true"><PixelMoon size={16}/></span>
    </div>
    {j.reveal && <span aria-label={'互相回覆 '+j.mutual+' 日，目標 '+j.minimum+' 日'}>
      {j.mutual}/{j.minimum}
    </span>}
    <button type="button" className={s.trailOpen} aria-haspopup="dialog" aria-label={j.stage?'查看進度及回訪':'查看相識進度'} onClick={onDetails}>{j.stage?'回訪':'詳情'} ›</button>
  </div>;
}

export function CatTrail({j,celebrate}){
  const elapsed=fraction(j);
  const pct=elapsed*100;
  const {lift,fromPct}=useDailyLift(j,'sheet',!!celebrate);
  const width=useLiftWidth(pct,lift,fromPct);
  const left=Math.max(0,Math.ceil((j.due-Date.now())/3600000));
  return <div className={s.trail} data-lift={lift||undefined}>
    {lift && <span className={s.speaker} role="status">相識進度已更新</span>}
    <div className={s.trailHead}><b>{j.start?'相識第 '+j.day+' 日':'一齊出發'}</b>
      {j.reveal && <span>{j.eligible?'已解鎖換相':elapsed===1?'已滿 '+j.days+' 日':left<=24 && j.start?'仲有 '+left+' 小時滿期':'目標 '+j.days+' 日'}</span>}</div>
    <div className={s.path} style={{'--distance':width+'%'}} role="progressbar" aria-label="相識時間" aria-valuenow={Math.floor(pct)}>
      <TrailStars className={s.pathStars}/>
      <div><PixelPaw className={s.trailPaw} size={18}/></div><span className={s.pathMoon} aria-hidden="true"><PixelMoon size={22}/></span>
    </div>
    {!j.start && <small>每人講一句就開始計時</small>}
    {j.reveal && <>
      <div className={s.trailHead}><b>互相回覆</b><span>{j.mutual} / {j.minimum} 日 {j.mutual>=j.minimum?'達標':''}</span></div>
      <div className={s.paws}>{Array.from({length:j.minimum},(_,i)=>
        <span key={i} data-lit={i<j.mutual} data-fresh={lift && i===j.mutual-1 || undefined} aria-label={'互相回覆第 '+(i+1)+' 日'+(i<j.mutual?'，已完成':'，未完成')}>
          <PixelPaw size={18}/><small>第 {i+1} 日</small>
        </span>)}</div>
      {!j.eligible && <small>兩項都完成，先可以自願換相。<br/>相識滿 {j.days} 日，互相回覆滿 {j.minimum} 日。<br/>互相回覆以香港時間 00:00<br/>計新一日。</small>}
    </>}
  </div>;
}
