import {questions} from './eros-questions.js';

// Only these choices may appear in the mutual comparison. Keep copy tied to
// option text, so editing or reordering the questionnaire cannot mislabel it.
const topics={
  interests:['最想一齊做', {
    睇戲:'有冇一套戲，你想同我睇完再傾成晚個劇情？',
    聽歌:'聽歌嗰陣碰到唔識唱嘅部分，你會亂作歌詞定淨係哼旋律？',
    行山:'行山有咩最吸引你？山頂個景，定沿途啲風？',
    煮飯:'你有冇一味懶人餸，幾攰都整到？',
    旅行:'有張免費機票畀你聽日就走，你第一個諗到邊度？',
    打機:'你打機最怕斷線，定係玩到一半先發現冇儲存？'
  },'你玩到投入嗰陣，會唔會連飯都唔記得食？','你最近睇短片，最多見到煮嘢食、寵物，定其他嘢？'],
  weekend_mode:['週末點過',{
    留喺屋企:'你屋企有邊個角落，一坐低就唔捨得起身？',
    出街探索:'行街經過寵物店，你會唔會停低同啲貓對望？',
    隨心派:'出咗門先決定去邊，你會跟住架巴士行，定跟住個肚行？'
  },'星期六下晝，你最容易喺邊種舖頭行到唔記得時間？','放假執房，你會一口氣執晒，定搵返啲舊嘢就開始玩？'],
  social_energy:['社交節奏',{
    偏靜:'有冇一個地方，就算兩個人唔講嘢，你都會覺得好自在？',
    動靜皆宜:'同朋友食飯，你哋通常食完就散，定坐到人哋收舖？',
    鍾意熱鬧:'一班朋友聚埋，你最期待玩啲咩，定係純粹鍾意大家講笑？'
  },'朋友約七點，你通常係早到嗰個，定七點先講「就到」嗰個？','街上面遠遠見到熟人，你會揮手定行近啲確認先？'],
  travel_mode:['旅行步伐',{
    計劃行程:'你去旅行之前，地圖上面多啲餐廳定景點？',
    隨心探索:'去旅行行錯路，你會即刻開地圖，定繼續行多兩步睇吓？',
    放慢休息:'旅行中途有半日空檔，你會去咖啡店坐吓定返酒店瞓晏覺？'
  },'去旅行買手信，你最容易買多咗零食定小擺設？','去到睇唔明餐牌嘅地方，你會照相片點，定跟隔籬枱叫？'],
  opener:['點樣開口',{
    分享今日小事:'今日到而家，有咩小事幫你加咗一分？杯好飲嘅嘢都算。',
    問有趣假設題:'如果可以聽得明一種動物講嘢，你最想問佢咩？',
    交換興趣推介:'最近有咩好用到你想叫身邊個個都買？',
    慢慢打招呼:'你好呀，今日食咗啲咩好嘢？'
  },'你一講到咩就會唔覺意講足成個鐘？','你同老友見面，通常第一句係「最近點」定「食咩好」？'],
  daily_love_ritual:['平日點聯繫',{
    早晨晚安:'你朝早通常要撳幾多次鬧鐘先起到身？',
    分享日常:'搭車見到有人捧住個蛋糕，你會唔會偷偷估佢去同邊個慶祝？',
    定時傾電話:'平時傾電話，你最鍾意講今日發生嘅事，定天馬行空咁傾？',
    隨心聯絡:'你手機打得最多嗰個表情係邊個？'
  },'你係咪都會將一件五分鐘做完嘅事拖足成日？','你打字會加好多感嘆號，定一粒句號就收工？'],
  decision_making:['做決定嘅方式',{
    直覺:'買零食你會揀熟口味，定見到新包裝就想試？',
    事實分析:'揀一間未食過嘅餐廳，你第一樣會睇價錢、相片定食評？'
  },'網購放入購物車之後，你會即刻畀錢定等一晚先？','茶餐廳有冇一樣嘢，你每次睇完成版餐牌都係叫返佢？'],
  comfort:['攰嗰陣想點被陪伴',{
    聽我講:'聽朋友講八卦，你鍾意由頭聽起定想知咗結局先？',
    一齊諗辦法:'搵唔到手機嗰陣，你第一下會摸口袋定揭開張被？',
    講啲輕鬆嘢:'攰到唔想郁嗰陣，貓片定搞笑短片最啱你？',
    俾我少少空間:'一個人散步嗰陣，你最容易留意到街上面咩細節？'
  },'返到屋企，你會即刻沖涼定先攤喺梳化度？','你有冇一套攰到唔想用腦就會重睇嘅劇？'],
  communication_style:['意見唔同時',{
    直球溝通:'你講笑嗰陣，係咪自己通常第一個笑？',
    先聽後講:'聽朋友講故事，你會一路聽一路問，定等佢講晒先？',
    觀察留白:'你試過傾完偈返到屋企，先諗到一句好精彩嘅回應嗎？'
  },'你覺得菠蘿可唔可以放上薄餅？','你覺得凍飲入面啲冰，算唔算係呃咗你半杯？'],
  love_languages:['感受到心意嘅時刻',{
    有人陪伴:'有冇一件平凡小事，有人陪住做就變得特別？',
    得到肯定:'如果今日有人讚你，你最想聽到佢讚你邊樣？',
    收到心意:'有冇一份唔貴但好貼心嘅小禮物，令你覺得有人記得你？',
    對方主動幫手:'有人幫你撳住部升降機，你會點頭、講多謝，定兩樣都做？'
  },'屋企人問你「食咗飯未」，你會唔會當係佢掛住你？','朋友幫你留低最後一件炸雞，你會食咗佢定一人一半？']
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
  ['有冇一件小事令你今日忍唔住笑？','最近追緊邊套劇，追到唔捨得瞓？','你手機入面最多係影咩嘅相？'],
  ['週末放假，你最鍾意朝早定夜晚嗰幾個鐘？','行過街市，你最鍾意行水果檔定熟食檔？','週末夜晚你鍾意去海旁吹風，定去商場嘆冷氣？'],
  ['去旅行食咗幾日當地嘢，你最先掛住香港邊樣食物？','旅行打卡見到排晒長龍，你會搵另一個角度影，定直接走人？','去到新城市，你會先搵市場定公園？'],
  ['忙碌嘅一日入面，你最期待嗰十分鐘通常做緊咩？','出門口去到樓下，你最常返轉頭攞咩？','放工返屋企嗰程，你通常會做咩打發時間？'],
  ['你攰嗰陣最想食邊樣嘢？','你笑到停唔到嗰陣，會拍枱定笑到冇聲？','細個扭眼瞓，你會攬住公仔定攬住張被？'],
  ['聽語音訊息，你會用原速定加速？','有人叫你全名嗰陣，你會唔會即刻諗自己做錯咩？','屋企人講返你細個啲瘀事，你會跟住笑定即刻阻止佢？'],
  ['你而家仲有冇保留讀書嗰陣寫過嘅嘢？','你相簿入面多啲截圖定自己影嘅相？','如果用手機剩低嘅電量形容自己，你而家仲有幾多個百分比？']
];
const legacy=new Set(['interests','weekend_mode','opener','comfort']);
const followUps={
  interests:'如果由你帶我試一次，第一步會做咩？',
  weekend_mode:'你上個星期日係咪都係咁過？',
  social_energy:'朋友聚會影合照，你通常企最前定匿喺最後？',
  travel_mode:'旅行搭飛機你鍾意坐窗口定走廊？',
  opener:'平時你同老友有冇一句固定嘅開場白？',
  daily_love_ritual:'最近你用過最傳神嘅貼圖係咩樣？',
  decision_making:'揀戲嗰陣，你會睇預告片定淨係睇海報？',
  comfort:'搭車眼瞓嗰陣，你敢唔敢瞓到落車前一個站先醒？',
  communication_style:'你聽人講電話，估唔估到佢同緊屋企人定朋友傾？',
  love_languages:'請朋友飲嘢，你會記住佢平時嗌咩，定每次都問一問？'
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
      today.prompts[0]='我哋都想一齊'+interest.mine+'。講起呢樣嘢，你最近見過咩值得推介？';
      context[0]='你哋都想一齊'+interest.mine+'。'+context[0];
    }
  }
  const insight=context[0];
  const preview=Object.keys(topics).filter(k=>valid(k,me[k])).map(k=>({key:k,label:topics[k][0],mine:me[k]}));
  return {day,...today,context,insight,preview:full?[]:preview,
    rows:full?rows.map(({key,label,mine,theirs,shared})=>({key,label,mine,theirs,shared})):[]};
}

// Keep the first reply easy even when only the other person picked this activity.
const interestQuestions={
  睇戲:[
    '睇戲嗰陣，你會一路睇一路估結局，定等套戲俾驚喜你？',
    '睇到好緊張嗰幕，你會唔會忍唔住偷睇劇透？',
    '你試過未開場就食咗半桶爆谷未？'
  ],
  聽歌:[
    '聽到鍾意嘅歌，你會單曲循環，定留返遲啲再聽？',
    '聽新歌嗰陣，你通常先留意歌詞定旋律？',
    '戴住耳機行街，你會唔會跟住個拍子行？'
  ],
  行山:[
    '行山嗰陣，你鍾意一路行一路傾，定靜靜哋聽吓雀仔叫？',
    '上到山頂，你第一件事係影相定搵位坐低？',
    '行完山又熱又攰，你最想飲啲咩？'
  ],
  煮飯:[
    '你煮飯會跟足食譜，定去到「適量」就靠感覺？',
    '如果我哋一齊煮飯，你想掌鑊定負責試味？',
    '你煮完飯會即刻洗鑊，定食飽先一次過洗？'
  ],
  旅行:[
    '旅行嗰陣，你會留個喼一半位買嘢，定去到先算？',
    '住酒店你會唔會一入房就跳上張床？',
    '旅行最後一日，你會掛住屋企張床，定已經想留多幾日？'
  ],
  打機:[
    '打機嗰陣講「最後一鋪」，你通常仲會玩多幾鋪？',
    '開新角色你會慢慢捏樣，定急住入去玩？',
    '打贏一場好難嘅關卡，你會唔會截圖留念？'
  ]
};

const reportQuestions={
  weekend_mode:[
    '我哋週末都鍾意「{你}」，通常係早幾日約好，定即日先決定？',
    '星期六朝早突然有人約食飯，你會即刻換衫，定想瞓多陣先？',
    '如果我臨時約你出街，你希望最遲幾時話你知？',
    '週末有冇一段時間係你想留返俾自己嘅？'
  ],
  social_energy:[
    '我哋都揀咗「{你}」，你身邊嘅朋友會唔會估到？',
    '同一班新朋友食飯，你會主動搵人傾，定先聽吓大家講咩？',
    '聚會開始攰嗰陣，你通常有咩小動作？',
    '你同熟人一齊嗰陣，會唔會突然多咗好多嘢講？'
  ],
  travel_mode:[
    '去旅行第一朝，你想瞓到自然醒，定早啲起身去玩？',
    '你鍾意「{你}」，如果同行嘅人想分開行半日，你會點睇？',
    '去旅行住同一間房，你習慣熄晒燈，定留盞細燈？',
    '旅行見到間好出名嘅餐廳要排成個鐘，你會等定轉場？'
  ],
  opener:[
    '第一次傾偈，你會唔會打完一大段，最後淨係 send 個「Hi」？',
    '你揀「{你}」，你比較鍾意自己開場，定等人先開口？',
    '你通常熟咗先會傳搞笑貼圖，定一開始就會傳？',
    '有人用你嘅口頭禪覆返你，你會唔會笑出聲？'
  ],
  daily_love_ritual:[
    '你會唔會講完晚安，碌到好笑嘅嘢又忍唔住傳俾對方？',
    '你鍾意一次過收到一大段訊息，定一句一句慢慢傾？',
    '你忙到遲覆嗰陣，想對方照樣分享，定等你得閒先？',
    '電話突然響，你會直接聽，定先望吓邊個打嚟？'
  ],
  decision_making:[
    '兩個人都話「是但」嗰陣，你會唔會其實已經有心水？',
    '你習慣靠「{你}」，你會想聽我嘅意見先，定自己諗完再傾？',
    '去餐廳你會放心俾我幫你落單，定要自己睇一次餐牌先？',
    '你試過落完單，見到隔籬枱碟嘢就想轉軚未？'
  ],
  comfort:[
    '心情麻麻嗰陣，你會直接講，定先傳個攰到攤低嘅貼圖？',
    '唔開心嗰陣，你想有人陪你行吓，定坐埋一齊唔出聲都得？',
    '唔開心嗰陣聽到「唔好諗咁多」，你會覺得舒服啲，定更想人聽你講埋先？',
    '你攰嗰陣，會想聽把熟悉嘅聲，定睇文字舒服啲？'
  ],
  communication_style:[
    '大家有少少誤會，你鍾意即刻講清楚，定飲啖水先慢慢傾？',
    '你揀咗「{你}」，傾分歧嗰陣，打字定講電話舒服啲？',
    '認真傾偈嗰陣，你覺得面對面坐定並排行舒服啲？',
    '和好之後，你會唔會用「食咗飯未」嚟打破沉默？'
  ],
  love_languages:[
    '有人記得你杯嘢飲要幾多甜，你會唔會暗暗開心？',
    '俾人讚嗰陣，你會大方講多謝，定笑笑口即刻轉話題？',
    '收到心意嗰刻，你通常會即刻講出嚟，定遲啲先講？',
    '收到手寫字條，你會唔會收埋喺銀包？'
  ]
};

export function reportIdeas(row){
  if(row.key==='interests')return [...interestQuestions[row.theirs]];
  const [same,different,...more]=reportQuestions[row.key];
  return [row.shared?same:different,...more].map(text=>text.replace('{你}',row.theirs));
}

export function groupIdeas(rows){
  const byKey=Object.fromEntries(rows.map(row=>[row.key,row]));
  if(byKey.interests || byKey.weekend_mode || byKey.travel_mode || byKey.social_energy){
    const interest=byKey.interests;
    return [
      interest?.shared?'如果一齊'+interest.mine+'，你想淨係我哋兩個，定叫埋朋友？':'第一次一齊出街，你想去熟悉嘅地方，定一齊探索新地方？',
      '出去玩嗰陣，你鍾意影低沿途風景，定專心享受嗰刻？',
      '玩完一日返到屋企，你會想即刻分享相片，定留到下次見先一齊睇？'
    ];
  }
  if(byKey.opener || byKey.daily_love_ritual || byKey.decision_making){
    return [
      byKey.daily_love_ritual?.shared?'如果我哋有個固定傾偈時間，你會想揀幾點？':'我哋作息唔同步嗰陣，點樣約時間傾偈最方便？',
      '你見到有趣嘅嘢，會直接傳相定錄段語音講俾我聽？',
      '大家都想約見面，你想輪流揀節目，定一齊慢慢揀？'
    ];
  }
  return [
    byKey.comfort?.shared?'如果我哋今日都攰到冇力講嘢，靜靜哋一齊食餐飯好唔好？':'如果你話「今日好攰」，你想我問吓發生咩事，定講啲輕鬆嘢先？',
    '忙到食飯都冇時間嗰陣，有人幫你買定嘢食，你會想食咩？',
    '有時想俾對方一個驚喜，你鍾意事先有提示，定完全保密？'
  ];
}
