const contact = /(?:^|[^a-z])(?:i[\s._-]*g|t[\s._-]*g|insta(?:gram)?|telegram|whatsapp|wechat|snapchat|discord|line|signal)(?![a-z])|instagram|telegram|微[\s.]*信|電報|电报|加我|搵我私|私訊|聯絡方式|聯絡方法|電話號碼|電話幾多|帳號|賬號|用户名|用戶名|[＠@]|https?:|www\.|(?:t|ig|wa)\s*\.\s*me|[a-z0-9-]+\.(?:com|net|org|hk|io|me|app)\b|(?:\d[\s()+.-]*){7}/iu;

export function containsContact(value) {
  const text = value.normalize('NFKC').toLowerCase().replace(/[\p{Cf}\uFE00-\uFE0F]/gu,'');
  const compact = text.replace(/[\s._-]/g,'');
  return contact.test(text) || /instagram|telegram|whatsapp|wechat/.test(compact)
    || /(?:^|[^a-z0-9_])(?:[a-z][a-z0-9]*[._][a-z0-9._]+|[a-z]+\d{2,}[a-z0-9]*|\d+[a-z]+\d+)(?![a-z0-9])/i.test(text)
    || /(?:我叫|加我|搜尋|搜我|搵我|叫我|id\s*[:：])\s*[a-z][a-z0-9_.]{3,}/i.test(text)
    || (/^[a-z][a-z0-9_]{4,31}$/i.test(text.trim()) && !/^(hello|thanks|thankyou|sorry|morning|goodnight|okay|great|happy|welcome)$/i.test(text.trim()));
}
