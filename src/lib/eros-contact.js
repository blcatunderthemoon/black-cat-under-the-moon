// Keep ordinary names, numbers and email addresses. Normalize full-width @ first.
const handle = /@\s*[a-z0-9_][a-z0-9_.]*/u;
const email = /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?![a-z0-9_-])/gu;
const platform = /(?:^|[^a-z])(?:i[\s._-]*g|t[\s._-]*g|insta)(?![a-z])|(?:^|[^a-z0-9])(?:t|ig)\s*\.\s*me(?:$|[^a-z0-9])|電報|电报/u;

export function containsContact(value) {
  const text = value.normalize('NFKC').toLowerCase().replace(/[\p{Cf}\uFE00-\uFE0F]/gu,'');
  return handle.test(text.replace(email,'')) || platform.test(text) || /instagram|telegram/.test(text.replace(/[\s._-]/g,''));
}
