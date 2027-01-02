import {questions,questionnaireVersion} from './eros-questions.js';
import {dailyQuestions,originalDailyQuestions} from './moon-daily.js';
import {conversation} from './moon-conversation.js';
import {Redis} from '@upstash/redis';
import {roundKey, ensureRound} from './eros-store.js';

export async function findRoom(user, db=Redis.fromEnv()) {
  const {eros_test_pair:test,eros_side:side}=user.app_metadata || {};
  await ensureRound();
  const key=roundKey();
  if(test) {
    if(!/^[a-f0-9-]{36}$/.test(test) || !['a','b'].includes(side)) return null;
    return {key,room:'eros:test:'+(process.env.VERCEL_ENV||'local')+':'+test,side,pair:['',''],test:true};
  }
  const member='user:'+user.id;
  const pairs=await db.hget(key,'batch');
  const index=pairs?.findIndex(pair=>pair.includes(member)) ?? -1;
  if(index<0) return null;
  const pair=pairs[index];
  return {key,room:key+':pair:'+index,side:pair[0]===member?'a':'b',pair};
}

// Commit before the HTTP handler broadcasts the canonical message.
export const chatScript=`
local root,room=KEYS[1],KEYS[2]
local side,action=ARGV[1],ARGV[2]
local state=room..':consent'
local log=room..':chat'
local dedup=room..':ids'
local now=tonumber(ARGV[5])
local dayMs=86400000
local other=side=='a' and 'b' or 'a'
local progress=room..':progress'
-- Read the small progress hash once per atomic operation, never the chat log.
local fields=redis.call('HGETALL',progress)
local snapshot={}
for i=1,#fields,2 do snapshot[fields[i]]=fields[i+1] end
local function get(k) return snapshot[k] or false end
local function put(k,v)
  if snapshot[k]~=tostring(v) then
    redis.call('HSET',progress,k,v)
    snapshot[k]=tostring(v)
  end
end
local function first(k,v) if not snapshot[k] then put(k,v) end end
local function forget(k)
  if snapshot[k] then redis.call('HDEL',progress,k) snapshot[k]=nil end
end
local function num(k) return tonumber(get(k)) or 0 end
local rules=cjson.decode(redis.call('HGET',root,'rules') or '{}')
local days=rules.days or 7
local minimum=rules.activeDays or math.min(4,days)
local extension=rules.extension or 3
local isTest=ARGV[3]==''
local research=room..':study'
local ops=room..':ops'
local function mark(field)
  if isTest then return end
  redis.call('HSETNX',ops,'created',now)
  redis.call('HSETNX',ops,'metricV',2)
  redis.call('HSETNX',ops,field,now)
  redis.call('EXPIRE',ops,7776000)
end
local function markSide(prefix)
  mark(prefix..(side=='a' and 'A' or 'B'))
end
local function touchOps()
  if isTest then return end
  redis.call('HSETNX',ops,'created',now)
  redis.call('HSETNX',ops,'metricV',2)
  if num('notified')>0 then redis.call('HSETNX',ops,'notified',num('notified')) end
  redis.call('EXPIRE',ops,7776000)
end
local function stat(field)
  if get('study')=='yes' then
    first('researchEnd',now+90*dayMs)
    local remaining=num('researchEnd')-now
    if remaining<=0 then redis.call('DEL',research) return end
    redis.call('HSETNX',research,field,now)
    redis.call('PEXPIRE',research,remaining)
  end
end
local function purgePhoto(s)
  local path=get('photo'..s)
  if path then redis.call('ZADD',root..':garbage',0,path) end
  forget('photo'..s) forget('upload'..s)
end
-- V2 uses only fixed codes and bounded counters. No text, message IDs or survey free text.
local function studying()
  return not isTest and get('study')=='yes' and get('v2')=='1' and num('researchEnd')>now
end
local function deny() return cjson.encode({denied=true}) end
-- A single bounded accumulator. Only the latest message time is needed for gaps.
local hour=3600000
local function summary()
  return cjson.decode(redis.call('HGET',research,'summary') or '{}')
end
local function saveSummary(m)
  redis.call('HSET',research,'summary',cjson.encode(m))
end
local function bump(obj,key) obj[key]=(obj[key] or 0)+1 end
local function feature(name)
  if not studying() then return end
  stat(name)
  local m=summary()
  if m.last and now-m.last>=6*hour and (not m.attempt or now-m.attempt>2*hour) then
    m.attempt=now
    m.spoke=nil
    bump(m,'attempts')
    saveSummary(m)
  end
end
local function messageStats()
  if not studying() then return end
  local m=summary()
  local day='d'..(1+math.floor((now-num('studyStart'))/dayMs))
  local row=cjson.decode(redis.call('HGET',research,day) or '{}')
  if not row.first then row.first=side end
  bump(row,side)
  local h=math.floor((now+8*hour)/hour)%24
  bump(m,'time'..math.floor(h/6))
  if m.last then
    local gap=math.max(0,now-m.last)
    m.silence=math.max(m.silence or 0,math.floor(gap/60000))
    if m.side~=side then
      bump(row,'turns')
      local bucket=gap<60000 and 1 or gap<300000 and 2 or gap<1800000 and 3 or gap<2*hour and 4 or gap<6*hour and 5 or 6
      bump(m,'gap'..bucket)
    end
  end
  if m.attempt and now-m.attempt<=2*hour then
    if m.spoke and m.spoke~=side then
      bump(m,'recovered')
      m.attempt=nil m.spoke=nil
    else m.spoke=side end
  end
  if m.reportAt and m.reportSide~=side and now-m.reportAt<=2*hour then
    stat('reportReply')
    m.reportAt=nil
  end
  if m.promptAt and m.promptSide~=side and now-m.promptAt<=2*hour then
    stat('promptReply')
    m.promptAt=nil
  end
  if ARGV[10]=='1' and not m.promptAt and not m.usedPrompt then
    m.usedPrompt=1 m.promptAt=now m.promptSide=side
  end
  if ARGV[10]=='1' then
    if ARGV[12]=='report' then
      stat('reportSend')
      if not m.usedReport then
        m.usedReport=1
        m.reportAt=now
        m.reportSide=side
      end
    else stat('topicSend') end
  end
  if num('revealed')==0 then
    local slot=math.floor(now/hour)
    m.hours=m.hours or {}
    local k='h'..(slot%48)
    if not m.hours[k] or m.hours[k].slot~=slot then m.hours[k]={slot=slot} end
    bump(m.hours[k],'count')
  else
    local diff=now-num('revealed')
    if diff<72*hour then
      for _,limit in ipairs({24,48,72}) do
        if diff<limit*hour then bump(m,'post'..limit..side) end
      end
      if not m.postDelay then m.postDelay=math.floor(diff/60000) end
    end
  end
  m.last=now m.side=side
  redis.call('HSET',research,day,cjson.encode(row),'summary',cjson.encode(m))
end
local function ended()
  return cjson.encode({status='ended',side=side})
end
if redis.call('EXISTS',room)==1 then
  if action=='withdrawStudy' then redis.call('DEL',research) end
  if action=='exitReason' then
    if ARGV[6]~='r10' and not string.match(ARGV[6],'^r[1-9]$') then return deny() end
    if redis.call('HGET',research,'exitSide')~=side or redis.call('PTTL',research)<=0 then return deny() end
    redis.call('HSETNX',research,'reason',ARGV[6])
  end
  return ended()
end
if ARGV[3]~='' and (redis.call('HEXISTS',root,ARGV[3])==0 or redis.call('HEXISTS',root,ARGV[4])==0) then return ended() end
if action=='exitReason' then return deny() end
touchOps()
if num('notified')>0 and (action=='read' or action=='accept') then markSide('seen') end
local expires=num('notified')+(rules.inviteHours or 24)*3600000
local expired=num('notified')>0 and redis.call('HLEN',state)<2 and now>=expires
if action=='report' and redis.call('HLEN',state)<2 then return cjson.encode({denied=true}) end
if action=='report' and not expired then
  local evidence=''
  if ARGV[6]~='' then
    local last=tonumber(redis.call('GET',room..':seq') or 0)
    local target=tonumber(ARGV[6])
    if target and target>0 and target<=last then
      local raw=redis.call('LINDEX',log,target-last-1)
      if raw then
        local m=cjson.decode(raw)
        if tostring(m.seq)==ARGV[6] and m.side==other then evidence=m.text end
      end
    end
    if evidence=='' then return cjson.encode({denied=true}) end
  end
  if not isTest then
    local report=root..':report:'..ARGV[9]
    if num('reported'..side)+60000>now then return cjson.encode({limited=true}) end
    redis.call('SET',report,cjson.encode({room=room,side=side,reason=ARGV[7],evidence=evidence,at=now}),'EX',2592000)
    redis.call('ZADD',root..':reports',now,ARGV[9])
    put('reported'..side,now)
  end
end
if action=='block' and not isTest then
  local a,b=ARGV[3],ARGV[4]
  -- Build the canonical key directly. Some Lua runtimes alias a,b=b,a.
  local blockKey=a..'|'..b
  if a>b then blockKey=b..'|'..a end
  redis.call('SADD',root..':blocked',blockKey)
end
if action=='withdrawStudy' then
  put('study','no')
  forget('v2') forget('studyStart') forget('researchEnd') forget('studySeen')
  redis.call('DEL',research)
end
if not get('study') then
  local consent=true
  for i=3,4 do
    local raw=cjson.decode(redis.call('HGET',root,ARGV[i]) or '{}')
    if type(raw)~='table' or raw.research~=true or raw.studyVersion~=2 then consent=false end
  end
  put('study',consent and not isTest and 'yes' or 'no')
  if consent and not isTest then put('v2',1) stat('schema2') end
end
if studying() and not get('studySeen') then put('studySeen',1) stat('opened') end
local hk=math.floor((now+28800000)/dayMs)
local function dailyKey(offset) return room..':daily:'..(hk-offset) end
if action=='leave' or action=='block' or expired then
  stat('ended')
  mark('ended')
  if not isTest then
    redis.call('HSET',ops,'exitType',expired and 'expired' or action)
    redis.call('EXPIRE',ops,7776000)
  end
  if expired then mark('expired') else markSide('leave') end
  local ask=studying() and action=='leave' and not expired
  if studying() then
    redis.call('HSET',research,'exitType',expired and 'expired' or action)
    if ask then redis.call('HSET',research,'exitSide',side) end
  end
  purgePhoto('a')
  purgePhoto('b')
  redis.call('DEL',progress)

  redis.call('SET',room,'ended')
  redis.call('DEL',state,log,dedup,room..':messages',
    dailyKey(0),dailyKey(1),dailyKey(2),dailyKey(3),dailyKey(4),dailyKey(5),dailyKey(6))
  if not expired and ARGV[3]~='' then
    local leaving=side=='a' and ARGV[3] or ARGV[4]
    redis.call('HDEL',root,leaving)
    redis.call('HDEL',root..':legacy-answers',leaving)
    redis.call('SREM',root..':applications:v${questionnaireVersion}',leaving)
  end
  return cjson.encode({status='ended',side=side,askExit=ask})
end
if action=='accept' then redis.call('HSETNX',state,side,ARGV[5]) markSide('accept') if studying() then stat('oneAccept') end end
local accepted=redis.call('HEXISTS',state,side)==1
if redis.call('HLEN',state)>=2 then
  mark('mutualAccepted')
  mark('unlocked')
  if num('days')>=4 and num('start')>0 and now<=num('start')+days*dayMs then
    mark('fourth')
    if studying() then stat('fourthMutual') end
  end
end
if redis.call('HLEN',state)<2 then
  local intro={}
  if not isTest then
    local person=cjson.decode(redis.call('HGET',root,side=='a' and ARGV[4] or ARGV[3]) or '{}')
    if type(person)=='table' and person.intro==true and type(person.answers)=='table' then
      for _,k in ipairs({'interests','weekend_mode'}) do intro[k]=person.answers[k] end
      if person.profile==true then
        for _,k in ipairs({'age','identity','relationship_goal'}) do intro[k]=person.answers[k] end
      end
    end
  end
  return cjson.encode({intro=intro,status=accepted and 'waiting' or 'invited',side=side,expires=num('notified')>0 and expires or nil,denied=action~='read' and action~='accept' and action~='report' and action~='withdrawStudy'})
end
if action=='feature' then
  local names={topicOpen=true,topicSwap=true,topicInsert=true,reportOpen=true,reportExpand=true,reportLifeSame=true,reportLifeDifferent=true,reportTalkSame=true,reportTalkDifferent=true,reportCareSame=true,reportCareDifferent=true,reportInsert=true,dailyOpen=true,appOpen=true}
  if not studying() or not names[ARGV[6]] then return deny() end
  if ARGV[6]=='appOpen' then
    stat('appOpen')
    redis.call('HSETNX',research,'appDay'..hk,1)
  elseif ARGV[6]=='reportOpen' then
    local firstOpen=tonumber(redis.call('HGET',research,'reportOpen'..side))
    if firstOpen and now-firstOpen>=60000 then stat('reportReopen') end
    stat('reportOpen'..side)
    feature('reportOpen')
  elseif string.match(ARGV[6],'^report[LTC]') then
    if get('comparea')~='yes' or get('compareb')~='yes' then return deny() end
    feature('reportExpand')
    stat(string.sub(ARGV[6],1,10))
    stat(string.sub(ARGV[6],11)=='Same' and 'reportSame' or 'reportDifferent')
  else feature(ARGV[6]) end
  return cjson.encode({ok=true})
end
if action=='compare' then
  if (not rules.prompts and not isTest) or (ARGV[7]~='yes' and ARGV[7]~='no') then return cjson.encode({denied=true}) end
  put('compare'..side,ARGV[7])
  if studying() and ARGV[7]=='yes' then
    stat('share')
    if get('compare'..other)=='yes' then stat('shared') end
  end
end
local daily=nil
if rules.prompts or isTest then
  -- Existing rooms keep today's question and all previous reveals.
  if not get('dailyV2From') then
    put('dailyV2From',get('dailyStart') and hk+1 or hk)
  end
  first('dailyStart',hk)
  if action=='daily' or (action=='read' and (tonumber(ARGV[11]) or 0)==0) then
    local saved=redis.call('MGET',dailyKey(0),dailyKey(1),dailyKey(2),dailyKey(3),dailyKey(4),dailyKey(5),dailyKey(6))
    daily={}
    for i=1,7 do
      local entry=saved[i] and cjson.decode(saved[i]) or {}
      local date=hk-i+1
      if i==1 and action=='daily' then
        if tonumber(ARGV[6])~=hk or ARGV[7]=='' or (entry[side] and entry[side]~=ARGV[7]) then
          return cjson.encode({denied=true})
        end
        if not entry[side] then
          if studying() then
            feature('dailyAnswer')
            if entry[other] then stat('dailyBoth') end
            redis.call('HINCRBY',research,entry[other] and 'completedQuestions' or 'startedQuestions',1)
          end
          entry[side]=ARGV[7]
          local keep=entry[other] and 7 or 1
          redis.call('SET',dailyKey(0),cjson.encode(entry),'PX',(hk+keep)*dayMs-28800000-now)
        end
      end
      -- Only signal a pending answer. Keep its contents private until mutual submission.
      local mutual=entry.a and entry.b
      if i==1 or mutual then
        table.insert(daily,{date=date,index=date-num('dailyStart'),legacy=date<num('dailyV2From') or nil,mine=entry[side] or nil,
          partnerReady=i==1 and not mutual and entry[other] and true or nil,
          theirs=mutual and entry[other] or nil})
      end
    end
  end
elseif action=='daily' then return cjson.encode({denied=true}) end
stat('accepted')
if studying() then first('studyStart',now) end
local function liveDay() return num('start')>0 and math.floor((now-num('start'))/dayMs)+1 or 0 end
if action=='send' then
  local id=side..':'..ARGV[6]
  if not redis.call('ZSCORE',dedup,id) then
    local rate=room..':rate:'..side
    if redis.call('INCR',rate)==1 then redis.call('EXPIRE',rate,60) end
    if tonumber(redis.call('GET',rate))>30 then return cjson.encode({limited=true}) end
    local seq=redis.call('INCR',room..':seq')
    put('last'..side,hk)
    first('first'..side,now)
    markSide('first')
    mark('firstMessage')
    if ARGV[10]=='1' then feature('usedDraft') end
    messageStats()
    stat('firstMessage')
    if ARGV[10]=='1' then stat('prompt') end
    if get('first'..other) then
      first('start',now)
      mark('firstMutual')
      mark('start')
      stat('reply')
      if num('last'..other)==hk and num('mutual')~=hk then
        put('mutual',hk)
        put('days',num('days')+1)
        if num('days')==4 and num('start')>0 then
          if now<=num('start')+days*dayMs then
            mark('fourth')
            if studying() then stat('fourthMutual') end
          else mark('fourthLate') end
        end
      end
      if num('days')>=4 and num('start')>0 and now<=num('start')+days*dayMs then
        mark('fourth')
        if studying() then stat('fourthMutual') end
      end
      local d=liveDay()
      put('window'..side,d)
      if d==1 then put('window'..other,1) end
      if num('window'..other)==d and (d==3 or d==7) then stat('day'..d) end
      if get('revealed') and now-num('revealed')<=2*dayMs then
        put('after'..side,1)
        if get('after'..other) then stat('continued') end
      end
    end
    redis.call('ZADD',dedup,seq,id)
    redis.call('ZREMRANGEBYRANK',dedup,0,-1001)
    local message=cjson.encode({seq=seq,side=side,text=ARGV[7],id=ARGV[6]})
    redis.call('RPUSH',log,message)
    redis.call('EXPIRE',log,1209600)
    redis.call('EXPIRE',dedup,1209600)
  end
end
local start=num('start')
local due=start+days*dayMs
local deadline=due+extension*dayMs
local d=liveDay()
local enabled=rules.reveal==true or isTest
local canExtend=enabled and start>0 and now>=due and now<deadline and not get('eligible')
if start>0 and enabled and now>=due and not get('eligible') then
  if num('days')>=minimum and num('qualified')>0 and (num('qualified')<=due or (num('qualified')<=deadline and get('extenda') and get('extendb'))) then
    first('eligible',now)
  end
end
if num('days')>=minimum and not get('qualified') then
  put('qualified',now)
  if now==due then first('eligible',now) end
end
-- A scheduled deletion may have run while neither member was online.
if not get('revealed') then
  for _,s in ipairs({'a','b'}) do
    if get('photo'..s) and now-num('upload'..s)>=7*dayMs then
      if redis.call('ZSCORE',root..':garbage',get('photo'..s)) then purgePhoto(s)
      else forget('photo'..s) forget('upload'..s) end
    end
  end
end
if action=='extend' then
  if not canExtend then return deny() end
  put('extend'..side,1)
  if get('extend'..other) and num('days')>=minimum then first('eligible',now) end
elseif action=='note' then
  if d<math.max(1,days-1) or get('revealed') or (get('notea') and get('noteb')) then return deny() end
  if ARGV[7]=='' then forget('note'..side) else put('note'..side,ARGV[7]) end
elseif action=='photo' then
  if not enabled or not get('eligible') or get('revealed') or get('declined') then return deny() end
  purgePhoto(side)
  redis.call('ZADD',root..':garbage',now+7*dayMs,ARGV[6])
  put('photo'..side,ARGV[6])
  put('upload'..side,now)
  if studying() then stat('firstUpload') end
  if get('photo'..other) then
    redis.call('ZADD',root..':garbage',now+7*dayMs,get('photo'..other))
    put('revealed',now)
    stat('reveal')
    if studying() then
      local m=summary()
      m.pre48=0
      for _,v in pairs(m.hours or {}) do
        if math.floor(now/hour)-v.slot<48 then m.pre48=m.pre48+v.count end
      end
      m.hours=nil
      saveSummary(m)
    end
  end
elseif action=='undo' or action=='decline' then
  if not get('eligible') or get('revealed') then return deny() end
  purgePhoto(side)
  if action=='decline' and studying() then stat('photoDeclined') end
  if action=='decline' then purgePhoto(other) put('declined',1) end
elseif action=='choice' then
  if not get('revealed') or now<num('revealed')+dayMs then return deny() end
  put('choice'..side,ARGV[7])
  if get('choicea')=='yes' and get('choiceb')=='yes' then stat('bothYes') end
end
if get('eligible') then stat('eligible') end
local revealed=num('revealed')
local stage=nil
if get('study')=='yes' and now<num('researchEnd') then
  if revealed>0 and now>=revealed+2*dayMs then stage='after'
  elseif get('eligible') and revealed==0 and not get('declined') then stage='before'
  elseif d>=3 and not get('eligible') then stage='third' end
  if stage and redis.call('HEXISTS',research,stage..side)==1 then stage=nil end
end
if action=='survey' then
  if not stage or stage~=ARGV[6] then return deny() end
  if ARGV[7]~='skip' then
    if not string.match(ARGV[7],'^[1-5][1-5][1-5]$') and not (stage=='third' and studying() and string.match(ARGV[7],'^[1-5][1-5][1-5][0-5]$')) then return deny() end
  end
  redis.call('HSET',research,stage..side,ARGV[7])
  stage=nil
end
if revealed>0 and now>=revealed+7*dayMs then purgePhoto('a') purgePhoto('b') end
if action=='download' then
  if revealed==0 or not get('photo'..other) then return deny() end
  return cjson.encode({path=get('photo'..other)})
end

local journey={start=start,day=d,days=days,minimum=minimum,mutual=num('days'),due=due,
  canExtend=canExtend and not get('eligible'),deadline=deadline,extended=get('extend'..side)~=false,
  bothExtended=get('extenda') and get('extendb') and true or false,
  reveal=enabled,eligible=get('eligible')~=false,declined=get('declined')~=false,uploaded=get('photo'..side)~=false,
  revealed=revealed,available=revealed>0 and get('photo'..other)~=false,
  note=get('note'..side) or nil,appreciation=get('note'..side) and get('note'..other) or nil,
  choice=get('choice'..side) or nil,bothYes=get('choicea')=='yes' and get('choiceb')=='yes',
  study=studying(),canChoose=revealed>0 and now>=revealed+dayMs,stage=stage}
local last=tonumber(redis.call('GET',room..':seq') or 0)
-- Sequences stay monotonic even after old lists expire or were trimmed.
local firstSeq=last-redis.call('LLEN',log)+1
local after=tonumber(ARGV[8])
local before=tonumber(ARGV[11]) or 0
local hi=before>0 and math.min(last,before-1) or last
local lo=math.max(firstSeq,after+1,hi-49)
local messages={}
if hi>=lo then messages=redis.call('LRANGE',log,lo-last-1,hi-last-1) end

local day=math.max(1,d)
local answers=nil
local sharing=get('compare'..side)=='yes'
local both=sharing and get('compare'..other)=='yes'
if ARGV[3]~='' then
  if rules.prompts then
    answers={}
    for i=3,4 do
      local raw=cjson.decode(redis.call('HGET',root,ARGV[i]))
      local a=type(raw)=='table' and raw.answers or {}
      local fields={interests=a.interests,weekend_mode=a.weekend_mode,opener=a.opener,comfort=a.comfort}
      if both or (i==3 and side=='a') or (i==4 and side=='b') then
        for _,k in ipairs({'social_energy','travel_mode','decision_making','daily_love_ritual','love_languages','communication_style'}) do
          fields[k]=a[k]
        end
      end
      table.insert(answers,fields)
    end
  end
end
return cjson.encode({status='active',journey=journey,side=side,messages=messages,firstSeq=firstSeq,lastSeq=last,daily=daily,answers=answers,day=day,sharing=sharing,both=both})
`;

export async function roomAction(ctx,action,{id='',text='',after=0,before=0,prompt=false,source=''}={},db=Redis.fromEnv()){
  const result=await db.eval(chatScript,[ctx.key,ctx.room],[ctx.side,action,...ctx.pair,Date.now(),String(id),text,after,crypto.randomUUID(),prompt?'1':'0',before,source==='report'?'report':'topic']);
  if(result.status==='invited' || result.status==='waiting'){
    const preview=ctx.test?{age:ctx.side==='a'?27:25,identity:ctx.side==='a'?'No Label':'Pure',relationship_goal:questions.relationship_goal[1][ctx.side==='a'?1:0],interests:'睇戲',weekend_mode:ctx.side==='a'?'出街探索':'留喺屋企',opener:'分享今日小事'}:result.intro;
    result.intro=Object.fromEntries(['identity','relationship_goal','interests','weekend_mode']
      .filter(k=>questions[k][1].includes(preview?.[k])).map(k=>[k,preview[k]]));
    if(Number.isInteger(preview?.age) && preview.age>=18 && preview.age<=120)result.intro.age=preview.age;
  }
  if(result.status==='active' && (ctx.test || result.answers)){
    const demo={interests:'睇戲',opener:'分享今日小事',weekend_mode:'留喺屋企',social_energy:'偏靜',travel_mode:'計劃行程',decision_making:'直覺',daily_love_ritual:'分享日常',comfort:'聽我講',communication_style:'先聽後講',love_languages:'有人陪伴'};
    const [a,b]=ctx.test?[demo,{...demo,weekend_mode:'出街探索',travel_mode:'隨心探索',comfort:'一齊諗辦法',love_languages:'得到肯定'}]:result.answers;
    const full=result.both===true;
    result.card=conversation(ctx.side==='a'?a:b,ctx.side==='a'?b:a,result.day,full);
    result.card.full=full;
    result.card.sharing=result.sharing===true;
  }
  if(result.daily)result.daily=result.daily.map(({index,legacy,...item})=>{
    const bank=legacy?originalDailyQuestions:dailyQuestions;
    return {...item,question:bank[index%bank.length]};
  });
  delete result.answers;
  delete result.sharing;
  delete result.both;
  if(result.messages) result.messages=Array.isArray(result.messages)?result.messages.map(m=>JSON.parse(m)):[];
  return result;
}
