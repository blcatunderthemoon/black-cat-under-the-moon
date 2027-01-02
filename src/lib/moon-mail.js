export function invitation(origin) {
  const site=new URL(origin);
  if(site.protocol!=='https:' || site.username || site.password) throw Error('Invalid public site');
  const link=new URL('/login',site);
  link.searchParams.set('redirect','/?invite=1');
  return {
    subject:'月下配對 · 有一位新朋友想介紹俾你',
    text:['你好，','多謝你同我哋分享你嘅生活同對關係嘅期望。根據你哋兩個今期填嘅問卷，我哋為你搵到一位互相符合條件嘅朋友。','用報名時嘅帳戶登入，睇完對方同意公開嘅摘要，再決定今次適唔適合。雙方都有興趣，就開始對話。',link.href,'你可以揀「今次唔適合」，亦可以隨時退出。請勿直接回覆呢封電郵。','Black Cat Under The Moon'].join('\n\n'),
  };
}

export function readyMessage(origin) {
  const link=new URL('/login?redirect=/',origin);
  return {subject:'月下配對 · 你哋可以開始傾偈喇',
        text:['你哋都確認想認識對方，聊天室已經準備好。','用報名時嘅帳戶登入，試下由今日一件小事開始。',link.href,'Black Cat Under The Moon'].join('\n\n')};
}
