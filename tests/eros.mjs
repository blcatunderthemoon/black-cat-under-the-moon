import assert from 'node:assert/strict';
import {NextRequest} from 'next/server.js';
import {middleware} from '../src/middleware.js';
import {validRules, initial} from '../src/lib/eros-rules.js';

const route = path => middleware(new NextRequest('https://example.com'+path));
process.env.SITE_MODE = 'eros';
assert.equal(route('/forum').headers.get('location'),'https://example.com/');
assert.equal(route('/index.html').status,307);
assert.equal(route('/api/inbox/send').status,404);
assert.equal(route('/api/billing/webhook').status,200);
assert.equal(route('/dashboard/eros').status,200);
assert.equal(route('/login').status,200);
assert.equal(route('/privacy.html').headers.get('x-middleware-rewrite'),null);
assert.equal(route('/privacy-classic.html').status,307);
process.env.SITE_MODE = 'classic';
assert.equal(route('/privacy.html').headers.get('x-middleware-rewrite'),'https://example.com/privacy-classic.html');
assert.equal(route('/index.html').status,200);
assert.equal(route('/forum').status,200);
assert.equal(route('/api/inbox/send').status,200);
assert.equal(route('/api/eros/registration').status,404);
assert.equal(validRules(initial),true);
for (const invalid of [{minAge:17},{minAge:36},{maxAge:121},{minAge:19.5},{maxAge:'35'},{limit:42},{limit:39},{limit:0},{days:0},{days:31},{open:'yes'},{title:' '}]) {
  assert.equal(validRules({...initial,...invalid}),false);
}
console.log('Eros and classic routing + rule checks passed');
import {containsContact} from '../src/lib/eros-contact.js';
for(const v of ['ＩＧ','你有冇tg？','i.g','t m? @john','gram_123','t.me/a','1234 5678','電報','te le gram','我叫mooncat','ig:mooncat','i\u200bg','foo@example.com']){
  assert(containsContact(v),v);
}
for(const v of ['你好呀','hello','你鍾意咩音樂？','night sky','我有兩隻貓']) assert(!containsContact(v),v);
console.log('Contact checks passed');
