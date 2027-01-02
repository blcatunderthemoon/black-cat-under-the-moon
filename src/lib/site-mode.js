/** True when SITE_MODE=classic. Eros / Before Sight is the default public site. */
export function isClassicSiteMode() {
  return process.env.NEXT_PUBLIC_CLASSIC_MODE === '1';
}
