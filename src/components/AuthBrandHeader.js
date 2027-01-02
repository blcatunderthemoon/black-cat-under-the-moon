// Fixed 5×7 lettering keeps the wordmark independent of webfont loading.
const pixels = {
  B:[30,17,17,30,17,17,30], l:[12,4,4,4,4,4,14], a:[0,0,14,1,15,17,15],
  c:[0,0,15,16,16,16,15], k:[16,16,18,20,24,20,18], C:[14,17,16,16,16,17,14],
  t:[8,8,30,8,8,9,6], U:[17,17,17,17,17,17,14], n:[0,0,30,17,17,17,17],
  d:[1,1,15,17,17,17,15], e:[0,0,14,17,31,16,14], r:[0,0,22,25,16,16,16],
  T:[31,4,4,4,4,4,4], h:[16,16,30,17,17,17,17], M:[17,27,21,21,17,17,17],
  o:[0,0,14,17,17,17,14], E:[31,16,16,30,16,16,31], A:[14,17,17,31,17,17,17]
};

export function PixelWords({text,height=14}) {
  const pitch=text==='BETA'?8:6;
  const width=(text.length-1)*pitch+5;
  const path=Array.from(text,(letter,i)=>(pixels[letter]||[]).map((row,y)=>
    Array.from({length:5},(_,x)=>row & (16>>x)?`M${pitch*i+x} ${y}h1v1h-1z`:'').join('')
  ).join('')).join('');
  return <svg role="img" preserveAspectRatio="none" aria-label={text} viewBox={`0 0 ${width} 7`} width={width*2} height={height} overflow="visible" fill="currentColor" shapeRendering="crispEdges"><path d={path}/></svg>;
}

// Canonical pixel wordmark. Keep the static About page in sync.
export function MoonWordmark({singleLine=false}={}){
  return <svg role="img" aria-label="Black Cat Under The Moon" width={singleLine?286:166} height={singleLine?11:32} viewBox={singleLine?"0 0 286 11":"0 0 166 32"}
    style={{display:'block',maxWidth:'100%',overflow:'visible',filter:'drop-shadow(0 0 6px #ffe3ac44)'}}
    stroke="currentColor" strokeWidth=".32">
    <g color="#f2e8cc">
      <g transform={singleLine?undefined:"translate(30 0)"}><PixelWords text="Black Cat" height={11}/></g>
      <g transform={singleLine?"translate(120 0)":"translate(0 21)"}><PixelWords text="Under" height={11}/></g>
    </g>
    <g color="#e08fa8" transform={singleLine?"translate(192 0)":"translate(72 21)"}><PixelWords text="The Moon" height={11}/></g>
  </svg>;
}

/**
 * Auth pages brand — pixel black cat + cream wordmark, matching chatroom.
 */
export default function AuthBrandHeader({ showLoginArt = false, icon, tagline, subtitle, className = '' }) {
  return (
    <header className={`auth-brand${className ? ` ${className}` : ''}`}>
      {showLoginArt ? <div className="login-moon" aria-hidden="true">
        <i/><i/><i/><i/><i/><i/>
        <img src="/BlackCatPixLogo.png" width="124" height="124" alt=""/>
      </div> : <img
        className="auth-brand__mark"
        src="/BlackCatPixLogo.png"
        alt=""
        width="72"
        height="72"
      />}
      <h1 className="auth-brand__title moon-wordmark" aria-label="Black Cat Under The Moon">
        <MoonWordmark/>
      </h1>
      {showLoginArt && <span className="login-beta"><PixelWords text="BETA"/></span>}
      {tagline ? <p className="auth-welcome-tag">{icon && <span aria-hidden="true">{icon}</span>}{tagline}</p> : null}
      {subtitle ? <p className="auth-welcome-subtag">{subtitle}</p> : null}
    </header>
  );
}
