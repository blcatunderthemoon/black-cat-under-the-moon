const assert=require('node:assert/strict');
const {blockedEmail,domains}=require('../src/lib/email-domain.cjs');
for(const host of ['useburnermail.com','mailinator.com','Sub.YOPmail.com.','temp-mail.org','10minutemail.com','mailinator。com','guerrillamail.com','ｍailinator.com'])
  assert(blockedEmail('a+tag@'+host),host);
for(const host of ['gmail.com','privaterelay.appleid.com','icloud.com','proton.me','outlook.com','yahoo.com.hk','connect.hku.hk','university.edu.pl','example-boundary-mailinator.com','mailinator.com.example.org'])
  assert(!blockedEmail('a+tag@'+host),host);
const sql=require('fs').readFileSync('moon-email-guard.sql','utf8');
assert.deepEqual(new Set([...sql.matchAll(/string_to_array\('([^']+)'/g)].flatMap(m=>m[1].split(' '))),domains);
const csv=require('fs').readFileSync('moon-email-setup/02-domains.csv','utf8').trimEnd().split(/\r?\n/);
assert.equal(csv.shift(),'domain');
assert.deepEqual(csv,[...domains].sort());
const digest=require('crypto').createHash('sha256').update(csv.join('\n')).digest('hex');
assert(require('fs').readFileSync('moon-email-setup/03-finish.sql','utf8').includes(digest));
console.log('Email rules and SQL list agree',domains.size);
