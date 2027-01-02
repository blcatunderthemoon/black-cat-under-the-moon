export const questionnaireVersion = 3;
const identities = ['TB','TBG','Pure','Bi','No Label'];
export const questions = {
  identity:['你點形容自己？',identities],
  ideal_identity:['你想認識邊類人？',['冇所謂',...identities]],
  relationship_goal:['你期望嘅關係',['認真長期發展：以穩定伴侶為目標，穩定後考慮未來','順其自然：慢慢了解，唔急於定義關係','輕鬆相處：偏向 Casual，唔想有太多標籤或束縛','開放認識：仲未準備好投入關係，但開放識人']],
  time_commitment:['理想見面頻率',['幾乎每日見','一星期 2 次','一星期 1 次','視乎工作']],
  love_languages:['最感受到愛嘅時刻',['有人陪伴','得到肯定','收到心意','對方主動幫手']],
  daily_love_ritual:['鍾意點樣保持聯繫？',['早晨晚安','分享日常','定時傾電話','隨心聯絡']],
  security_needs:['點樣先有安全感？',['有自由空間','有穩定回覆','可以坦白傾']],
  social_energy:['社交節奏',['偏靜','動靜皆宜','鍾意熱鬧']],
  weekend_mode:['理想週末',['留喺屋企','出街探索','隨心派']],
  interests:['最想一齊做咩？',['睇戲','聽歌','行山','煮飯','旅行','打機']],
  travel_mode:['旅行方式',['計劃行程','隨心探索','放慢休息']],
  communication_style:['意見唔同時會點做？',['直球溝通','先聽後講','觀察留白']],
  expense_splitting:['約會開支',['AA','你一餐我一餐','按能力分擔']],
  living_together:['同居想法',['想早日同居','各自住','睇情況']],
  decision_making:['做決定靠咩？',['直覺','事實分析']],
  chat_window:['通常幾時最方便慢慢傾？',['朝早','午飯時間','放工後','夜晚','時間唔固定']],
  opener:['你鍾意點樣開始一段對話？',['分享今日小事','問有趣假設題','交換興趣推介','慢慢打招呼']],
  comfort:['攰嗰陣，點樣陪你最舒服？',['聽我講','一齊諗辦法','講啲輕鬆嘢','俾我少少空間']],
  deal_breakers:['最難接受嘅行為',['冷暴力 / 已讀不回 / 唔溝通','講大話','唔尊重界線']],
};

export function idealIdentity(value,legacy=false){
  const options=legacy?[...questions.ideal_identity[1],'仲探索緊']:questions.ideal_identity[1];
  const values=Array.isArray(value)?value:typeof value==='string'?value.split(',').map(v=>v.trim()):[];
  if(!values.length || values.length>options.length || new Set(values).size!==values.length ||
    values.some(v=>!options.includes(v)) || (values.length>1 && values.includes('冇所謂'))) return null;
  return values.join(', ');
}

export function parseAnswers(age, input) {
  if (!input || !Number.isInteger(age) || Object.keys(input).length !== Object.keys(questions).length+2) return null;
  const {youngest,oldest}=input;
  if (![youngest,oldest].every(Number.isInteger) || age<23 || age>40 || youngest<23 || oldest>40 || youngest>oldest) return null;
  const result={age,ideal_age_gap:[youngest-age,oldest-age]};
  for (const [key,[,options]] of Object.entries(questions)) {
    if(key==='ideal_identity'){
      result[key]=idealIdentity(input[key]);
      if(!result[key])return null;
      continue;
    }
    if (!options.includes(input[key])) return null;
    result[key]=input[key];
  }
  return result;
}
