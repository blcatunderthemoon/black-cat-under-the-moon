/**
 * Auth pages brand — pixel black cat + cream wordmark, matching chatroom.
 */
export default function AuthBrandHeader({ tagline, subtitle, className = '' }) {
  return (
    <header className={`auth-brand${className ? ` ${className}` : ''}`}>
      <img
        className="auth-brand__mark"
        src="/BlackCatPixLogo.png"
        alt=""
        width="72"
        height="72"
      />
      <h1 className="auth-brand__title pixel-font">
        Black Cat
        <br />
        Under <strong>The Moon</strong>
      </h1>
      {tagline ? <p className="auth-welcome-tag">{tagline}</p> : null}
      {subtitle ? <p className="auth-welcome-subtag">{subtitle}</p> : null}
    </header>
  );
}
