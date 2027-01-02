import theme from '../styles/Eros.module.css';
import s from '../styles/MoonPage.module.css';

export default function MoonPage({title, children, actions, logo = false}) {
  return <main className={theme.home}>
    <div className={s.card}>
      {logo && <img className={s.logo} src="/BlackCatPixLogo.png" width="64" height="64" alt=""/>}
      <h1>{title}</h1>
      {children}
      {actions && <div className={s.actions}>{actions}</div>}
    </div>
  </main>;
}
