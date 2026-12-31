/**
 * Global legal footer — visible on all Next.js pages for PayPal / compliance crawlers.
 */

const LEGAL_LINKS = [
  { href: '/about.html', label: '關於我們' },
  { href: '/tos.html', label: '使用條款' },
  { href: '/privacy.html', label: '私隱政策' },
  { href: '/refund.html', label: '退款政策' },
  { href: '/contact.html', label: '聯絡我們' },
];

export default function SiteLegalFooter() {
  return (
    <footer className="site-chrome-footer">
      <nav className="site-chrome-footer__nav" aria-label="法律與聯絡">
        {LEGAL_LINKS.flatMap((link, i) => [
          i > 0 ? <span key={`${link.href}-sep`} className="site-chrome-footer__sep" aria-hidden="true">·</span> : null,
          <a key={link.href} href={link.href}>{link.label}</a>,
        ])}
      </nav>
      <p className="site-chrome-footer__meta">© Black Cat Under The Moon</p>
    </footer>
  );
}

/** HTML snippet for static public pages */
export const STATIC_LEGAL_FOOTER_HTML = `
<footer class="site-chrome-footer" id="site-footer">
  <nav class="site-chrome-footer__nav" aria-label="法律與聯絡">
    <a href="about.html">關於我們</a>
    <span class="site-chrome-footer__sep" aria-hidden="true">·</span>
    <a href="tos.html">使用條款</a>
    <span class="site-chrome-footer__sep" aria-hidden="true">·</span>
    <a href="privacy.html">私隱政策</a>
    <span class="site-chrome-footer__sep" aria-hidden="true">·</span>
    <a href="refund.html">退款政策</a>
    <span class="site-chrome-footer__sep" aria-hidden="true">·</span>
    <a href="contact.html">聯絡我們</a>
  </nav>
  <p class="site-chrome-footer__meta">© Black Cat Under The Moon</p>
</footer>`;
