const activities={
  睇戲:'有冇一套戲，你睇完會想即刻同人傾個結局？',
  聽歌:'如果用一首歌形容今日，你會揀邊首？',
  行山:'行山嗰陣，你最期待山頂嘅風景，定沿途傾偈嘅時間？',
  煮飯:'如果今晚一齊煮一餐，你想負責邊道餸？',
  旅行:'如果聽朝可以出發去一個地方，你會帶我去邊？',
  打機:'如果我哋要組隊過關，你通常會擔當咩角色？',
};
const starters={
  分享今日小事:'今日有冇一件好細嘅事，令你忍唔住笑咗？',
  問有趣假設題:'如果聽日突然多咗三個鐘自由時間，你會點用？',
  交換興趣推介:'最近有咩令你一開始就停唔到，好想推介俾人？',
  慢慢打招呼:'你好呀，今日過得點？得閒先覆就得。',
};

// Only return curated phrases, never either questionnaire or the internal score.
export function conversation(a={},b={},day=1){
  const same=k=>Boolean(a[k]) && a[k]===b[k];
  const shared=same('interests')&&Object.hasOwn(activities,a.interests);
  const insight=shared ? '你哋都想一齊'+a.interests+'，不如由一次難忘嘅經歷講起。'
    : same('weekend_mode')?'你哋對理想週末有相似想法。不如一人安排半日，睇下會點過。'
    :'你哋揀嘅活動有啲唔同。可以一人推介一樣自己鍾意、對方又容易試嘅事。';
  const rhythm=same('chat_window') && a.chat_window!=='時間唔固定'
    ? '你哋方便傾偈嘅時間有重疊，可以約個大家舒服嘅時間。'
    :'大家嘅回覆節奏可能唔同。忙嗰陣講聲「我遲啲再傾」就得。';
  const deck=[same('opener')?starters[a.opener]:null,
    activities[a.interests],activities[b.interests],
    same('comfort')?'如果今日特別攰，有咩小事會令你覺得有人陪住？':'你心情唔好時，想有人聽你講，定同你轉個輕鬆話題？',
    '你平時最鍾意一日入面邊段時間？',
    '如果一齊過一個唔使趕時間嘅星期日，你會點安排？',
    '細個有咩興趣，到而家你都仲好鍾意？',
    '最近有冇一樣小事係你想試，但一直未開始？',
    '呢幾日傾偈，有邊個話題係你仲想繼續傾落去？',
  ];
  const unique=[...new Set(deck.filter(Boolean))];
  return {insight,rhythm,day,prompts:[0,1,2].map(i=>unique[(day-1+i)%unique.length])};
}
