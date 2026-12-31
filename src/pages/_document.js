import { Html, Head, Main, NextScript } from 'next/document';

export default function Document() {
  return (
    <Html lang="zh-Hant">
      <Head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="/css/auth-nav.css?v=20261231mobile" />
        <link rel="stylesheet" href="/css/mobile-webview-scroll.css?v=20260713echo" />
        <link rel="stylesheet" href="/css/moon-boot.css?v=20261231boot2" />
        <link
          href="https://fonts.googleapis.com/css2?family=Press+Start+2P&family=Noto+Sans+TC:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </Head>
      <body data-analytics-surface="next">
        <div id="moon-boot" className="moon-boot" aria-hidden="true">
          <div className="moon-boot__card">
            <div className="moon-boot__scene" aria-hidden="true">
              <i className="moon-boot__star" />
              <i className="moon-boot__star" />
              <i className="moon-boot__star" />
              <i className="moon-boot__star" />
              <i className="moon-boot__star" />
              <img src="/BlackCatPixLogo.png" alt="" width="140" height="140" />
            </div>
            <p className="moon-boot__brand">Black Cat<br />Under <strong>The Moon</strong></p>
            <p className="moon-boot__label" role="status">載入中<span className="moon-boot__dots" aria-hidden="true" /></p>
            <div className="moon-boot__bar" aria-hidden="true"><i /></div>
          </div>
        </div>
        <script
          dangerouslySetInnerHTML={{
            __html: "(function(){try{var standalone=window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;var preview=/(?:\\?|&)boot=1(?:&|$)/.test(location.search);if(!standalone&&!preview)return;document.documentElement.classList.add('moon-booting');var boot=document.getElementById('moon-boot');if(boot)boot.removeAttribute('aria-hidden');}catch(e){}})();",
          }}
        />
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
