import {conversation} from './moon-conversation.js';
import {Redis} from '@upstash/redis';
import {roundKey} from './eros-store.js';

export async function findRoom(user, db=Redis.fromEnv()) {
  const {eros_test_pair:test,eros_side:side}=user.app_metadata || {};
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

// Publish only accepted messages to the private room channel, never research or report data.
export const chatScript=`
local root,room=KEYS[1],KEYS[2]
local side,action=ARGV[1],ARGV[2]
local state=room..':consent'
local log=room..':chat'
local dedup=room..':ids'
local function wake()
  redis.pcall('PUBLISH',room..':updates','refresh')
end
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
local function ended()
  return cjson.encode({status='ended',side=side})
end
if redis.call('EXISTS',room)==1 then
  if action=='withdrawStudy' then redis.call('DEL',research) end
  return ended()
end
if ARGV[3]~='' and (redis.call('HEXISTS',root,ARGV[3])==0 or redis.call('HEXISTS',root,ARGV[4])==0) then return ended() end
local expires=num('notified')+(rules.inviteHours or 24)*3600000
local expired=num('notified')>0 and redis.call('HLEN',state)<2 and now>=expires
if action=='report' and not expired then
  local evidence=''
  if ARGV[6]~='' then
    for _,raw in ipairs(redis.call('LRANGE',log,0,-1)) do
      local m=cjson.decode(raw)
      if tostring(m.seq)==ARGV[6] and m.side==other then evidence=m.text break end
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
  redis.call('DEL',research)
  wake()
end
if action=='leave' or action=='block' or expired then
  stat('ended')
  purgePhoto('a')
  purgePhoto('b')
  redis.call('DEL',progress)

  redis.call('SET',room,'ended')
  redis.call('DEL',state,log,dedup,room..':messages')
  if not expired and ARGV[3]~='' then redis.call('HDEL',root,side=='a' and ARGV[3] or ARGV[4]) end
  wake()
  return ended()
end
if not get('study') then
  local consent=true
  for i=3,4 do
    local raw=cjson.decode(redis.call('HGET',root,ARGV[i]) or '{}')
    if type(raw)~='table' or raw.research~=true then consent=false end
  end
  put('study',consent and not isTest and 'yes' or 'no')
end
if action=='accept' and redis.call('HSETNX',state,side,ARGV[5])==1 then wake() end
local accepted=redis.call('HEXISTS',state,side)==1
if redis.call('HLEN',state)<2 then
  return cjson.encode({status=accepted and 'waiting' or 'invited',side=side,expires=num('notified')>0 and expires or nil,denied=action~='read' and action~='accept' and action~='report' and action~='withdrawStudy'})
end
stat('accepted')
local hk=math.floor((now+28800000)/dayMs)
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
    stat('firstMessage')
    if ARGV[10]=='1' then stat('prompt') end
    if get('first'..other) then
      first('start',now)
      stat('reply')
      if num('last'..other)==hk and num('mutual')~=hk then
        put('mutual',hk)
        put('days',num('days')+1)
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
    redis.call('LTRIM',log,-1000,-1)
    redis.call('EXPIRE',log,1209600)
    redis.call('EXPIRE',dedup,1209600)
    redis.pcall('PUBLISH',room..':updates',message)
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
local function deny() return cjson.encode({denied=true}) end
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
  if get('photo'..other) then
    redis.call('ZADD',root..':garbage',now+7*dayMs,get('photo'..other))
    put('revealed',now)
    stat('reveal')
  end
elseif action=='undo' or action=='decline' then
  if not get('eligible') or get('revealed') then return deny() end
  purgePhoto(side)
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
  redis.call('HSET',research,stage..side,ARGV[7])
  stage=nil
end
if revealed>0 and now>=revealed+7*dayMs then purgePhoto('a') purgePhoto('b') end
if action=='download' then
  if revealed==0 or not get('photo'..other) then return deny() end
  return cjson.encode({path=get('photo'..other)})
end
if action~='read' and action~='send' then wake() end
local journey={start=start,day=d,days=days,minimum=minimum,mutual=num('days'),due=due,
  canExtend=canExtend and not get('eligible'),deadline=deadline,extended=get('extend'..side)~=false,
  bothExtended=get('extenda') and get('extendb') and true or false,
  reveal=enabled,eligible=get('eligible')~=false,declined=get('declined')~=false,uploaded=get('photo'..side)~=false,
  revealed=revealed,available=revealed>0 and get('photo'..other)~=false,
  note=get('note'..side) or nil,appreciation=get('note'..side) and get('note'..other) or nil,
  choice=get('choice'..side) or nil,bothYes=get('choicea')=='yes' and get('choiceb')=='yes',
  canChoose=revealed>0 and now>=revealed+dayMs,stage=stage}
local last=tonumber(redis.call('GET',room..':seq') or 0)
local n=math.min(1000,math.max(0,last-tonumber(ARGV[8])))
local messages={}
if n>0 then messages=redis.call('LRANGE',log,-n,-1) end

local day=math.max(1,d)
local answers=nil
if ARGV[3]~='' then
  local rules=cjson.decode(redis.call('HGET',root,'rules') or '{}')
  if rules.prompts then
    answers={}
    for i=3,4 do
      local raw=cjson.decode(redis.call('HGET',root,ARGV[i]))
      local a=type(raw)=='table' and raw.answers or {}
      table.insert(answers,{interests=a.interests,weekend_mode=a.weekend_mode,chat_window=a.chat_window,opener=a.opener,comfort=a.comfort})
    end
  end
end
return cjson.encode({status='active',journey=journey,side=side,messages=messages,answers=answers,day=day})
`;

export async function roomAction(ctx,action,{id='',text='',after=0,prompt=false}={},db=Redis.fromEnv()){
  const result=await db.eval(chatScript,[ctx.key,ctx.room],[ctx.side,action,...ctx.pair,Date.now(),String(id),text,after,crypto.randomUUID(),prompt?'1':'0']);
  if(result.status==='active' && (ctx.test || result.answers)){
    const demo={interests:'睇戲',opener:'分享今日小事'};
    const [a,b]=ctx.test?[demo,demo]:result.answers;
    result.card=conversation(a,b,result.day);
  }
  delete result.answers;
  if(result.messages) result.messages=Array.isArray(result.messages)?result.messages.map(m=>JSON.parse(m)):[];
  return result;
}
