// Only Instagram / Telegram references. A handle, URL or number alone is allowed.
const platform = /(?:^|[^a-z])(?:i[\s._-]*g|t[\s._-]*g|insta)(?![a-z])|(?:^|[^a-z0-9])(?:t|ig)\s*\.\s*me(?:$|[^a-z0-9])|電報|电报/u;

export function containsContact(value) {
  const text = value.normalize('NFKC').toLowerCase().replace(/[\p{Cf}\uFE00-\uFE0F]/gu,'');
  return platform.test(text) || /instagram|telegram/.test(text.replace(/[\s._-]/g,''));
}
