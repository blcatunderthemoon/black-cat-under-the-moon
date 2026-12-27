import {questions} from './eros-questions.js';

// Only these choices may appear in the mutual comparison. Keep copy tied to
// option text, so editing or reordering the questionnaire cannot mislabel it.
const topics={
  interests:['最想一齊做', {
    睇戲:'有冇一套戲，你想同我睇完再傾成晚個劇情？',
    聽歌:'如果我哋交換一首最近成日重播嘅歌，你會揀邊首？',
    行山:'有冇一條路線，你想帶我行一次？沿途有咩值得停低睇？',
    煮飯:'如果我哋今晚一齊入廚，你最想教我煮邊道餸？',
    旅行:'有邊個地方，你去過之後會想帶多個人再去一次？',
    打機:'如果我哋第一次組隊，你想玩合作解謎定一齊打大佬？'
  },'一齊做呢件事，邊個瞬間最令你覺得有人陪真好？','如果將我哋揀嘅兩樣活動放埋喺同一日，你想由邊樣開始？'],
  weekend_mode:['週末點過',{
    留喺屋企:'一個唔使出門口嘅星期日，屋企有咩就夠你開心一日？',
    出街探索:'如果星期六隨意揀一個站落車，你會先搵小店、美食，定沿住條街行？',
    隨心派:'最近一次臨時起意，結果比原定計劃更開心，係去咗邊？'
  },'如果今個週末一人安排半日，你會點安排你嗰半日？','如果一個人想出街，另一個想休息，你會點樣安排一個大家都期待嘅下晝？'],
  social_energy:['社交節奏',{
    偏靜:'有冇一個地方，就算兩個人唔講嘢，你都會覺得好自在？',
    動靜皆宜:'通常咩令你決定今日想見朋友，定自己靜吓？',
    鍾意熱鬧:'一班朋友聚埋，你最期待玩啲咩，定係純粹鍾意大家講笑？'
  },'你同新朋友熟落咗之後，同初初見面有咩分別？','去到一個大家都唔識人嘅聚會，你想我陪住你，定各自識朋友再會合？'],
  travel_mode:['旅行步伐',{
    計劃行程:'去旅行有邊樣嘢，你一定會出發前安排好先安心？',
    隨心探索:'旅行時有冇試過行錯路，反而發現咗一個好鍾意嘅地方？',
    放慢休息:'如果喺海邊住三日，完全唔趕行程，你想點過第一朝？'
  },'上次旅行有咩小習慣，係同你去過旅行先會知？','如果聽日去個陌生城市，只可以預先安排一件事，其餘即興，你想定低咩？'],
  opener:['點樣開口',{
    分享今日小事:'今日有冇一件小事，令你當刻好想搵個人分享？',
    問有趣假設題:'假如今晚有間只開一次嘅深夜小店，你希望佢賣咩？',
    交換興趣推介:'有咩你平時好少機會推介，但其實好想有人試一次？',
    慢慢打招呼:'你好呀，今日過得點？用一個表情形容都得。'
  },'你記唔記得最近一次同人一傾就唔覺過咗成個鐘，當時傾緊咩？','一個新朋友問過你咩問題，令你覺得幾容易接落去？'],
  daily_love_ritual:['平日點聯繫',{
    早晨晚安:'一句早晨或者晚安，加多句咩會令你第二日仲記得？',
    分享日常:'行街見到咩，你會第一時間想講俾在意嘅人聽？',
    定時傾電話:'平時傾電話，你最鍾意講今日發生嘅事，定天馬行空咁傾？',
    隨心聯絡:'忙緊嗰陣突然收到咩短訊，會令你笑一笑？'
  },'就算今日冇大事發生，你會想同我分享咩？','如果大家忙嘅時間唔同，有咩聯繫方式會令你覺得輕鬆又有被掛住？'],
  decision_making:['做決定嘅方式',{
    直覺:'最近一次跟直覺揀，結果有驚喜嘅係咩事？',
    事實分析:'揀一間未食過嘅餐廳，你第一樣會睇價錢、相片定食評？'
  },'最近一個令你諗咗好耐嘅小決定，最後係咩令你揀定？','假如我哋得五分鐘揀今晚食咩，你想一人提一間，定一個揀地方一個揀菜式？'],
  comfort:['攰嗰陣想點被陪伴',{
    聽我講:'如果你只想有人聽，有咩回應會令你知道我真係聽緊？',
    一齊諗辦法:'遇到煩惱嗰陣，你想先一齊理清件事，定直接諗下一步？',
    講啲輕鬆嘢:'辛苦咗一日，咩笑話或者小故事最容易令你鬆一口氣？',
    俾我少少空間:'如果你想靜一靜，我點講先可以俾你知道我喺度，又唔催你覆？'
  },'除咗平時鍾意嘅陪伴方式，有冇啲日子你會想要另一種？','當我哋兩個都攰，我可以點樣問你今日想點被陪伴？'],
  communication_style:['意見唔同時',{
    直球溝通:'有嘢想直接講嗰陣，你覺得點樣開口最容易令對方聽得入耳？',
    先聽後講:'聽完對方想法，你會點樣確認自己冇理解錯？',
    觀察留白:'想停一停先繼續傾嘅時候，你希望對方點樣同你約定再傾？'
  },'上次有人同你意見唔同，但你仍然覺得被尊重，佢做咗咩？','如果一個想即刻傾，另一個仲整理緊想法，點樣講聲暫停會舒服啲？'],
  love_languages:['感受到心意嘅時刻',{
    有人陪伴:'有冇一件平凡小事，有人陪住做就變得特別？',
    得到肯定:'你仲記得邊一句真心讚你嘅說話？點解咁難忘？',
    收到心意:'有冇一份唔貴但好貼心嘅小禮物，令你覺得有人記得你？',
    對方主動幫手:'有人主動幫你做過咩小事，令你嗰日輕鬆好多？'
  },'你表達在意嘅方式，同你想收到嘅心意一樣嗎？','如果唔使花錢，我做一件咩小事會令你感受到心意？']
};
const days=[
  ['初次見面','opener','interests','social_energy'],
  ['一個理想週末','weekend_mode','social_energy','interests'],
  ['一齊去旅行','travel_mode','decision_making','weekend_mode'],
  ['忙碌嘅日常','daily_love_ritual','opener','decision_making'],
  ['點樣陪伴','comfort','love_languages','communication_style'],
  ['聽懂彼此','communication_style','comfort','travel_mode'],
  ['想再了解你','love_languages','daily_love_ritual','interests']
];
const extra=[
  ['有冇一件小事令你今日忍唔住笑？','你想交換一首歌，定一張電影名單？','如果可以學識一門手藝，你會揀咩？'],
  ['星期日瞓醒第一件最想做嘅事係咩？','你會為咗食邊樣早餐特登早起？','如果落雨打亂咗計劃，你有咩後備節目？'],
  ['邊度你去過好多次都仲想再去？','旅行時最容易令你停低影相嘅係咩？','去到新城市，你會先搵市場定公園？'],
  ['忙碌嘅一日入面，你最期待嗰十分鐘通常做緊咩？','最近有咩小習慣令你生活舒服咗？','有咩味道一聞到就令你覺得放工喇？'],
  ['你攰嗰陣最想食邊樣嘢？','有邊句說話聽到會令你鬆一口氣？','你點樣知道朋友而家需要有人陪？'],
  ['你有冇試過聽完一個故事，就改變咗一個諗法？','有人記得你講過咩小事，令你好意外？','你覺得點樣先算係用心聽？'],
  ['呢幾日有邊個話題你想繼續傾？','如果可以一齊體驗一件新事，你想試咩？','有咩我仲未問，但你想我知道？']
];
const legacy=new Set(['interests','weekend_mode','opener','comfort']);
const followUps={
  interests:'如果由你帶我試一次，第一步會做咩？',
  weekend_mode:'你上個星期日係咪都係咁過？',
  social_energy:'你點樣知道自己今日仲有冇心機見人？',
  travel_mode:'上次旅行有邊一日最似你理想中嘅旅程？',
  opener:'如果由你起個頭，今日你想同我傾咩？',
  daily_love_ritual:'咩時候收到消息，你會覺得特別窩心？',
  decision_making:'有冇試過用另一種方法去揀，結果令你改觀？',
  comfort:'如果我唔肯定你需要咩，可以點樣開口問？',
  communication_style:'有冇一句你特別想對方先聽清楚嘅說話？',
  love_languages:'最近有邊個小動作令你覺得被放喺心上？'
};
function valid(key,value){
  return questions[key][1].includes(value) && Object.hasOwn(topics[key][1],value);
}
export function compare(key,mine,theirs){
  const [label,ask,same,different]=topics[key];
  const shared=mine===theirs;
  const invitation=shared
    ? '我哋都揀咗「'+mine+'」。'+followUps[key]
    : '我揀咗「'+mine+'」，你揀咗「'+theirs+'」。'+followUps[key];
  return {key,label,mine,theirs,shared,ideas:[ask[theirs],shared?same:different,invitation]};
}

export function conversation(me={},other={},day=1,full=false){
  const rows=[];
  for(const key of Object.keys(topics)){
    const a=me[key],b=other[key];
    if(!valid(key,a)||!valid(key,b))continue;
    if(full || (legacy.has(key)&&a===b)){
      const row=compare(key,a,b);
      if(!full)row.ideas=row.ideas.slice(0,2);
      rows.push(row);
    }
  }
  const seen=new Set(),deck=[];
  // Allocate the first week without repeats, even if a few older answers are missing.
  for(const [index,[theme,...keys]] of days.entries()){
    const preferred=keys.map(key=>rows.find(r=>r.key===key)).filter(Boolean);
    const candidates=[...preferred,...rows.filter(r=>!preferred.includes(r))];
    const prompts=[];
    for(const row of candidates){
      const idea=row.ideas.find(q=>!seen.has(q));
      if(idea){prompts.push(idea);seen.add(idea);}
      if(prompts.length===3)break;
    }
    for(const q of extra[index]){
      if(prompts.length===3)break;
      if(!seen.has(q)){prompts.push(q);seen.add(q);}
    }

    deck.push({theme,prompts});
  }
  const today=deck[(day-1)%7];
  const context=today.prompts.map(q=>{
    const row=rows.find(r=>r.ideas.includes(q));
    if(!row)return '不如由一個生活片段開始，聽吓對方點講。';
    return row.shared?'講到「'+row.label+'」，你哋都揀咗「'+row.mine+'」。'
      :'講到「'+row.label+'」，你揀咗「'+row.mine+'」，對方揀咗「'+row.theirs+'」。';
  });
  const weekend=rows.find(row=>row.key==='weekend_mode');
  const interest=rows.find(row=>row.key==='interests');
  if(day===2 && weekend && interest?.shared){
    const out=weekend.mine==='出街探索'||weekend.theirs==='出街探索';
    const home=weekend.mine==='留喺屋企'||weekend.theirs==='留喺屋企';
    if(out && home && interest.mine==='睇戲'){
      today.prompts[0]='如果一人揀一次，我哋喺屋企開場迷你放映會，再出街睇一場戲，你想兩次各揀咩戲？';
      context[0]='你哋都想一齊睇戲。過週末，你揀咗「'+weekend.mine+'」，對方揀咗「'+weekend.theirs+'」。';
    }else{
      today.prompts[0]='我哋都想一齊'+interest.mine+'，如果畀你安排一個理想週末，你會點樣加呢個節目入去？';
      context[0]='你哋都想一齊'+interest.mine+'。'+context[0];
    }
  }
  const insight=context[0];
  const preview=Object.keys(topics).filter(k=>valid(k,me[k])).map(k=>({label:topics[k][0],mine:me[k]}));
  return {day,...today,context,insight,preview:full?[]:preview,
    rows:full?rows.map(({key,label,mine,theirs,shared})=>({key,label,mine,theirs,shared})):[]};
}
