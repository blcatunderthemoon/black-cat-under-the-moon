// Server only. Do not send addresses to external verification services.
const {domainToASCII}=require('node:url');
const {getDomain}=require('tldts');
const protectedDomains=new Set(['privaterelay.appleid.com','icloud.com','appleid.com','mozmail.com','duck.com','simplelogin.com','simplelogin.fr','addy.io','passmail.net','proton.me','protonmail.com','pm.me','gmail.com','googlemail.com','yahoo.com','hotmail.com','outlook.com','live.com','qq.com','163.com']);
const domains=new Set([...require('disposable-email-domains'),...require('disposable-email-domains/wildcard.json'),'tempmail.com','useburnermail.com']
  .filter(d=>/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(d) && !protectedDomains.has(d) && getDomain(d,{allowPrivateDomains:true})));
function blockedEmail(email){
  const raw=String(email??'').trim().split('@');
  if(raw.length!==2 || !raw[0] || !raw[1] || /[\s/:?#%\\]/.test(raw[1])) return true;
  let d=domainToASCII(raw[1]).toLowerCase().replace(/\.$/,'');
  if(!d.includes('.') || d.includes('..')) return true;
  while(d.includes('.')){
    if(domains.has(d)) return true;
    d=d.slice(d.indexOf('.')+1);
  }
  return false;
}
module.exports={domains,blockedEmail,emailWarning:'暫時唔接受即棄電郵。請用可以長期收信嘅電郵地址，以便收到配對通知。'};
